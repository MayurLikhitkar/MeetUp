import { type Socket, type DefaultEventsMap } from 'socket.io';
import { z, ZodError } from 'zod';
import Meeting from '../models/meeting.model.js';
import logger from '../utils/logger.js';
import type { AppServer, SocketData } from '../utils/socket.js';

type AppSocket = Socket<
    DefaultEventsMap,
    DefaultEventsMap,
    DefaultEventsMap,
    SocketData
>;

export interface RoomParticipant {
    displayName: string;
    userId?: string;
    guestId?: string;
    isHost: boolean;
}

export interface PublicParticipant {
    socketId: string;
    displayName: string;
    isHost: boolean;
}

// Ephemeral in-memory presence registry for live WebRTC signaling:
// meetingCode -> (socketId -> RoomParticipant)
const rooms = new Map<string, Map<string, RoomParticipant>>();

const joinMeetingPayloadSchema = z.object({
    meetingCode: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/, 'Invalid meeting code format (expected xxx-xxxx-xxx)'),
    displayName: z
        .string()
        .trim()
        .min(1, 'Display name is required')
        .max(100, 'Display name cannot exceed 100 characters'),
    guestId: z.string().trim().max(100).optional(),
});

const leaveMeetingPayloadSchema = z.undefined().optional();

const webrtcSdpPayloadSchema = z.object({
    to: z.string().trim().min(1),
    sdp: z.object({
        type: z.enum(['offer', 'answer', 'pranswer', 'rollback']),
        sdp: z.string().optional(),
    }),
});

const webrtcIceCandidatePayloadSchema = z.object({
    to: z.string().trim().min(1),
    candidate: z.object({
        candidate: z.string().optional(),
        sdpMid: z.string().nullable().optional(),
        sdpMLineIndex: z.number().int().nonnegative().nullable().optional(),
        usernameFragment: z.string().nullable().optional(),
    }),
});

const mediaStateChangedPayloadSchema = z.object({
    micOn: z.boolean(),
    cameraOn: z.boolean(),
});

function addParticipant(
    meetingCode: string,
    socketId: string,
    participant: RoomParticipant
): PublicParticipant[] {
    let room = rooms.get(meetingCode);
    if (!room) {
        room = new Map<string, RoomParticipant>();
        rooms.set(meetingCode, room);
    }

    const existingParticipants: PublicParticipant[] = [];
    for (const [existingSocketId, existing] of room.entries()) {
        if (existingSocketId !== socketId) {
            existingParticipants.push({
                socketId: existingSocketId,
                displayName: existing.displayName,
                isHost: existing.isHost,
            });
        }
    }

    room.set(socketId, participant);
    return existingParticipants;
}

async function removeParticipant(socket: AppSocket): Promise<void> {
    for (const [meetingCode, room] of rooms.entries()) {
        if (!room.delete(socket.id)) {
            continue;
        }

        await socket.leave(meetingCode);
        socket.to(meetingCode).emit('participant-left', { socketId: socket.id });

        if (room.size === 0) {
            rooms.delete(meetingCode);
        }
    }
}

function getSocketMeetingCode(socketId: string): string | null {
    for (const [meetingCode, room] of rooms.entries()) {
        if (room.has(socketId)) {
            return meetingCode;
        }
    }
    return null;
}

function withSocketValidation<T>(
    socket: AppSocket,
    schema: z.ZodType<T>,
    handler: (data: T) => Promise<void> | void
) {
    return async (payload: unknown) => {
        try {
            const validated = schema.parse(payload);
            await handler(validated);
        } catch (error) {
            if (error instanceof ZodError) {
                socket.emit('error', {
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid message format',
                    details: error.issues,
                });
            } else {
                logger.error('Socket event error', { socketId: socket.id, error });
                socket.emit('error', {
                    code: 'INTERNAL_ERROR',
                    message: 'An error occurred',
                });
            }
        }
    };
}

export function registerMeetingGateway(io: AppServer): void {
    io.on('connection', (socket) => {
        socket.on(
            'join-meeting',
            withSocketValidation(socket, joinMeetingPayloadSchema, async ({ meetingCode, displayName, guestId }) => {
                const meeting = await Meeting.findOne({ meetingCode })
                    .select('hostId status guestParticipantsAllowed')
                    .lean();

                if (!meeting) {
                    socket.emit('join-error', { reason: 'MEETING_NOT_FOUND' });
                    return;
                }

                if (meeting.status === 'ended' || meeting.status === 'cancelled') {
                    socket.emit('join-error', { reason: 'MEETING_ENDED' });
                    return;
                }

                if (!socket.data.user && !meeting.guestParticipantsAllowed) {
                    socket.emit('join-error', { reason: 'GUEST_NOT_ALLOWED' });
                    return;
                }

                // Ensure a socket switching rooms doesn't leave stale presence behind
                await removeParticipant(socket);
                await socket.join(meetingCode);

                const isHost = Boolean(
                    socket.data.user && meeting.hostId.toString() === socket.data.user.userId
                );

                const participant: RoomParticipant = {
                    displayName,
                    isHost,
                    ...(socket.data.user ? { userId: socket.data.user.userId } : {}),
                    ...(guestId ? { guestId } : {}),
                };

                const existingParticipants = addParticipant(meetingCode, socket.id, participant);

                socket.emit('existing-participants', existingParticipants);
                socket.to(meetingCode).emit('participant-joined', {
                    socketId: socket.id,
                    displayName,
                    isHost,
                });
            })
        );

        socket.on(
            'leave-meeting',
            withSocketValidation(socket, leaveMeetingPayloadSchema, async () => {
                await removeParticipant(socket);
            })
        );

        for (const eventName of ['webrtc-offer', 'webrtc-answer'] as const) {
            socket.on(
                eventName,
                withSocketValidation(socket, webrtcSdpPayloadSchema, ({ to, sdp }) => {
                    if (!io.sockets.sockets.has(to)) return;
                    io.to(to).emit(eventName, { from: socket.id, sdp });
                })
            );
        }

        socket.on(
            'webrtc-ice-candidate',
            withSocketValidation(socket, webrtcIceCandidatePayloadSchema, ({ to, candidate }) => {
                if (!io.sockets.sockets.has(to)) return;
                io.to(to).emit('webrtc-ice-candidate', { from: socket.id, candidate });
            })
        );

        socket.on(
            'media-state-changed',
            withSocketValidation(socket, mediaStateChangedPayloadSchema, ({ micOn, cameraOn }) => {
                const meetingCode = getSocketMeetingCode(socket.id);
                if (!meetingCode) return;

                socket.to(meetingCode).emit('participant-media-changed', {
                    socketId: socket.id,
                    micOn,
                    cameraOn,
                });
            })
        );

        socket.on('disconnect', async () => {
            try {
                await removeParticipant(socket);
            } catch (error) {
                logger.error('Error cleaning up socket on disconnect', {
                    socketId: socket.id,
                    error,
                });
            }
        });
    });
}

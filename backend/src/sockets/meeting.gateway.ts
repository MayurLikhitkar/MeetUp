import crypto from 'node:crypto';
import { type Socket, type DefaultEventsMap } from 'socket.io';
import { z, ZodError } from 'zod';
import { env } from '../config/env.config.js';
import Meeting from '../models/meeting.model.js';
import { markParticipantLeft } from '../services/meetingPresence.service.js';
import type { IMeetingSettings } from '../types/meeting.types.js';
import logger from '../utils/logger.js';
import type { AppServer, SocketData } from '../utils/socket.js';

type AppSocket = Socket<
    DefaultEventsMap,
    DefaultEventsMap,
    DefaultEventsMap,
    SocketData
>;

export type ParticipantStatus = 'admitted' | 'waiting';

export interface RoomParticipant {
    displayName: string;
    userId?: string;
    guestId?: string;
    isHost: boolean;
    status: ParticipantStatus;
}

export interface PublicParticipant {
    socketId: string;
    displayName: string;
    isHost: boolean;
}

export interface WaitingParticipant {
    socketId: string;
    displayName: string;
}

// Ephemeral in-memory presence registry for live WebRTC signaling:
// meetingCode -> (socketId -> RoomParticipant)
const rooms = new Map<string, Map<string, RoomParticipant>>();

// Kicked identities per active meeting: meetingCode -> Set<"user:<id>" | "guest:<id>">
const kickedIdentities = new Map<string, Set<string>>();

// Previously admitted non-host identities per active meeting (auto re-admit on reconnect)
const admittedIdentities = new Map<string, Set<string>>();

// Best-effort IP deterrent for kicked guests per active meeting (not a guarantee under shared NAT/IP rotation)
const kickedIps = new Map<string, Set<string>>();

// Active screen sharer per room: meetingCode -> socketId
const activeSharers = new Map<string, string>();

// 30s in-memory cache of Meeting.settings per meetingCode to avoid querying Mongo per event
const SETTINGS_CACHE_TTL_MS = 30_000;
const DEFAULT_SETTINGS: IMeetingSettings = {
    waitingRoom: false,
    allowScreenShare: false,
    allowChat: true,
    muteOnEntry: true,
};
const roomSettingsCache = new Map<string, { settings: IMeetingSettings; expiresAt: number }>();

// Per-socket token bucket rate limit: max 5 messages / 5 seconds
const CHAT_MAX_TOKENS = 5;
const CHAT_WINDOW_MS = 5_000;
const chatRateBuckets = new Map<string, { tokens: number; lastRefill: number }>();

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

const emptyPayloadSchema = z.undefined().optional();

const targetSocketPayloadSchema = z.object({
    socketId: z.string().trim().min(1),
});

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

const chatMessagePayloadSchema = z.object({
    text: z
        .string()
        .trim()
        .min(1, 'Message cannot be empty')
        .max(500, 'Message cannot exceed 500 characters'),
});

const screenShareStatePayloadSchema = z.object({
    sharing: z.boolean(),
});

function getIdentityKey(userId?: string, guestId?: string): string | null {
    if (userId) return `user:${userId}`;
    if (guestId) return `guest:${guestId}`;
    return null;
}

function addToScopedSet(
    map: Map<string, Set<string>>,
    meetingCode: string,
    value: string
): void {
    let set = map.get(meetingCode);
    if (!set) {
        set = new Set<string>();
        map.set(meetingCode, set);
    }
    set.add(value);
}

function getSocketIp(socket: AppSocket): string {
    return socket.handshake.address;
}

function areAdmittedPeers(aSocketId: string, bSocketId: string): boolean {
    if (aSocketId === bSocketId) return false;
    for (const room of rooms.values()) {
        const a = room.get(aSocketId);
        const b = room.get(bSocketId);
        if (a?.status === 'admitted' && b?.status === 'admitted') {
            return true;
        }
    }
    return false;
}

function getAdmittedCount(room: Map<string, RoomParticipant> | undefined): number {
    if (!room) return 0;
    let count = 0;
    for (const entry of room.values()) {
        if (entry.status === 'admitted') count += 1;
    }
    return count;
}

function getAdmittedParticipants(
    room: Map<string, RoomParticipant>,
    excludeSocketId?: string
): PublicParticipant[] {
    const result: PublicParticipant[] = [];
    for (const [id, entry] of room.entries()) {
        if (id !== excludeSocketId && entry.status === 'admitted') {
            result.push({
                socketId: id,
                displayName: entry.displayName,
                isHost: entry.isHost,
            });
        }
    }
    return result;
}

function getWaitingParticipants(room: Map<string, RoomParticipant>): WaitingParticipant[] {
    const result: WaitingParticipant[] = [];
    for (const [id, entry] of room.entries()) {
        if (entry.status === 'waiting') {
            result.push({
                socketId: id,
                displayName: entry.displayName,
            });
        }
    }
    return result;
}

function emitWaitingRoomUpdate(io: AppServer, meetingCode: string): void {
    const room = rooms.get(meetingCode);
    if (!room) return;

    const waitingList = getWaitingParticipants(room);
    for (const [id, entry] of room.entries()) {
        if (entry.isHost && entry.status === 'admitted') {
            io.to(id).emit('waiting-room-update', waitingList);
        }
    }
}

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

    const existingParticipants =
        participant.status === 'admitted' ? getAdmittedParticipants(room, socketId) : [];

    room.set(socketId, participant);
    return existingParticipants;
}

function clearRoomState(meetingCode: string): void {
    rooms.delete(meetingCode);
    kickedIdentities.delete(meetingCode);
    admittedIdentities.delete(meetingCode);
    kickedIps.delete(meetingCode);
    activeSharers.delete(meetingCode);
    roomSettingsCache.delete(meetingCode);
}

export function invalidateRoomSettings(meetingCode: string): void {
    roomSettingsCache.delete(meetingCode);
}

async function getRoomSettings(meetingCode: string): Promise<IMeetingSettings> {
    const now = Date.now();
    const cached = roomSettingsCache.get(meetingCode);
    if (cached && now < cached.expiresAt) {
        return cached.settings;
    }

    const meeting = await Meeting.findOne({ meetingCode })
        .select('settings')
        .lean();
    const settings: IMeetingSettings = {
        ...DEFAULT_SETTINGS,
        ...meeting?.settings,
    };
    roomSettingsCache.set(meetingCode, { settings, expiresAt: now + SETTINGS_CACHE_TTL_MS });
    return settings;
}

function consumeChatToken(socketId: string): boolean {
    const now = Date.now();
    const bucket = chatRateBuckets.get(socketId) ?? {
        tokens: CHAT_MAX_TOKENS,
        lastRefill: now,
    };
    const elapsed = now - bucket.lastRefill;
    const refilled = Math.min(
        CHAT_MAX_TOKENS,
        bucket.tokens + (elapsed / CHAT_WINDOW_MS) * CHAT_MAX_TOKENS
    );

    if (refilled < 1) {
        chatRateBuckets.set(socketId, { tokens: refilled, lastRefill: now });
        return false;
    }

    chatRateBuckets.set(socketId, { tokens: refilled - 1, lastRefill: now });
    return true;
}

function deleteRoomIfEmpty(meetingCode: string, room: Map<string, RoomParticipant>): void {
    if (room.size === 0) {
        clearRoomState(meetingCode);
    }
}

export async function closeRoom(io: AppServer, meetingCode: string): Promise<void> {
    const room = rooms.get(meetingCode);
    if (room) {
        for (const [socketId, entry] of room.entries()) {
            if (entry.status === 'waiting') {
                io.to(socketId).emit('meeting-ended');
            }
            const targetSocket = io.sockets.sockets.get(socketId);
            if (targetSocket) {
                await targetSocket.leave(meetingCode);
            }
        }
    }
    clearRoomState(meetingCode);
}

async function removeParticipant(io: AppServer, socket: AppSocket): Promise<void> {
    for (const [meetingCode, room] of rooms.entries()) {
        const existing = room.get(socket.id);
        if (!existing) {
            continue;
        }

        room.delete(socket.id);

        if (existing.status === 'waiting') {
            emitWaitingRoomUpdate(io, meetingCode);
        } else {
            await socket.leave(meetingCode);
            if (activeSharers.get(meetingCode) === socket.id) {
                activeSharers.delete(meetingCode);
                socket.to(meetingCode).emit('participant-screen-share', {
                    socketId: socket.id,
                    sharing: false,
                });
            }
            socket.to(meetingCode).emit('participant-left', { socketId: socket.id });
            // Host disconnecting must not end the meeting; non-host disconnect may auto-end if empty
            await markParticipantLeft(meetingCode, {
                ...(existing.userId ? { userId: existing.userId } : {}),
                ...(existing.guestId ? { guestId: existing.guestId } : {}),
                endIfEmpty: !existing.isHost,
            });
        }

        deleteRoomIfEmpty(meetingCode, room);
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

function getHostContext(
    socketId: string
): { meetingCode: string; room: Map<string, RoomParticipant> } | null {
    const meetingCode = getSocketMeetingCode(socketId);
    if (!meetingCode) return null;

    const room = rooms.get(meetingCode);
    if (!room) return null;

    const caller = room.get(socketId);
    if (!caller?.isHost || caller.status !== 'admitted') return null;

    return { meetingCode, room };
}

function withSocketValidation<T>(
    socket: AppSocket,
    schema: z.ZodType<T>,
    handler: (data: T, ack?: (...args: unknown[]) => void) => Promise<void> | void
) {
    return async (payload: unknown, ack?: unknown) => {
        const ackFn = typeof ack === 'function' ? (ack as (...args: unknown[]) => void) : undefined;
        try {
            const validated = schema.parse(payload);
            await handler(validated, ackFn);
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
                    .select('hostId status guestParticipantsAllowed settings')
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

                let resolvedGuestId = guestId;
                if (!socket.data.user && !resolvedGuestId) {
                    resolvedGuestId = crypto.randomUUID();
                    socket.emit('guest-identity', { guestId: resolvedGuestId });
                }

                const identityKey = getIdentityKey(socket.data.user?.userId, resolvedGuestId);
                const clientIp = getSocketIp(socket);
                if (
                    (identityKey && kickedIdentities.get(meetingCode)?.has(identityKey)) ||
                    kickedIps.get(meetingCode)?.has(clientIp)
                ) {
                    socket.emit('join-error', { reason: 'KICKED' });
                    return;
                }

                const isHost = Boolean(
                    socket.data.user && meeting.hostId.toString() === socket.data.user.userId
                );
                const wasPreviouslyAdmitted = Boolean(
                    identityKey && admittedIdentities.get(meetingCode)?.has(identityKey)
                );
                const shouldWait = Boolean(
                    meeting.settings?.waitingRoom && !isHost && !wasPreviouslyAdmitted
                );

                const existingRoom = rooms.get(meetingCode);
                const alreadyRegistered = Boolean(
                    existingRoom?.has(socket.id) ||
                        (identityKey &&
                            Array.from(existingRoom?.values() ?? []).some(
                                (p) =>
                                    p.status === 'admitted' &&
                                    getIdentityKey(p.userId, p.guestId) === identityKey
                            ))
                );
                if (
                    !shouldWait &&
                    !alreadyRegistered &&
                    getAdmittedCount(existingRoom) >= env.MAX_PARTICIPANTS_PER_ROOM
                ) {
                    socket.emit('join-error', { reason: 'ROOM_FULL' });
                    return;
                }

                // Ensure a socket switching rooms doesn't leave stale presence behind
                await removeParticipant(io, socket);

                const participant: RoomParticipant = {
                    displayName,
                    isHost,
                    status: shouldWait ? 'waiting' : 'admitted',
                    ...(socket.data.user ? { userId: socket.data.user.userId } : {}),
                    ...(resolvedGuestId ? { guestId: resolvedGuestId } : {}),
                };

                const existingParticipants = addParticipant(meetingCode, socket.id, participant);

                if (shouldWait) {
                    socket.emit('waiting-for-admission');
                    emitWaitingRoomUpdate(io, meetingCode);
                    return;
                }

                await socket.join(meetingCode);
                socket.emit('existing-participants', existingParticipants);
                if (!isHost && meeting.settings?.muteOnEntry) {
                    socket.emit('force-mute');
                }
                socket.to(meetingCode).emit('participant-joined', {
                    socketId: socket.id,
                    displayName,
                    isHost,
                });

                if (isHost) {
                    const room = rooms.get(meetingCode);
                    const waitingList = room ? getWaitingParticipants(room) : [];
                    if (waitingList.length > 0) {
                        socket.emit('waiting-room-update', waitingList);
                    }
                }
            })
        );

        socket.on(
            'admit-participant',
            withSocketValidation(socket, targetSocketPayloadSchema, async ({ socketId: targetSocketId }) => {
                const ctx = getHostContext(socket.id);
                if (!ctx) return;

                const { meetingCode, room } = ctx;
                const target = room.get(targetSocketId);
                if (!target || target.status !== 'waiting') return;

                if (getAdmittedCount(room) >= env.MAX_PARTICIPANTS_PER_ROOM) {
                    socket.emit('admit-failed', { reason: 'ROOM_FULL' });
                    return;
                }

                target.status = 'admitted';
                if (!target.isHost) {
                    const targetIdentityKey = getIdentityKey(target.userId, target.guestId);
                    if (targetIdentityKey) {
                        addToScopedSet(admittedIdentities, meetingCode, targetIdentityKey);
                    }
                }

                const targetSocket = io.sockets.sockets.get(targetSocketId);
                if (targetSocket) {
                    await targetSocket.join(meetingCode);
                    targetSocket.emit('admission-granted');
                    targetSocket.emit(
                        'existing-participants',
                        getAdmittedParticipants(room, targetSocketId)
                    );
                    const settings = await getRoomSettings(meetingCode);
                    if (!target.isHost && settings.muteOnEntry) {
                        targetSocket.emit('force-mute');
                    }
                    targetSocket.to(meetingCode).emit('participant-joined', {
                        socketId: targetSocketId,
                        displayName: target.displayName,
                        isHost: target.isHost,
                    });
                }

                emitWaitingRoomUpdate(io, meetingCode);
            })
        );

        socket.on(
            'deny-participant',
            withSocketValidation(socket, targetSocketPayloadSchema, ({ socketId: targetSocketId }) => {
                const ctx = getHostContext(socket.id);
                if (!ctx) return;

                const { meetingCode, room } = ctx;
                const target = room.get(targetSocketId);
                if (!target || target.status !== 'waiting') return;

                room.delete(targetSocketId);
                io.to(targetSocketId).emit('admission-denied');
                emitWaitingRoomUpdate(io, meetingCode);
                deleteRoomIfEmpty(meetingCode, room);
            })
        );

        socket.on(
            'mute-participant',
            withSocketValidation(socket, targetSocketPayloadSchema, ({ socketId: targetSocketId }) => {
                const ctx = getHostContext(socket.id);
                if (!ctx) return;

                const target = ctx.room.get(targetSocketId);
                if (!target || target.status !== 'admitted' || targetSocketId === socket.id) return;

                io.to(targetSocketId).emit('force-mute');
            })
        );

        socket.on(
            'mute-all-participants',
            withSocketValidation(socket, emptyPayloadSchema, () => {
                const ctx = getHostContext(socket.id);
                if (!ctx) return;

                for (const [id, entry] of ctx.room.entries()) {
                    if (!entry.isHost && entry.status === 'admitted') {
                        io.to(id).emit('force-mute');
                    }
                }
            })
        );

        socket.on(
            'kick-participant',
            withSocketValidation(socket, targetSocketPayloadSchema, ({ socketId: targetSocketId }) => {
                const ctx = getHostContext(socket.id);
                if (!ctx) return;

                const { meetingCode, room } = ctx;
                const target = room.get(targetSocketId);
                if (!target || targetSocketId === socket.id) return;

                const identityKey = getIdentityKey(target.userId, target.guestId);
                if (identityKey) {
                    addToScopedSet(kickedIdentities, meetingCode, identityKey);
                    admittedIdentities.get(meetingCode)?.delete(identityKey);
                }

                const targetSocket = io.sockets.sockets.get(targetSocketId);
                if (targetSocket) {
                    addToScopedSet(kickedIps, meetingCode, getSocketIp(targetSocket));
                    targetSocket.emit('kicked');
                    targetSocket.disconnect(true);
                }
            })
        );

        socket.on(
            'leave-meeting',
            withSocketValidation(socket, emptyPayloadSchema, async () => {
                await removeParticipant(io, socket);
            })
        );

        for (const eventName of ['webrtc-offer', 'webrtc-answer'] as const) {
            socket.on(
                eventName,
                withSocketValidation(socket, webrtcSdpPayloadSchema, ({ to, sdp }) => {
                    if (!areAdmittedPeers(socket.id, to) || !io.sockets.sockets.has(to)) return;
                    io.to(to).emit(eventName, { from: socket.id, sdp });
                })
            );
        }

        socket.on(
            'webrtc-ice-candidate',
            withSocketValidation(socket, webrtcIceCandidatePayloadSchema, ({ to, candidate }) => {
                if (!areAdmittedPeers(socket.id, to) || !io.sockets.sockets.has(to)) return;
                io.to(to).emit('webrtc-ice-candidate', { from: socket.id, candidate });
            })
        );

        socket.on(
            'media-state-changed',
            withSocketValidation(socket, mediaStateChangedPayloadSchema, ({ micOn, cameraOn }) => {
                const meetingCode = getSocketMeetingCode(socket.id);
                if (!meetingCode) return;

                const entry = rooms.get(meetingCode)?.get(socket.id);
                if (!entry || entry.status !== 'admitted') return;

                socket.to(meetingCode).emit('participant-media-changed', {
                    socketId: socket.id,
                    micOn,
                    cameraOn,
                });
            })
        );

        socket.on(
            'chat-message',
            withSocketValidation(socket, chatMessagePayloadSchema, async ({ text }) => {
                const meetingCode = getSocketMeetingCode(socket.id);
                if (!meetingCode) return;

                const sender = rooms.get(meetingCode)?.get(socket.id);
                if (!sender || sender.status !== 'admitted') return;

                const settings = await getRoomSettings(meetingCode);
                if (!settings.allowChat) {
                    socket.emit('chat-error', { reason: 'CHAT_DISABLED' });
                    return;
                }

                if (!consumeChatToken(socket.id)) {
                    socket.emit('chat-error', { reason: 'RATE_LIMITED' });
                    return;
                }

                // Ephemeral in-call chat: messages are intentionally not persisted to MongoDB
                io.to(meetingCode).emit('chat-message', {
                    id: crypto.randomUUID(),
                    socketId: socket.id,
                    name: sender.displayName,
                    text,
                    time: new Date().toISOString(),
                });
            })
        );

        socket.on(
            'screen-share-state',
            withSocketValidation(socket, screenShareStatePayloadSchema, async ({ sharing }, ack) => {
                const meetingCode = getSocketMeetingCode(socket.id);
                if (!meetingCode) {
                    ack?.({ ok: false, reason: 'NOT_IN_MEETING' });
                    return;
                }

                const sender = rooms.get(meetingCode)?.get(socket.id);
                if (!sender || sender.status !== 'admitted') {
                    ack?.({ ok: false, reason: 'NOT_ADMITTED' });
                    return;
                }

                if (sharing) {
                    const settings = await getRoomSettings(meetingCode);
                    if (!sender.isHost && !settings.allowScreenShare) {
                        socket.emit('screen-share-denied', { reason: 'SCREEN_SHARE_DISABLED' });
                        ack?.({ ok: false, reason: 'SCREEN_SHARE_DISABLED' });
                        return;
                    }

                    const currentSharer = activeSharers.get(meetingCode);
                    if (currentSharer && currentSharer !== socket.id && !sender.isHost) {
                        socket.emit('screen-share-denied', { reason: 'ALREADY_SHARING' });
                        ack?.({ ok: false, reason: 'ALREADY_SHARING' });
                        return;
                    }

                    if (currentSharer && currentSharer !== socket.id && sender.isHost) {
                        socket.to(meetingCode).emit('participant-screen-share', {
                            socketId: currentSharer,
                            sharing: false,
                        });
                    }

                    activeSharers.set(meetingCode, socket.id);
                } else if (activeSharers.get(meetingCode) === socket.id) {
                    activeSharers.delete(meetingCode);
                }

                socket.to(meetingCode).emit('participant-screen-share', {
                    socketId: socket.id,
                    sharing,
                });
                ack?.({ ok: true });
            })
        );

        socket.on('disconnect', async () => {
            chatRateBuckets.delete(socket.id);
            try {
                await removeParticipant(io, socket);
            } catch (error) {
                logger.error('Error cleaning up socket on disconnect', {
                    socketId: socket.id,
                    error,
                });
            }
        });
    });
}

import crypto from 'node:crypto';
import { type Socket, type DefaultEventsMap } from 'socket.io';
import { z, ZodError } from 'zod';
import Meeting from '../models/meeting.model.js';
import {
    endMeetingIfAbandoned,
    markParticipantLeft,
    markParticipantRejoined,
} from '../services/meetingPresence.service.js';
import type { IMeetingSettings } from '../types/meeting.types.js';
import { getHandshakeIp } from '../utils/clientIp.js';
import logger from '../utils/logger.js';
import { logErr, socketLog } from '../utils/socketLogger.js';
import type { AppServer, SocketData } from '../utils/socket.js';
import mongoose from 'mongoose';
import { MAX_MEETING_PARTICIPANTS, MAX_WAITING_ROOM_PARTICIPANTS } from '../utils/constants.js';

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
    micOn: boolean;
    cameraOn: boolean;
}

export interface PublicParticipant {
    socketId: string;
    displayName: string;
    isHost: boolean;
    micOn: boolean;
    cameraOn: boolean;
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

// Temporary cooldown after host denies a waiting participant: meetingCode -> Map<identityKey, expiresAt>
const DENY_COOLDOWN_MS = 30_000;
const deniedIdentities = new Map<string, Map<string, number>>();

// Delayed cleanup timers for rooms that became empty (60s grace period before ending in Mongo)
const ABANDON_TIMEOUT_MS = 60_000;
const abandonTimers = new Map<string, NodeJS.Timeout>();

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
    micOn: z.boolean().optional().default(true),
    cameraOn: z.boolean().optional().default(true),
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
    return getHandshakeIp(socket.handshake);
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

function getWaitingCount(room: Map<string, RoomParticipant> | undefined): number {
    if (!room) return 0;
    let count = 0;
    for (const entry of room.values()) {
        if (entry.status === 'waiting') count += 1;
    }
    return count;
}

function cancelAbandonTimer(meetingCode: string): void {
    const timer = abandonTimers.get(meetingCode);
    if (timer) {
        clearTimeout(timer);
        abandonTimers.delete(meetingCode);
    }
}

export function clearAbandonTimers(): void {
    for (const timer of abandonTimers.values()) {
        clearTimeout(timer);
    }
    abandonTimers.clear();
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
                micOn: entry.micOn,
                cameraOn: entry.cameraOn,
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
    cancelAbandonTimer(meetingCode);
    rooms.delete(meetingCode);
    kickedIdentities.delete(meetingCode);
    admittedIdentities.delete(meetingCode);
    kickedIps.delete(meetingCode);
    deniedIdentities.delete(meetingCode);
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
                delete targetSocket.data.meetingCode;
            }
        }
    }
    clearRoomState(meetingCode);
    logger.info('closeRoom: meeting closed', { event: 'closeRoom', meetingCode });
}

function scheduleRoomAbandonment(meetingCode: string): void {
    cancelAbandonTimer(meetingCode);
    logger.info('abandoned-meeting: timer scheduled', {
        event: 'abandoned-meeting',
        meetingCode,
        delayMs: ABANDON_TIMEOUT_MS,
    });
    const timer = setTimeout(() => {
        abandonTimers.delete(meetingCode);
        if (!rooms.has(meetingCode)) {
            clearRoomState(meetingCode);
            logger.info('abandoned-meeting: timer fired', {
                event: 'abandoned-meeting',
                meetingCode,
            });
            void endMeetingIfAbandoned(meetingCode)
                .then(() => {
                    logger.info('abandoned-meeting: meeting ended', {
                        event: 'abandoned-meeting',
                        meetingCode,
                    });
                })
                .catch((error) => {
                    logger.error('abandoned-meeting: failed to end meeting', {
                        event: 'abandoned-meeting',
                        meetingCode,
                        ...logErr(error),
                    });
                });
        }
    }, ABANDON_TIMEOUT_MS);
    timer.unref();
    abandonTimers.set(meetingCode, timer);
}

async function removeParticipant(io: AppServer, socket: AppSocket): Promise<void> {
    for (const [meetingCode, room] of rooms.entries()) {
        const existing = room.get(socket.id);
        if (!existing) {
            continue;
        }

        room.delete(socket.id);
        delete socket.data.meetingCode;

        if (existing.status === 'waiting') {
            emitWaitingRoomUpdate(io, meetingCode);
            try {
                await markParticipantLeft(meetingCode, {
                    ...(existing.userId ? { userId: existing.userId } : {}),
                    ...(existing.guestId ? { guestId: existing.guestId } : {}),
                    endIfEmpty: false,
                });
            } catch (error) {
                socketLog(socket).error('removeParticipant: failed to persist leave', {
                    event: 'removeParticipant',
                    meetingCode,
                    ...logErr(error),
                });
            }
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
            try {
                await markParticipantLeft(meetingCode, {
                    ...(existing.userId ? { userId: existing.userId } : {}),
                    ...(existing.guestId ? { guestId: existing.guestId } : {}),
                    endIfEmpty: !existing.isHost,
                });
            } catch (error) {
                socketLog(socket).error('removeParticipant: failed to persist leave', {
                    event: 'removeParticipant',
                    meetingCode,
                    ...logErr(error),
                });
            }
        }

        if (room.size === 0) {
            rooms.delete(meetingCode);
            activeSharers.delete(meetingCode);
            scheduleRoomAbandonment(meetingCode);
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
    eventName: string,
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
                socketLog(socket).warn(`${eventName}: validation failed`, {
                    event: eventName,
                    paths: error.issues.map((issue) => issue.path.join('.')),
                });
                socket.emit('error', {
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid message format',
                    details: error.issues,
                });
            } else {
                socketLog(socket).error(`${eventName}: handler error`, {
                    event: eventName,
                    ...logErr(error),
                });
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
            withSocketValidation(socket, 'join-meeting', joinMeetingPayloadSchema, async ({ meetingCode, displayName, guestId, micOn, cameraOn }) => {
                if (mongoose.connection.readyState !== 1) {
                    socket.emit('join-error', {
                        reason: 'DATABASE_UNAVAILABLE',
                    });

                    return;
                }
                const meeting = await Meeting.findOne({ meetingCode })
                    .select('hostId status guestParticipantsAllowed settings')
                    .lean();

                if (!meeting) {
                    socketLog(socket).warn('join-meeting: rejected', {
                        event: 'join-meeting',
                        meetingCode,
                        reason: 'MEETING_NOT_FOUND',
                    });
                    socket.emit('join-error', { reason: 'MEETING_NOT_FOUND' });
                    return;
                }

                if (meeting.status === 'ended' || meeting.status === 'cancelled') {
                    socketLog(socket).warn('join-meeting: rejected', {
                        event: 'join-meeting',
                        meetingCode,
                        reason: 'MEETING_ENDED',
                    });
                    socket.emit('join-error', { reason: 'MEETING_ENDED' });
                    return;
                }

                if (meeting.status !== 'ongoing') {
                    socketLog(socket).warn('join-meeting: rejected', { event: 'join-meeting', meetingCode, reason: 'MEETING_NOT_STARTED' });
                    socket.emit('join-error', { reason: 'MEETING_NOT_STARTED' });
                    return;
                }

                if (!socket.data.user && !meeting.guestParticipantsAllowed) {
                    socketLog(socket).warn('join-meeting: rejected', {
                        event: 'join-meeting',
                        meetingCode,
                        reason: 'GUEST_NOT_ALLOWED',
                    });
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
                    (!socket.data.user && kickedIps.get(meetingCode)?.has(clientIp))
                ) {
                    socketLog(socket).warn('join-meeting: rejected', {
                        event: 'join-meeting',
                        meetingCode,
                        reason: 'KICKED',
                    });
                    socket.emit('join-error', { reason: 'KICKED' });
                    return;
                }

                if (identityKey) {
                    const deniedUntil = deniedIdentities.get(meetingCode)?.get(identityKey);
                    if (deniedUntil !== undefined) {
                        if (Date.now() < deniedUntil) {
                            socketLog(socket).warn('join-meeting: rejected', {
                                event: 'join-meeting',
                                meetingCode,
                                reason: 'DENIED',
                            });
                            socket.emit('join-error', { reason: 'DENIED' });
                            return;
                        }
                        deniedIdentities.get(meetingCode)?.delete(identityKey);
                    }
                }

                const isHost = Boolean(
                    meeting.hostId.toString() === socket.data.user?.userId
                );
                const wasPreviouslyAdmitted = Boolean(
                    identityKey && admittedIdentities.get(meetingCode)?.has(identityKey)
                );
                const shouldWait = Boolean(
                    meeting.settings?.waitingRoom && !isHost && !wasPreviouslyAdmitted
                );
                const sameIdentity = (e: RoomParticipant, status: ParticipantStatus) =>
                    e.status === status && identityKey !== null && getIdentityKey(e.userId, e.guestId) === identityKey;
                const mine = (status: ParticipantStatus) =>
                    existingRoom ? [...existingRoom.values()].filter((e) => sameIdentity(e, status)).length : 0;

                const existingRoom = rooms.get(meetingCode);
                if (shouldWait && getWaitingCount(existingRoom) - mine('waiting') >= MAX_WAITING_ROOM_PARTICIPANTS) {
                    socketLog(socket).warn('join-meeting: rejected', {
                        event: 'join-meeting',
                        meetingCode,
                        reason: 'WAITING_ROOM_FULL',
                    });
                    socket.emit('join-error', { reason: 'WAITING_ROOM_FULL' });
                    return;
                }

                if (!shouldWait && getAdmittedCount(existingRoom) - mine('admitted') >= MAX_MEETING_PARTICIPANTS) {
                    socketLog(socket).warn('join-meeting: rejected', {
                        event: 'join-meeting',
                        meetingCode,
                        reason: 'ROOM_FULL',
                    });
                    socket.emit('join-error', { reason: 'ROOM_FULL' });
                    return;
                }

                // Evict stale same-identity entries before capacity check (without deleting room state)
                if (existingRoom && identityKey) {
                    for (const [oldSocketId, oldEntry] of Array.from(existingRoom.entries())) {
                        if (oldSocketId === socket.id) continue;
                        if (getIdentityKey(oldEntry.userId, oldEntry.guestId) !== identityKey) continue;

                        existingRoom.delete(oldSocketId);
                        if (oldEntry.status === 'waiting') {
                            emitWaitingRoomUpdate(io, meetingCode);
                        }
                        if (oldEntry.status === 'admitted') {
                            if (activeSharers.get(meetingCode) === oldSocketId) {
                                activeSharers.delete(meetingCode);
                                io.to(meetingCode).emit('participant-screen-share', {
                                    socketId: oldSocketId,
                                    sharing: false,
                                });
                            }
                            io.to(meetingCode).emit('participant-left', { socketId: oldSocketId });
                        }
                        socketLog(socket).info('join-meeting: evicted same-identity socket', {
                            event: 'join-meeting',
                            meetingCode,
                            evictedSocketId: oldSocketId,
                        });
                        io.sockets.sockets.get(oldSocketId)?.disconnect(true);
                    }
                }

                // Ensure a socket switching rooms doesn't leave stale presence behind
                await removeParticipant(io, socket);
                cancelAbandonTimer(meetingCode);

                const participant: RoomParticipant = {
                    displayName,
                    isHost,
                    status: shouldWait ? 'waiting' : 'admitted',
                    micOn,
                    cameraOn,
                    ...(socket.data.user ? { userId: socket.data.user.userId } : {}),
                    ...(resolvedGuestId ? { guestId: resolvedGuestId } : {}),
                };

                const existingParticipants = addParticipant(meetingCode, socket.id, participant);
                socket.data.meetingCode = meetingCode;

                if (shouldWait) {
                    socketLog(socket).info('join-meeting: waiting', {
                        event: 'join-meeting',
                        status: 'waiting',
                        isHost,
                    });
                    socket.emit('waiting-for-admission');
                    emitWaitingRoomUpdate(io, meetingCode);
                    return;
                }

                await socket.join(meetingCode);
                await markParticipantRejoined(meetingCode, {
                    ...(socket.data.user?.userId ? { userId: socket.data.user.userId } : {}),
                    ...(resolvedGuestId ? { guestId: resolvedGuestId, guestName: displayName } : {}),
                });
                socketLog(socket).info('join-meeting: admitted', {
                    event: 'join-meeting',
                    status: 'admitted',
                    isHost,
                });
                socket.emit('existing-participants', existingParticipants);
                if (!isHost && meeting.settings?.muteOnEntry) {
                    socket.emit('force-mute');
                }
                socket.to(meetingCode).emit('participant-joined', {
                    socketId: socket.id,
                    displayName,
                    isHost,
                    micOn,
                    cameraOn,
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
            withSocketValidation(socket, 'admit-participant', targetSocketPayloadSchema, async ({ socketId: targetSocketId }) => {
                const ctx = getHostContext(socket.id);
                if (!ctx) {
                    socketLog(socket).warn('admit-participant: forbidden (non-host)', {
                        event: 'admit-participant',
                        targetSocketId,
                    });
                    return;
                }

                const { meetingCode, room } = ctx;
                const target = room.get(targetSocketId);
                if (target?.status !== 'waiting') return;

                if (getAdmittedCount(room) >= MAX_MEETING_PARTICIPANTS) {
                    socketLog(socket).warn('admit-participant: failed', {
                        event: 'admit-participant',
                        targetSocketId,
                        targetUserId: target.userId ?? null,
                        reason: 'ROOM_FULL',
                    });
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
                    targetSocket.data.meetingCode = meetingCode;
                    await targetSocket.join(meetingCode);
                    await markParticipantRejoined(meetingCode, {
                        ...(target.userId ? { userId: target.userId } : {}),
                        ...(target.guestId ? { guestId: target.guestId, guestName: target.displayName } : {}),
                        isHost: target.isHost,
                    });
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
                        micOn: target.micOn,
                        cameraOn: target.cameraOn,
                    });
                }

                socketLog(socket).info('admit-participant: admitted', {
                    event: 'admit-participant',
                    targetSocketId,
                    targetUserId: target.userId ?? null,
                });
                emitWaitingRoomUpdate(io, meetingCode);
            })
        );

        socket.on(
            'deny-participant',
            withSocketValidation(socket, 'deny-participant', targetSocketPayloadSchema, async ({ socketId: targetSocketId }) => {
                const ctx = getHostContext(socket.id);
                if (!ctx) {
                    socketLog(socket).warn('deny-participant: forbidden (non-host)', {
                        event: 'deny-participant',
                        targetSocketId,
                    });
                    return;
                }

                const { meetingCode, room } = ctx;
                const target = room.get(targetSocketId);
                if (target?.status !== 'waiting') return;

                room.delete(targetSocketId);
                const targetIdentityKey = getIdentityKey(target.userId, target.guestId);
                if (targetIdentityKey) {
                    let deniedMap = deniedIdentities.get(meetingCode);
                    if (!deniedMap) {
                        deniedMap = new Map<string, number>();
                        deniedIdentities.set(meetingCode, deniedMap);
                    }
                    deniedMap.set(targetIdentityKey, Date.now() + DENY_COOLDOWN_MS);
                }

                await markParticipantLeft(meetingCode, {
                    ...(target.userId ? { userId: target.userId } : {}),
                    ...(target.guestId ? { guestId: target.guestId } : {}),
                    endIfEmpty: false,
                });

                const targetSocket = io.sockets.sockets.get(targetSocketId);
                if (targetSocket) {
                    delete targetSocket.data.meetingCode;
                }
                io.to(targetSocketId).emit('admission-denied');
                socketLog(socket).info('deny-participant: denied', {
                    event: 'deny-participant',
                    targetSocketId,
                    targetUserId: target.userId ?? null,
                });
                emitWaitingRoomUpdate(io, meetingCode);
                deleteRoomIfEmpty(meetingCode, room);
            })
        );

        socket.on(
            'mute-participant',
            withSocketValidation(socket, 'mute-participant', targetSocketPayloadSchema, ({ socketId: targetSocketId }) => {
                const ctx = getHostContext(socket.id);
                if (!ctx) {
                    socketLog(socket).warn('mute-participant: forbidden (non-host)', {
                        event: 'mute-participant',
                        targetSocketId,
                    });
                    return;
                }

                const target = ctx.room.get(targetSocketId);
                if (target?.status !== 'admitted' || targetSocketId === socket.id) return;

                io.to(targetSocketId).emit('force-mute');
                socketLog(socket).info('mute-participant: muted', {
                    event: 'mute-participant',
                    targetSocketId,
                    targetUserId: target.userId ?? null,
                });
            })
        );

        socket.on(
            'mute-all-participants',
            withSocketValidation(socket, 'mute-all-participants', emptyPayloadSchema, () => {
                const ctx = getHostContext(socket.id);
                if (!ctx) {
                    socketLog(socket).warn('mute-all-participants: forbidden (non-host)', {
                        event: 'mute-all-participants',
                    });
                    return;
                }

                let mutedCount = 0;
                for (const [id, entry] of ctx.room.entries()) {
                    if (!entry.isHost && entry.status === 'admitted') {
                        io.to(id).emit('force-mute');
                        mutedCount += 1;
                    }
                }
                socketLog(socket).info('mute-all-participants: muted all', {
                    event: 'mute-all-participants',
                    mutedCount,
                });
            })
        );

        socket.on(
            'kick-participant',
            withSocketValidation(socket, 'kick-participant', targetSocketPayloadSchema, ({ socketId: targetSocketId }) => {
                const ctx = getHostContext(socket.id);
                if (!ctx) {
                    socketLog(socket).warn('kick-participant: forbidden (non-host)', {
                        event: 'kick-participant',
                        targetSocketId,
                    });
                    return;
                }

                const { meetingCode, room } = ctx;
                const target = room.get(targetSocketId);
                if (!target || targetSocketId === socket.id) return;

                const identityKey = getIdentityKey(target.userId, target.guestId);
                if (identityKey) {
                    addToScopedSet(kickedIdentities, meetingCode, identityKey);
                    admittedIdentities.get(meetingCode)?.delete(identityKey);
                }

                socketLog(socket).info('kick-participant: kicked', {
                    event: 'kick-participant',
                    targetSocketId,
                    targetUserId: target.userId ?? null,
                });

                const targetSocket = io.sockets.sockets.get(targetSocketId);
                if (targetSocket) {
                    if (!target.userId) {
                        addToScopedSet(kickedIps, meetingCode, getSocketIp(targetSocket));
                    }
                    targetSocket.emit('kicked');
                    targetSocket.disconnect(true);
                }
            })
        );

        socket.on(
            'leave-meeting',
            withSocketValidation(socket, 'leave-meeting', emptyPayloadSchema, async () => {
                socketLog(socket).info('leave-meeting', { event: 'leave-meeting' });
                await removeParticipant(io, socket);
            })
        );

        for (const eventName of ['webrtc-offer', 'webrtc-answer'] as const) {
            socket.on(
                eventName,
                withSocketValidation(socket, eventName, webrtcSdpPayloadSchema, ({ to, sdp }) => {
                    if (!areAdmittedPeers(socket.id, to) || !io.sockets.sockets.has(to)) {
                        socketLog(socket).debug(`${eventName}: dropped (peers not admitted)`, {
                            event: eventName,
                            targetSocketId: to,
                        });
                        return;
                    }
                    io.to(to).emit(eventName, { from: socket.id, sdp });
                })
            );
        }

        socket.on(
            'webrtc-ice-candidate',
            withSocketValidation(socket, 'webrtc-ice-candidate', webrtcIceCandidatePayloadSchema, ({ to, candidate }) => {
                if (!areAdmittedPeers(socket.id, to) || !io.sockets.sockets.has(to)) {
                    socketLog(socket).debug('webrtc-ice-candidate: dropped (peers not admitted)', {
                        event: 'webrtc-ice-candidate',
                        targetSocketId: to,
                    });
                    return;
                }
                io.to(to).emit('webrtc-ice-candidate', { from: socket.id, candidate });
            })
        );

        socket.on(
            'media-state-changed',
            withSocketValidation(socket, 'media-state-changed', mediaStateChangedPayloadSchema, ({ micOn, cameraOn }) => {
                const meetingCode = getSocketMeetingCode(socket.id);
                if (!meetingCode) return;

                const entry = rooms.get(meetingCode)?.get(socket.id);
                if (entry?.status !== 'admitted') return;

                entry.micOn = micOn;
                entry.cameraOn = cameraOn;

                socketLog(socket).debug('media-state-changed', {
                    event: 'media-state-changed',
                    micOn,
                    cameraOn,
                });

                socket.to(meetingCode).emit('participant-media-changed', {
                    socketId: socket.id,
                    micOn,
                    cameraOn,
                });
            })
        );

        socket.on(
            'chat-message',
            withSocketValidation(socket, 'chat-message', chatMessagePayloadSchema, async ({ text }) => {
                const meetingCode = getSocketMeetingCode(socket.id);
                if (!meetingCode) return;

                const sender = rooms.get(meetingCode)?.get(socket.id);
                if (sender?.status !== 'admitted') return;

                const settings = await getRoomSettings(meetingCode);
                if (!settings.allowChat) {
                    socketLog(socket).warn('chat-message: rejected', {
                        event: 'chat-message',
                        reason: 'CHAT_DISABLED',
                    });
                    socket.emit('chat-error', { reason: 'CHAT_DISABLED' });
                    return;
                }

                if (!consumeChatToken(socket.id)) {
                    socketLog(socket).warn('chat-message: rejected', {
                        event: 'chat-message',
                        reason: 'RATE_LIMITED',
                    });
                    socket.emit('chat-error', { reason: 'RATE_LIMITED' });
                    return;
                }

                socketLog(socket).debug('chat-message', {
                    event: 'chat-message',
                    length: text.length,
                });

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
            withSocketValidation(socket, 'screen-share-state', screenShareStatePayloadSchema, async ({ sharing }, ack) => {
                const meetingCode = getSocketMeetingCode(socket.id);
                if (!meetingCode) {
                    ack?.({ ok: false, reason: 'NOT_IN_MEETING' });
                    return;
                }

                const sender = rooms.get(meetingCode)?.get(socket.id);
                if (sender?.status !== 'admitted') {
                    ack?.({ ok: false, reason: 'NOT_ADMITTED' });
                    return;
                }

                if (sharing) {
                    const settings = await getRoomSettings(meetingCode);
                    if (!sender.isHost && !settings.allowScreenShare) {
                        socketLog(socket).warn('screen-share-state: denied', {
                            event: 'screen-share-state',
                            reason: 'SCREEN_SHARE_DISABLED',
                        });
                        socket.emit('screen-share-denied', { reason: 'SCREEN_SHARE_DISABLED' });
                        ack?.({ ok: false, reason: 'SCREEN_SHARE_DISABLED' });
                        return;
                    }

                    const currentSharer = activeSharers.get(meetingCode);
                    if (currentSharer && currentSharer !== socket.id && !sender.isHost) {
                        socketLog(socket).warn('screen-share-state: denied', {
                            event: 'screen-share-state',
                            reason: 'ALREADY_SHARING',
                        });
                        socket.emit('screen-share-denied', { reason: 'ALREADY_SHARING' });
                        ack?.({ ok: false, reason: 'ALREADY_SHARING' });
                        return;
                    }

                    if (currentSharer && currentSharer !== socket.id && sender.isHost) {
                        io.to(currentSharer).emit('force-stop-share');
                        socket.to(meetingCode).emit('participant-screen-share', {
                            socketId: currentSharer,
                            sharing: false,
                        });
                    }

                    activeSharers.set(meetingCode, socket.id);
                } else if (activeSharers.get(meetingCode) === socket.id) {
                    activeSharers.delete(meetingCode);
                }

                socketLog(socket).info(`screen-share-state: ${sharing ? 'started' : 'stopped'}`, {
                    event: 'screen-share-state',
                    sharing,
                });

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
                socketLog(socket).error('disconnect: cleanup error', {
                    event: 'disconnect',
                    ...logErr(error),
                });
            }
        });
    });
}

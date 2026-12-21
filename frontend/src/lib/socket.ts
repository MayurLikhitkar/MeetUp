import { io, type Socket } from 'socket.io-client';
import { API_URL } from '../config/envConfig';
import type { MeetingSettings } from '../types/meeting';

export interface RoomParticipantInfo {
    socketId: string;
    displayName: string;
    isHost: boolean;
    micOn?: boolean;
    cameraOn?: boolean;
}

export interface WaitingParticipantInfo {
    socketId: string;
    displayName: string;
}

export interface ChatMessagePayload {
    id: string;
    socketId: string;
    name: string;
    text: string;
    time: string;
}

export interface ServerToClientEvents {
    'existing-participants': (participants: RoomParticipantInfo[]) => void;
    'participant-joined': (participant: RoomParticipantInfo) => void;
    'participant-left': (payload: { socketId: string }) => void;
    'join-error': (payload: { reason: string }) => void;
    'webrtc-offer': (payload: { from: string; sdp: RTCSessionDescriptionInit }) => void;
    'webrtc-answer': (payload: { from: string; sdp: RTCSessionDescriptionInit }) => void;
    'webrtc-ice-candidate': (payload: { from: string; candidate: RTCIceCandidateInit }) => void;
    'participant-media-changed': (payload: {
        socketId: string;
        micOn: boolean;
        cameraOn: boolean;
    }) => void;
    'waiting-for-admission': () => void;
    'waiting-room-update': (participants: WaitingParticipantInfo[]) => void;
    'admission-granted': () => void;
    'admission-denied': () => void;
    'force-mute': () => void;
    'kicked': () => void;
    'guest-identity': (payload: { guestId: string }) => void;
    'meeting-ended': () => void;
    'chat-message': (payload: ChatMessagePayload) => void;
    'chat-error': (payload: { reason: string }) => void;
    'screen-share-denied': (payload: { reason: string }) => void;
    'participant-screen-share': (payload: { socketId: string; sharing: boolean }) => void;
    'force-stop-share': () => void;
    'settings-updated': (settings: MeetingSettings) => void;
    'admit-failed': (payload: { reason: string }) => void;
    'error': (payload: { code: string; message?: string }) => void;
}

export interface ClientToServerEvents {
    'join-meeting': (payload: {
        meetingCode: string;
        displayName: string;
        guestId?: string;
        micOn?: boolean;
        cameraOn?: boolean;
    }) => void;
    'leave-meeting': () => void;
    'webrtc-offer': (payload: { to: string; sdp: RTCSessionDescriptionInit }) => void;
    'webrtc-answer': (payload: { to: string; sdp: RTCSessionDescriptionInit }) => void;
    'webrtc-ice-candidate': (payload: { to: string; candidate: RTCIceCandidateInit }) => void;
    'media-state-changed': (payload: { micOn: boolean; cameraOn: boolean }) => void;
    'admit-participant': (payload: { socketId: string }) => void;
    'deny-participant': (payload: { socketId: string }) => void;
    'mute-participant': (payload: { socketId: string }) => void;
    'mute-all-participants': () => void;
    'kick-participant': (payload: { socketId: string }) => void;
    'chat-message': (payload: { text: string }) => void;
    'screen-share-state': (
        payload: { sharing: boolean },
        ack?: (res: { ok: boolean; reason?: string }) => void
    ) => void;
}

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function deriveSocketUrl(): string {
    const raw = API_URL ?? window.location.origin;
    try {
        return new URL(raw, window.location.origin).origin;
    } catch {
        return raw.replace(/\/api\/?$/, '');
    }
}

let socketInstance: AppSocket | null = null;

export function getSocket(): AppSocket {
    socketInstance ??= io(deriveSocketUrl(), {
        withCredentials: true,
        autoConnect: false,
        transports: ['websocket', 'polling'],
    });
    return socketInstance;
}

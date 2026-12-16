import { io, type Socket } from 'socket.io-client';
import { API_URL } from '../config/envConfig';

export interface RoomParticipantInfo {
    socketId: string;
    displayName: string;
    isHost: boolean;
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
}

export interface ClientToServerEvents {
    'join-meeting': (payload: {
        meetingCode: string;
        displayName: string;
        guestId?: string;
    }) => void;
    'leave-meeting': () => void;
    'webrtc-offer': (payload: { to: string; sdp: RTCSessionDescriptionInit }) => void;
    'webrtc-answer': (payload: { to: string; sdp: RTCSessionDescriptionInit }) => void;
    'webrtc-ice-candidate': (payload: { to: string; candidate: RTCIceCandidateInit }) => void;
    'media-state-changed': (payload: { micOn: boolean; cameraOn: boolean }) => void;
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
    if (!socketInstance) {
        socketInstance = io(deriveSocketUrl(), {
            withCredentials: true,
            autoConnect: false,
            transports: ['websocket', 'polling'],
        });
    }
    return socketInstance;
}

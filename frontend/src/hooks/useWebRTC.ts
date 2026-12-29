import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { refreshSession } from '../config/apiConfig';
import { fetchIceServers } from '../services/meetingService';
import {
    getSocket,
    type AppSocket,
    type ChatMessagePayload,
    type RoomParticipantInfo,
    type WaitingParticipantInfo,
} from '../lib/socket';
import type { ChatMessage, MeetingSettings } from '../types/meeting';
import { STORAGE_KEYS } from '../utils/constants';

export interface UseWebRTCOptions {
    meetingCode: string;
    displayName: string;
    guestId?: string;
    isHost?: boolean;
    allowScreenShare?: boolean;
    initialMicOn?: boolean;
    initialCameraOn?: boolean;
    enabled?: boolean;
}

export interface RemoteParticipant extends RoomParticipantInfo {
    micOn: boolean;
    cameraOn: boolean;
}

export type WaitingRoomStatus = 'idle' | 'waiting' | 'admitted' | 'denied';

export interface UseWebRTCReturn {
    localStream: MediaStream | null;
    displayStream: MediaStream | null;
    remoteStreams: Record<string, MediaStream>;
    participants: RemoteParticipant[];
    waitingParticipants: WaitingParticipantInfo[];
    waitingRoomStatus: WaitingRoomStatus;
    wasKicked: boolean;
    meetingEnded: boolean;
    messages: ChatMessage[];
    updatedSettings: MeetingSettings | null;
    micOn: boolean;
    cameraOn: boolean;
    isScreenSharing: boolean;
    sharingPeerId: string | null;
    joinError: string | null;
    toggleMic: () => void;
    toggleCamera: () => Promise<void>;
    toggleScreenShare: () => Promise<void>;
    leave: () => void;
    sendMessage: (text: string) => void;
    admitParticipant: (socketId: string) => void;
    denyParticipant: (socketId: string) => void;
    muteParticipant: (socketId: string) => void;
    muteAllParticipants: () => void;
    kickParticipant: (socketId: string) => void;
}
const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
    width: { ideal: 640, max: 640 },
    height: { ideal: 360, max: 360 },
    frameRate: { ideal: 24, max: 24 },
};

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
};

const FALLBACK_ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

async function replaceVideoTrackForPeers(
    peers: Map<string, RTCPeerConnection>,
    track: MediaStreamTrack | null
): Promise<void> {
    const updates: Promise<void>[] = [];
    for (const pc of peers.values()) {
        const videoSender = pc
            .getTransceivers()
            .find((t) => t.receiver.track.kind === 'video')?.sender;
        if (videoSender) {
            updates.push(videoSender.replaceTrack(track));
        }
    }
    await Promise.all(updates);
}

export function useWebRTC({
    meetingCode,
    displayName,
    guestId,
    isHost = false,
    allowScreenShare = false,
    initialMicOn = true,
    initialCameraOn = true,
    enabled = true,
}: UseWebRTCOptions): UseWebRTCReturn {
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [displayStream, setDisplayStream] = useState<MediaStream | null>(null);
    const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
    const [participants, setParticipants] = useState<RemoteParticipant[]>([]);
    const [waitingParticipants, setWaitingParticipants] = useState<WaitingParticipantInfo[]>([]);
    const [waitingRoomStatus, setWaitingRoomStatus] = useState<WaitingRoomStatus>('idle');
    const [wasKicked, setWasKicked] = useState<boolean>(false);
    const [meetingEnded, setMeetingEnded] = useState<boolean>(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [updatedSettings, setUpdatedSettings] = useState<MeetingSettings | null>(null);
    const [micOn, setMicOn] = useState<boolean>(initialMicOn);
    const [cameraOn, setCameraOn] = useState<boolean>(initialCameraOn);
    const [isScreenSharing, setIsScreenSharing] = useState<boolean>(false);
    const [sharingPeerId, setSharingPeerId] = useState<string | null>(null);
    const [joinError, setJoinError] = useState<string | null>(null);

    const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
    const iceCacheRef = useRef<{
        iceServers: RTCIceServer[];
        fetchedAt: number;
        ttlMs: number;
    } | null>(null);
    const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
    const offeredPeersRef = useRef<Set<string>>(new Set());
    const iceRestartAttemptedRef = useRef<Set<string>>(new Set());
    const participantsRef = useRef<RemoteParticipant[]>([]);
    const isRefreshingAuthRef = useRef<boolean>(false);
    const acquiringCameraRef = useRef<boolean>(false);
    const localStreamRef = useRef<MediaStream | null>(null);
    const screenStreamRef = useRef<MediaStream | null>(null);
    const micOnRef = useRef<boolean>(initialMicOn);
    const cameraOnRef = useRef<boolean>(initialCameraOn);
    const isHostRef = useRef<boolean>(isHost);
    const allowScreenShareRef = useRef<boolean>(allowScreenShare);
    const hasLeftRef = useRef<boolean>(false);

    useEffect(() => {
        isHostRef.current = isHost;
    }, [isHost]);

    useEffect(() => {
        allowScreenShareRef.current = allowScreenShare;
    }, [allowScreenShare]);

    const stopScreenShare = useCallback(async () => {
        const screenStream = screenStreamRef.current;
        if (screenStream) {
            for (const track of screenStream.getTracks()) {
                track.stop();
            }
            screenStreamRef.current = null;
            const socket = getSocket();
            if (socket.connected) {
                socket.emit('screen-share-state', { sharing: false }, () => { });
            }
        }

        const cameraTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
        await replaceVideoTrackForPeers(peersRef.current, cameraTrack);
        setDisplayStream(null);
        setIsScreenSharing(false);
    }, []);

    const cleanupResources = useCallback(() => {
        if (hasLeftRef.current) return;
        hasLeftRef.current = true;

        for (const pc of peersRef.current.values()) {
            pc.ontrack = null;
            pc.onicecandidate = null;
            pc.oniceconnectionstatechange = null;
            pc.close();
        }
        peersRef.current.clear();
        pendingCandidatesRef.current.clear();
        offeredPeersRef.current.clear();
        iceRestartAttemptedRef.current.clear();
        participantsRef.current = [];

        if (screenStreamRef.current) {
            for (const track of screenStreamRef.current.getTracks()) {
                track.stop();
            }
            screenStreamRef.current = null;
        }

        if (localStreamRef.current) {
            for (const track of localStreamRef.current.getTracks()) {
                track.stop();
            }
            localStreamRef.current = null;
        }

        const socket = getSocket();
        if (socket.connected) {
            socket.emit('leave-meeting');
            socket.disconnect();
        }
    }, []);

    const leave = useCallback(() => {
        cleanupResources();
        setLocalStream(null);
        setDisplayStream(null);
        setRemoteStreams({});
        setParticipants([]);
        setWaitingParticipants([]);
        setSharingPeerId(null);
        setIsScreenSharing(false);
    }, [cleanupResources]);

    const setMicEnabled = useCallback((nextMicOn: boolean) => {
        micOnRef.current = nextMicOn;
        setMicOn(nextMicOn);

        if (localStreamRef.current) {
            for (const track of localStreamRef.current.getAudioTracks()) {
                track.enabled = nextMicOn;
            }
        }

        const socket = getSocket();
        if (socket.connected) {
            socket.emit('media-state-changed', {
                micOn: nextMicOn,
                cameraOn: cameraOnRef.current,
            });
        }
    }, []);

    const toggleMic = useCallback(() => {
        setMicEnabled(!micOnRef.current);
    }, [setMicEnabled]);

    const admitParticipant = useCallback((socketId: string) => {
        const socket = getSocket();
        if (socket.connected) {
            socket.emit('admit-participant', { socketId });
        }
    }, []);

    const denyParticipant = useCallback((socketId: string) => {
        const socket = getSocket();
        if (socket.connected) {
            socket.emit('deny-participant', { socketId });
        }
    }, []);

    const muteParticipant = useCallback((socketId: string) => {
        const socket = getSocket();
        if (socket.connected) {
            socket.emit('mute-participant', { socketId });
        }
    }, []);

    const muteAllParticipants = useCallback(() => {
        const socket = getSocket();
        if (socket.connected) {
            socket.emit('mute-all-participants');
        }
    }, []);

    const kickParticipant = useCallback((socketId: string) => {
        const socket = getSocket();
        if (socket.connected) {
            socket.emit('kick-participant', { socketId });
        }
    }, []);

    const sendMessage = useCallback((text: string) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        const socket = getSocket();
        if (socket.connected) {
            socket.emit('chat-message', { text: trimmed });
        }
    }, []);

    const toggleCamera = useCallback(async () => {
        const nextCameraOn = !cameraOnRef.current;

        if (nextCameraOn && !localStreamRef.current?.getVideoTracks()[0]) {
            if (acquiringCameraRef.current) return;
            acquiringCameraRef.current = true;
            try {
                const videoStream = await navigator.mediaDevices.getUserMedia({
                    video: VIDEO_CONSTRAINTS,
                });
                const videoTrack = videoStream.getVideoTracks()[0];
                if (!videoTrack) return;

                if (localStreamRef.current) {
                    localStreamRef.current.addTrack(videoTrack);
                } else {
                    localStreamRef.current = new MediaStream([videoTrack]);
                }
                setLocalStream(localStreamRef.current);

                if (!screenStreamRef.current) {
                    await replaceVideoTrackForPeers(peersRef.current, videoTrack);
                }
            } catch {
                toast.error('Could not access camera');
                return;
            } finally {
                acquiringCameraRef.current = false;
            }
        } else if (localStreamRef.current) {
            for (const track of localStreamRef.current.getVideoTracks()) {
                track.enabled = nextCameraOn;
            }
        }

        cameraOnRef.current = nextCameraOn;
        setCameraOn(nextCameraOn);

        const socket = getSocket();
        if (socket.connected) {
            socket.emit('media-state-changed', {
                micOn: micOnRef.current,
                cameraOn: nextCameraOn,
            });
        }
    }, []);

    const toggleScreenShare = useCallback(async () => {
        if (screenStreamRef.current) {
            await stopScreenShare();
            return;
        }

        if (!isHostRef.current && !allowScreenShareRef.current) {
            toast.error('Screen sharing is disabled by the host');
            return;
        }

        const socket = getSocket();

        if (!socket.connected) {
            toast.error('Reconnect to the meeting before sharing your screen');
            return;
        }

        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];
        if (!screenTrack) {
            for (const track of screenStream.getTracks()) {
                track.stop();
            }
            return;
        }

        if (socket.connected) {
            const ackResult = await new Promise<{ ok: boolean; reason?: string }>((resolve) => {
                socket
                    .timeout(5000)
                    .emit('screen-share-state', { sharing: true }, (err, res) => {
                        if (err) {
                            resolve({ ok: false, reason: 'TIMEOUT' });
                            return;
                        }
                        resolve(res);
                    });
            });

            if (!ackResult.ok) {
                for (const track of screenStream.getTracks()) {
                    track.stop();
                }
                toast.error(
                    ackResult.reason === 'ALREADY_SHARING'
                        ? 'Someone else is already sharing their screen'
                        : ackResult.reason === 'TIMEOUT'
                            ? 'Screen share request timed out'
                            : 'Screen sharing is disabled by the host'
                );
                return;
            }
        }

        screenStreamRef.current = screenStream;
        setDisplayStream(screenStream);
        screenTrack.onended = () => {
            void stopScreenShare();
        };

        await replaceVideoTrackForPeers(peersRef.current, screenTrack);
        setIsScreenSharing(true);
    }, [stopScreenShare]);

    useEffect(() => {
        if (!enabled) return;

        let cancelled = false;
        hasLeftRef.current = false;
        const socket = getSocket();

        const getPeerDisplayName = (peerId: string): string =>
            participantsRef.current.find((p) => p.socketId === peerId)?.displayName || 'Participant';

        const closePeerConnection = (peerId: string) => {
            const pc = peersRef.current.get(peerId);
            if (pc) {
                pc.ontrack = null;
                pc.onicecandidate = null;
                pc.oniceconnectionstatechange = null;
                pc.close();
                peersRef.current.delete(peerId);
            }
            offeredPeersRef.current.delete(peerId);
            iceRestartAttemptedRef.current.delete(peerId);
        };

        const ensureIceServers = async (): Promise<RTCIceServer[]> => {
            const cached = iceCacheRef.current;
            if (cached && Date.now() - cached.fetchedAt < cached.ttlMs / 2) {
                return cached.iceServers;
            }

            try {
                const res = await fetchIceServers(meetingCode);
                if (res.success && res.data?.iceServers?.length) {
                    const ttlMs = (res.data.ttlSeconds ?? 3600) * 1000;
                    iceCacheRef.current = {
                        iceServers: res.data.iceServers,
                        fetchedAt: Date.now(),
                        ttlMs,
                    };
                    return res.data.iceServers;
                }
            } catch {
                // Fall back to cached or STUN-only if ICE server fetch fails
            }

            return cached?.iceServers ?? FALLBACK_ICE_SERVERS;
        };

        const createPeerConnection = (
            peerId: string,
            iceServers: RTCIceServer[]
        ): RTCPeerConnection => {
            closePeerConnection(peerId);
            const pc = new RTCPeerConnection({ iceServers });
            peersRef.current.set(peerId, pc);

            const stream = localStreamRef.current;
            const audioTrack = stream?.getAudioTracks()[0];
            if (stream && audioTrack) {
                pc.addTrack(audioTrack, stream);
            } else {
                pc.addTransceiver('audio', { direction: 'recvonly' });
            }

            const activeScreenTrack = screenStreamRef.current?.getVideoTracks()[0];
            const cameraTrack = stream?.getVideoTracks()[0];

            if (activeScreenTrack && screenStreamRef.current) {
                pc.addTrack(activeScreenTrack, screenStreamRef.current);
            } else if (cameraTrack && stream) {
                pc.addTrack(cameraTrack, stream);
            } else {
                // Preserve a video sender for future camera/screen-share replacement.
                pc.addTransceiver('video', { direction: 'sendrecv' });
            }

            pc.onicecandidate = (event) => {
                if (event.candidate) {
                    socket.emit('webrtc-ice-candidate', {
                        to: peerId,
                        candidate: event.candidate.toJSON(),
                    });
                }
            };

            pc.oniceconnectionstatechange = () => {
                const state = pc.iceConnectionState;
                if (state === 'connected' || state === 'completed') {
                    iceRestartAttemptedRef.current.delete(peerId);
                    return;
                }
                if (state !== 'failed') return;

                if (offeredPeersRef.current.has(peerId) && !iceRestartAttemptedRef.current.has(peerId)) {
                    iceRestartAttemptedRef.current.add(peerId);
                    void (async () => {
                        try {
                            const offer = await pc.createOffer({ iceRestart: true });
                            await pc.setLocalDescription(offer);
                            if (pc.localDescription) {
                                socket.emit('webrtc-offer', {
                                    to: peerId,
                                    sdp: pc.localDescription.toJSON(),
                                });
                            }
                        } catch {
                            toast.error(`Connection to ${getPeerDisplayName(peerId)} was lost`);
                        }
                    })();
                    return;
                }

                toast.error(`Connection to ${getPeerDisplayName(peerId)} was lost`);
            };

            pc.ontrack = (event) => {
                const incomingStream = event.streams[0];
                if (incomingStream) {
                    setRemoteStreams((prev) => ({ ...prev, [peerId]: incomingStream }));
                    return;
                }
                setRemoteStreams((prev) => {
                    const existing = prev[peerId] ?? new MediaStream();
                    existing.addTrack(event.track);
                    return { ...prev, [peerId]: existing };
                });
            };

            return pc;
        };

        const flushPendingCandidates = async (peerId: string, pc: RTCPeerConnection) => {
            const queued = pendingCandidatesRef.current.get(peerId);
            if (!queued || queued.length === 0) return;

            pendingCandidatesRef.current.delete(peerId);
            await Promise.all(
                queued.map((candidate) => pc.addIceCandidate(new RTCIceCandidate(candidate)))
            );
        };

        const connectToPeer = async (peer: RoomParticipantInfo, iceServers: RTCIceServer[]) => {
            try {
                const pc = createPeerConnection(peer.socketId, iceServers);
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                if (pc.localDescription) {
                    offeredPeersRef.current.add(peer.socketId);
                    socket.emit('webrtc-offer', {
                        to: peer.socketId,
                        sdp: pc.localDescription.toJSON(),
                    });
                }
            } catch (error) {
                console.error('Failed to create WebRTC offer', { peerId: peer.socketId, error });
            }
        };

        const handleExistingParticipants = async (existing: RoomParticipantInfo[]) => {
            setWaitingRoomStatus('admitted');
            // Reset any prior peer connections (e.g. after a socket reconnect)
            for (const existingPeerId of Array.from(peersRef.current.keys())) {
                closePeerConnection(existingPeerId);
            }
            pendingCandidatesRef.current.clear();
            setRemoteStreams({});
            setSharingPeerId(null);

            const nextParticipants = existing.map((p) => ({
                ...p,
                micOn: p.micOn ?? true,
                cameraOn: p.cameraOn ?? true,
            }));
            participantsRef.current = nextParticipants;
            setParticipants(nextParticipants);

            const iceServers = await ensureIceServers();
            await Promise.all(existing.map((peer) => connectToPeer(peer, iceServers)));
        };

        const handleParticipantJoined = (participant: RoomParticipantInfo) => {
            setParticipants((prev) => {
                if (prev.some((p) => p.socketId === participant.socketId)) {
                    return prev;
                }
                const next = [
                    ...prev,
                    {
                        ...participant,
                        micOn: participant.micOn ?? true,
                        cameraOn: participant.cameraOn ?? true,
                    },
                ];
                participantsRef.current = next;
                return next;
            });
        };

        const handleWebRTCOffer = async ({
            from,
            sdp,
        }: {
            from: string;
            sdp: RTCSessionDescriptionInit;
        }) => {
            try {
                let pc = peersRef.current.get(from);
                if (!pc) {
                    const iceServers = await ensureIceServers();
                    pc = createPeerConnection(from, iceServers);
                }
                await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                await flushPendingCandidates(from, pc);

                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                if (pc.localDescription) {
                    socket.emit('webrtc-answer', {
                        to: from,
                        sdp: pc.localDescription.toJSON(),
                    });
                }
            } catch (error) {
                console.error('Failed to handle WebRTC offer', { from, error });
            }
        };

        const handleWebRTCAnswer = async ({
            from,
            sdp,
        }: {
            from: string;
            sdp: RTCSessionDescriptionInit;
        }) => {
            try {
                const pc = peersRef.current.get(from);
                if (!pc) return;

                await pc.setRemoteDescription(new RTCSessionDescription(sdp));
                await flushPendingCandidates(from, pc);
            } catch (error) {
                console.error('Failed to handle WebRTC answer', { from, error });
            }
        };

        const handleIceCandidate = async ({
            from,
            candidate,
        }: {
            from: string;
            candidate: RTCIceCandidateInit;
        }) => {
            try {
                const pc = peersRef.current.get(from);
                if (pc?.remoteDescription) {
                    await pc.addIceCandidate(new RTCIceCandidate(candidate));
                    return;
                }

                const queue = pendingCandidatesRef.current.get(from) ?? [];
                queue.push(candidate);
                pendingCandidatesRef.current.set(from, queue);
            } catch (error) {
                console.error('Failed to handle ICE candidate', { from, error });
            }
        };

        const handleParticipantLeft = ({ socketId }: { socketId: string }) => {
            closePeerConnection(socketId);
            pendingCandidatesRef.current.delete(socketId);
            setSharingPeerId((prev) => (prev === socketId ? null : prev));

            setRemoteStreams((prev) => {
                if (!(socketId in prev)) return prev;
                const next = { ...prev };
                delete next[socketId];
                return next;
            });

            setParticipants((prev) => {
                const next = prev.filter((p) => p.socketId !== socketId);
                participantsRef.current = next;
                return next;
            });
        };

        const handleParticipantMediaChanged = ({
            socketId,
            micOn: nextMic,
            cameraOn: nextCam,
        }: {
            socketId: string;
            micOn: boolean;
            cameraOn: boolean;
        }) => {
            setParticipants((prev) => {
                const next = prev.map((p) =>
                    p.socketId === socketId ? { ...p, micOn: nextMic, cameraOn: nextCam } : p
                );
                participantsRef.current = next;
                return next;
            });
        };

        const handleJoinError = ({ reason }: { reason: string }) => {
            setJoinError(reason);
        };

        const handleWaitingForAdmission = () => {
            setWaitingRoomStatus('waiting');
        };

        const handleWaitingRoomUpdate = (waitingList: WaitingParticipantInfo[]) => {
            setWaitingParticipants(waitingList);
        };

        const handleAdmissionGranted = () => {
            setWaitingRoomStatus('admitted');
        };

        const handleAdmissionDenied = () => {
            setWaitingRoomStatus('denied');
            leave();
        };

        const handleForceMute = () => {
            if (!micOnRef.current) return;
            setMicEnabled(false);
        };

        const handleKicked = () => {
            setWasKicked(true);
            leave();
        };

        const handleMeetingEnded = () => {
            setMeetingEnded(true);
            leave();
        };

        const handleChatMessage = (payload: ChatMessagePayload) => {
            setMessages((prev) => {
                const next: ChatMessage[] = [
                    ...prev,
                    {
                        id: payload.id,
                        name: payload.name,
                        text: payload.text,
                        time: new Date(payload.time).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                        }),
                        own: payload.socketId === socket.id,
                    },
                ];
                return next.length > 200 ? next.slice(-200) : next;
            });
        };

        const handleChatError = ({ reason }: { reason: string }) => {
            toast.error(
                reason === 'CHAT_DISABLED'
                    ? 'Chat is disabled for this meeting'
                    : 'You are sending messages too quickly'
            );
        };

        const handleParticipantScreenShare = ({
            socketId,
            sharing,
        }: {
            socketId: string;
            sharing: boolean;
        }) => {
            setSharingPeerId((prev) => {
                if (sharing) return socketId;
                return prev === socketId ? null : prev;
            });
        };

        const handleForceStopShare = () => {
            toast('The host stopped your screen share');
            void stopScreenShare();
        };

        const handleSettingsUpdated = (settings: MeetingSettings) => {
            allowScreenShareRef.current = settings.allowScreenShare;
            setUpdatedSettings(settings);
        };

        const handleAdmitFailed = ({ reason }: { reason: string }) => {
            toast.error(
                reason === 'ROOM_FULL'
                    ? 'Cannot admit participant: room is full'
                    : 'Could not admit participant'
            );
        };

        const handleGuestIdentity = ({ guestId: assignedGuestId }: { guestId: string }) => {
            localStorage.setItem(
                `${STORAGE_KEYS.HUDDLE_GUEST_ID_PREFIX}${meetingCode}`,
                assignedGuestId
            );
        };

        const emitJoinMeeting = () => {
            socket.emit('join-meeting', {
                meetingCode,
                displayName,
                micOn: micOnRef.current,
                cameraOn: cameraOnRef.current,
                ...(guestId ? { guestId } : {}),
            });
        };

        const handleConnect = () => {
            if (cancelled || hasLeftRef.current) return;
            emitJoinMeeting();
        };

        const handleConnectError = async (err: Error) => {
            if (err.message === 'TOO_MANY_CONNECTIONS') {
                setJoinError('TOO_MANY_CONNECTIONS')
                toast.error('Too many connections from your network. Please try again shortly.');
                return;
            }
            if (err.message !== 'TOKEN_EXPIRED' || isRefreshingAuthRef.current) return;
            isRefreshingAuthRef.current = true;
            try {
                const result = await refreshSession();
                if (!cancelled && !hasLeftRef.current && result === 'ok') {
                    socket.connect();
                } else if (result === 'expired') {
                    window.dispatchEvent(new CustomEvent('auth:session-expired'));
                }
            } finally {
                isRefreshingAuthRef.current = false;
            }
        };

        const handleSocketError = ({ code }: { code: string; message?: string }) => {
            if (code === 'RATE_LIMITED') {
                toast.error("You're doing that too fast");
            }
        };

        const attachListeners = (sock: AppSocket) => {
            sock.on('connect', handleConnect);
            sock.on('connect_error', handleConnectError);
            sock.on('existing-participants', handleExistingParticipants);
            sock.on('participant-joined', handleParticipantJoined);
            sock.on('webrtc-offer', handleWebRTCOffer);
            sock.on('webrtc-answer', handleWebRTCAnswer);
            sock.on('webrtc-ice-candidate', handleIceCandidate);
            sock.on('participant-left', handleParticipantLeft);
            sock.on('participant-media-changed', handleParticipantMediaChanged);
            sock.on('join-error', handleJoinError);
            sock.on('waiting-for-admission', handleWaitingForAdmission);
            sock.on('waiting-room-update', handleWaitingRoomUpdate);
            sock.on('admission-granted', handleAdmissionGranted);
            sock.on('admission-denied', handleAdmissionDenied);
            sock.on('force-mute', handleForceMute);
            sock.on('kicked', handleKicked);
            sock.on('guest-identity', handleGuestIdentity);
            sock.on('meeting-ended', handleMeetingEnded);
            sock.on('chat-message', handleChatMessage);
            sock.on('chat-error', handleChatError);
            sock.on('participant-screen-share', handleParticipantScreenShare);
            sock.on('force-stop-share', handleForceStopShare);
            sock.on('settings-updated', handleSettingsUpdated);
            sock.on('admit-failed', handleAdmitFailed);
            sock.on('error', handleSocketError);
        };

        const detachListeners = (sock: AppSocket) => {
            sock.off('connect', handleConnect);
            sock.off('connect_error', handleConnectError);
            sock.off('existing-participants', handleExistingParticipants);
            sock.off('participant-joined', handleParticipantJoined);
            sock.off('webrtc-offer', handleWebRTCOffer);
            sock.off('webrtc-answer', handleWebRTCAnswer);
            sock.off('webrtc-ice-candidate', handleIceCandidate);
            sock.off('participant-left', handleParticipantLeft);
            sock.off('participant-media-changed', handleParticipantMediaChanged);
            sock.off('join-error', handleJoinError);
            sock.off('waiting-for-admission', handleWaitingForAdmission);
            sock.off('waiting-room-update', handleWaitingRoomUpdate);
            sock.off('admission-granted', handleAdmissionGranted);
            sock.off('admission-denied', handleAdmissionDenied);
            sock.off('force-mute', handleForceMute);
            sock.off('kicked', handleKicked);
            sock.off('guest-identity', handleGuestIdentity);
            sock.off('meeting-ended', handleMeetingEnded);
            sock.off('chat-message', handleChatMessage);
            sock.off('chat-error', handleChatError);
            sock.off('participant-screen-share', handleParticipantScreenShare);
            sock.off('force-stop-share', handleForceStopShare);
            sock.off('settings-updated', handleSettingsUpdated);
            sock.off('admit-failed', handleAdmitFailed);
            sock.off('error', handleSocketError);
        };

        const init = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: AUDIO_CONSTRAINTS,
                    video: cameraOnRef.current ? VIDEO_CONSTRAINTS : false,
                });

                if (cancelled) {
                    for (const track of stream.getTracks()) {
                        track.stop();
                    }
                    return;
                }

                for (const track of stream.getAudioTracks()) {
                    track.enabled = micOnRef.current;
                }
                for (const track of stream.getVideoTracks()) {
                    track.enabled = cameraOnRef.current;
                }

                localStreamRef.current = stream;
                setLocalStream(stream);
            } catch {
                // Allow joining as receive-only if media devices are unavailable or denied
                if (cancelled) return;
            }

            await ensureIceServers();
            attachListeners(socket);

            if (!socket.connected) {
                socket.connect();
            } else {
                emitJoinMeeting();
            }
        };

        void init();

        return () => {
            cancelled = true;
            detachListeners(socket);
            cleanupResources();
        };
    }, [enabled, meetingCode, displayName, guestId, cleanupResources, leave, setMicEnabled, stopScreenShare]);

    return {
        localStream,
        displayStream,
        remoteStreams,
        participants,
        waitingParticipants,
        waitingRoomStatus,
        wasKicked,
        meetingEnded,
        messages,
        updatedSettings,
        micOn,
        cameraOn,
        isScreenSharing,
        sharingPeerId,
        joinError,
        toggleMic,
        toggleCamera,
        toggleScreenShare,
        leave,
        sendMessage,
        admitParticipant,
        denyParticipant,
        muteParticipant,
        muteAllParticipants,
        kickParticipant,
    };
}
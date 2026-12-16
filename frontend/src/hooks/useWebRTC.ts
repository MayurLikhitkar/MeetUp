import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { refreshSession } from '../config/apiConfig';
import { TURN_CREDENTIAL, TURN_URL, TURN_USERNAME } from '../config/envConfig';
import { getSocket, type AppSocket, type RoomParticipantInfo } from '../lib/socket';

export interface UseWebRTCOptions {
    meetingCode: string;
    displayName: string;
    isHost: boolean;
    guestId?: string;
    initialMicOn?: boolean;
    initialCameraOn?: boolean;
    enabled?: boolean;
}

export interface RemoteParticipant extends RoomParticipantInfo {
    micOn: boolean;
    cameraOn: boolean;
}

export interface UseWebRTCReturn {
    localStream: MediaStream | null;
    displayStream: MediaStream | null;
    remoteStreams: Record<string, MediaStream>;
    participants: RemoteParticipant[];
    micOn: boolean;
    cameraOn: boolean;
    isScreenSharing: boolean;
    joinError: string | null;
    toggleMic: () => void;
    toggleCamera: () => void;
    toggleScreenShare: () => Promise<void>;
    leave: () => void;
}

function getIceServers(): RTCIceServer[] {
    const iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

    if (typeof TURN_URL === 'string' && TURN_URL.length > 0) {
        const turnServer: RTCIceServer = { urls: TURN_URL };
        if (typeof TURN_USERNAME === 'string' && TURN_USERNAME.length > 0) {
            turnServer.username = TURN_USERNAME;
        }
        if (typeof TURN_CREDENTIAL === 'string' && TURN_CREDENTIAL.length > 0) {
            turnServer.credential = TURN_CREDENTIAL;
        }
        iceServers.push(turnServer);
    }

    return iceServers;
}

async function replaceVideoTrackForPeers(
    peers: Map<string, RTCPeerConnection>,
    track: MediaStreamTrack | null
): Promise<void> {
    const updates: Promise<void>[] = [];
    for (const pc of peers.values()) {
        const videoSender = pc.getSenders().find((sender) => sender.track?.kind === 'video');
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
    initialMicOn = true,
    initialCameraOn = true,
    enabled = true,
}: UseWebRTCOptions): UseWebRTCReturn {
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    const [displayStream, setDisplayStream] = useState<MediaStream | null>(null);
    const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
    const [participants, setParticipants] = useState<RemoteParticipant[]>([]);
    const [micOn, setMicOn] = useState<boolean>(initialMicOn);
    const [cameraOn, setCameraOn] = useState<boolean>(initialCameraOn);
    const [isScreenSharing, setIsScreenSharing] = useState<boolean>(false);
    const [joinError, setJoinError] = useState<string | null>(null);

    const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
    const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
    const iceRestartAttemptedRef = useRef<Set<string>>(new Set());
    const participantsRef = useRef<RemoteParticipant[]>([]);
    const isRefreshingAuthRef = useRef<boolean>(false);
    const localStreamRef = useRef<MediaStream | null>(null);
    const screenStreamRef = useRef<MediaStream | null>(null);
    const micOnRef = useRef<boolean>(initialMicOn);
    const cameraOnRef = useRef<boolean>(initialCameraOn);
    const hasLeftRef = useRef<boolean>(false);

    const stopScreenShare = useCallback(async () => {
        const screenStream = screenStreamRef.current;
        if (screenStream) {
            for (const track of screenStream.getTracks()) {
                track.stop();
            }
            screenStreamRef.current = null;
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
        setIsScreenSharing(false);
    }, [cleanupResources]);

    const toggleMic = useCallback(() => {
        const nextMicOn = !micOnRef.current;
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

    const toggleCamera = useCallback(() => {
        const nextCameraOn = !cameraOnRef.current;
        cameraOnRef.current = nextCameraOn;
        setCameraOn(nextCameraOn);

        if (localStreamRef.current) {
            for (const track of localStreamRef.current.getVideoTracks()) {
                track.enabled = nextCameraOn;
            }
        }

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

        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const screenTrack = screenStream.getVideoTracks()[0];
        if (!screenTrack) {
            for (const track of screenStream.getTracks()) {
                track.stop();
            }
            return;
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
            pendingCandidatesRef.current.delete(peerId);
            iceRestartAttemptedRef.current.delete(peerId);
        };

        const createPeerConnection = (peerId: string): RTCPeerConnection => {
            closePeerConnection(peerId);
            const pc = new RTCPeerConnection({ iceServers: getIceServers() });
            peersRef.current.set(peerId, pc);

            const stream = localStreamRef.current;
            if (stream) {
                const activeScreenTrack = screenStreamRef.current?.getVideoTracks()[0];
                for (const track of stream.getTracks()) {
                    const outboundTrack =
                        track.kind === 'video' && activeScreenTrack ? activeScreenTrack : track;
                    pc.addTrack(outboundTrack, stream);
                }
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

                if (!iceRestartAttemptedRef.current.has(peerId)) {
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
            for (const candidate of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
            }
        };

        const handleExistingParticipants = async (existing: RoomParticipantInfo[]) => {
            // Reset any prior peer connections (e.g. after a socket reconnect)
            for (const existingPeerId of Array.from(peersRef.current.keys())) {
                closePeerConnection(existingPeerId);
            }
            setRemoteStreams({});

            const nextParticipants = existing.map((p) => ({
                ...p,
                micOn: true,
                cameraOn: true,
            }));
            participantsRef.current = nextParticipants;
            setParticipants(nextParticipants);

            for (const peer of existing) {
                const pc = createPeerConnection(peer.socketId);
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                if (pc.localDescription) {
                    socket.emit('webrtc-offer', {
                        to: peer.socketId,
                        sdp: pc.localDescription.toJSON(),
                    });
                }
            }
        };

        const handleParticipantJoined = (participant: RoomParticipantInfo) => {
            setParticipants((prev) => {
                if (prev.some((p) => p.socketId === participant.socketId)) {
                    return prev;
                }
                const next = [...prev, { ...participant, micOn: true, cameraOn: true }];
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
            const pc = peersRef.current.get(from) ?? createPeerConnection(from);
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
        };

        const handleWebRTCAnswer = async ({
            from,
            sdp,
        }: {
            from: string;
            sdp: RTCSessionDescriptionInit;
        }) => {
            const pc = peersRef.current.get(from);
            if (!pc) return;

            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            await flushPendingCandidates(from, pc);
        };

        const handleIceCandidate = async ({
            from,
            candidate,
        }: {
            from: string;
            candidate: RTCIceCandidateInit;
        }) => {
            const pc = peersRef.current.get(from);
            if (pc && pc.remoteDescription) {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
                return;
            }

            const queue = pendingCandidatesRef.current.get(from) ?? [];
            queue.push(candidate);
            pendingCandidatesRef.current.set(from, queue);
        };

        const handleParticipantLeft = ({ socketId }: { socketId: string }) => {
            closePeerConnection(socketId);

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

        const emitJoinMeeting = () => {
            socket.emit('join-meeting', {
                meetingCode,
                displayName,
                ...(guestId ? { guestId } : {}),
            });

            if (!micOnRef.current || !cameraOnRef.current) {
                socket.emit('media-state-changed', {
                    micOn: micOnRef.current,
                    cameraOn: cameraOnRef.current,
                });
            }
        };

        const handleConnect = () => {
            if (cancelled || hasLeftRef.current) return;
            emitJoinMeeting();
        };

        const handleConnectError = async (err: Error) => {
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
        };

        const init = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: true,
                    video: true,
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
    }, [enabled, meetingCode, displayName, guestId, cleanupResources]);

    return {
        localStream,
        displayStream,
        remoteStreams,
        participants,
        micOn,
        cameraOn,
        isScreenSharing,
        joinError,
        toggleMic,
        toggleCamera,
        toggleScreenShare,
        leave,
    };
}
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
    FiCheck,
    FiChevronDown,
    FiGrid,
    FiLink,
    FiMic,
    FiMicOff,
    FiMoreHorizontal,
    FiShield,
} from "react-icons/fi";
import Logo from "../components/common/Logo";
import Button from "../components/templates/Button";
import RoomControls from "../components/room/RoomControls";
import RoomSidePanel, { type MessageFields } from "../components/room/RoomSidePanel";
import LeaveMeetingModal from "../components/modals/LeaveMeetingModal";
import WaitingRoomModal from "../components/modals/WaitingRoomModal";
import { faces } from "../utils/content";
import { STORAGE_KEYS } from "../utils/constants";
import { ApiError } from "../config/apiConfig";
import {
    endMeetingRequest,
    fetchMeetingByCode,
    leaveMeetingRequest,
    updateMeetingSettingsRequest,
} from "../services/meetingService";
import useAuth from "../context/useAuth";
import { type RemoteParticipant, useWebRTC } from "../hooks/useWebRTC";
import { getHostId, type ChatMessage, type Meeting, type MeetingSettings } from "../types/meeting";
import toast from "react-hot-toast";

const VIDEO_NAME =
    "absolute bottom-1.5 left-1.5 z-10 flex items-center gap-1.5 rounded-md bg-ink/70 p-1.5 text-[10px] font-bold xs:bottom-3 xs:left-3 xs:px-2.5 xs:py-1.5 xs:text-xs [&>svg]:text-xs";

interface VideoTileProps {
    stream: MediaStream | null;
    name: string;
    micOn: boolean;
    cameraOn: boolean;
    muted?: boolean;
    isLocal?: boolean;
    mirror?: boolean;
}

const VideoTile = ({
    stream,
    name,
    micOn,
    cameraOn,
    muted = false,
    isLocal = false,
    mirror = false,
}: VideoTileProps) => {
    const videoRef = useRef<HTMLVideoElement | null>(null);

    useEffect(() => {
        const videoEl = videoRef.current;
        if (!videoEl) return;
        videoEl.srcObject = stream;
    }, [stream]);

    const showVideo = Boolean(stream && cameraOn);

    return (
        <div className="relative grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-xl bg-radial from-grey-dark via-ink to-ink">
            <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={muted}
                className={`h-full w-full object-cover ${mirror ? "-scale-x-100" : ""} ${showVideo ? "block" : "hidden"}`}
            >
                <track kind="captions" />
            </video>
            {!showVideo && (
                <div className="flex flex-col items-center gap-3">
                    <span className="grid size-12 place-items-center rounded-full bg-linear-to-br from-purple-light to-purple text-2xl font-extrabold xs:size-22 xs:text-3xl">
                        {name.charAt(0).toUpperCase()}
                    </span>
                    <small className="text-xs text-gray">
                        {cameraOn ? "Camera on" : "Camera off"}
                    </small>
                </div>
            )}
            <span className={VIDEO_NAME}>
                {isLocal ? `You (${name})` : name} {micOn ? <FiMic /> : <FiMicOff />}
            </span>
        </div>
    );
};

function readRoomPreferences(code: string): { micOn?: boolean; cameraOn?: boolean } {
    try {
        return JSON.parse(
            localStorage.getItem(`${STORAGE_KEYS.HUDDLE_PREFERENCES_PREFIX}${code}`) || "{}"
        );
    } catch {
        return {};
    }
}

function getLiveGridClass(tileCount: number): string {
    if (tileCount === 1) return "grid-cols-1 grid-rows-1";
    if (tileCount === 2) return "grid-cols-2 grid-rows-1";
    if (tileCount <= 4) return "grid-cols-2 grid-rows-2";
    return "grid-cols-3 auto-rows-fr";
}

function getParticipantStatusText(isDemo: boolean, activeCount: number): string {
    if (isDemo) return "4 people in this space";
    return activeCount === 1 ? "Just you for now" : `${activeCount} people in this space`;
}

const JOIN_ERROR_MESSAGES: Record<string, string> = {
    KICKED: "You were removed from this meeting by the host",
    ROOM_FULL: "This meeting room is full",
    WAITING_ROOM_FULL: "The waiting room is currently full",
    DENIED: "Your request to join was denied. Please wait before trying again.",
    GUEST_NOT_ALLOWED: "Guest participants are not allowed in this meeting",
    MEETING_ENDED: "This meeting has ended",
    MEETING_NOT_STARTED: "This meeting hasn't started yet",
    TOO_MANY_CONNECTIONS: "Too many connections from your network. Please try again shortly.",
    DATABASE_UNAVAILABLE: 'Meeting service is temporarily unavailable. Please try again.',
};

const WaitingRoomView = ({
    title,
    onLeave,
}: {
    title: string;
    onLeave: () => void;
}) => (
    <div className="flex min-h-screen items-center justify-center bg-cream-light px-4 text-ink">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
            <span className="size-8 animate-spin rounded-full border-3 border-lilac border-t-purple" />
            <h1 className="font-display text-lg font-extrabold text-ink">
                Waiting for the host to let you in...
            </h1>
            <p className="text-xs leading-relaxed text-grey">
                You will join automatically as soon as the host admits you to {title}.
            </p>
            <Button
                type="button"
                variant="white"
                size="sm"
                onClick={onLeave}
                className="mt-2 border border-cream-dark"
            >
                Leave waiting room
            </Button>
        </div>
    </div>
);

interface RoomVideoGridProps {
    isDemo: boolean;
    name: string;
    micOn: boolean;
    cameraOn: boolean;
    sharing: boolean;
    sharingPeerId: string | null;
    localStream: MediaStream | null;
    displayStream: MediaStream | null;
    remoteStreams: Record<string, MediaStream>;
    participants: RemoteParticipant[];
}

const RoomVideoGrid = ({
    isDemo,
    name,
    micOn,
    cameraOn,
    sharing,
    sharingPeerId,
    localStream,
    displayStream,
    remoteStreams,
    participants,
}: RoomVideoGridProps) => {
    const gridClass = isDemo
        ? "grid-cols-2 grid-rows-2"
        : getLiveGridClass(participants.length + 1);

    return (
        <div className={`grid min-h-0 flex-1 gap-1.5 md:gap-2.5 ${gridClass}`}>
            {isDemo ? (
                <>
                    <div className="relative min-h-0 min-w-0 overflow-hidden rounded-xl bg-grey-dark after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:top-1/2 after:bg-linear-to-b after:from-transparent after:to-ink/40 after:content-['']">
                        <img
                            src={faces.ava}
                            alt="Ava Chen"
                            className="h-full w-full object-cover object-top"
                        />
                        <span className={VIDEO_NAME}>
                            Ava Chen <FiMic />
                        </span>
                        <span className="pointer-events-none absolute inset-0 rounded-xl border-2 border-purple-light" />
                    </div>

                    <div className="relative min-h-0 min-w-0 overflow-hidden rounded-xl bg-grey-dark after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:top-1/2 after:bg-linear-to-b after:from-transparent after:to-ink/40 after:content-['']">
                        <img
                            src={faces.james}
                            alt="James Wilson"
                            className="h-full w-full object-cover object-top"
                        />
                        <span className={VIDEO_NAME}>
                            James Wilson <FiMic />
                        </span>
                    </div>

                    <div className="relative min-h-0 min-w-0 overflow-hidden rounded-xl bg-grey-dark after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:top-1/2 after:bg-linear-to-b after:from-transparent after:to-ink/40 after:content-['']">
                        <img
                            src={faces.maya}
                            alt="Maya Patel"
                            className="h-full w-full object-cover object-top"
                        />
                        <span className={VIDEO_NAME}>
                            Maya Patel <FiMicOff />
                        </span>
                    </div>

                    <div className="relative grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-xl bg-radial from-grey-dark via-ink to-ink">
                        <div className="flex flex-col items-center gap-3">
                            <span className="grid size-12 place-items-center rounded-full bg-linear-to-br from-purple-light to-purple text-2xl font-extrabold xs:size-22 xs:text-3xl">
                                {name.charAt(0).toUpperCase()}
                            </span>
                            <small className="text-xs text-gray">
                                {cameraOn ? "Camera on" : "Camera off"}
                            </small>
                        </div>
                        <span className={VIDEO_NAME}>
                            You ({name}) {micOn ? <FiMic /> : <FiMicOff />}
                        </span>
                    </div>
                </>
            ) : (
                <>
                    {participants.map((p) => (
                        <VideoTile
                            key={p.socketId}
                            stream={remoteStreams[p.socketId] ?? null}
                            name={p.displayName || "Participant"}
                            micOn={p.micOn}
                            cameraOn={p.cameraOn || sharingPeerId === p.socketId}
                        />
                    ))}

                    <VideoTile
                        stream={sharing ? displayStream : localStream}
                        name={name}
                        micOn={micOn}
                        cameraOn={cameraOn || sharing}
                        muted
                        isLocal
                        mirror={!sharing}
                    />
                </>
            )}
        </div>
    );
};

async function loadRoomMeeting(
    code: string,
    isGuest: boolean,
    isIgnored: () => boolean,
    onLoaded: (meeting: Meeting) => void,
    onRequireLogin: () => void,
    onFailed: () => void
) {
    try {
        const res = await fetchMeetingByCode(code);
        if (isIgnored()) return;
        if (!res.success || !res.data) {
            toast.error(res.message || "Could not load meeting");
            onFailed();
            return;
        }
        if (isGuest && !res.data.guestParticipantsAllowed) {
            toast.error("Guest participants are not allowed in this meeting");
            onRequireLogin();
            return;
        }
        onLoaded(res.data);
    } catch (error) {
        if (isIgnored()) return;
        if (error instanceof ApiError && error.status === 403 && isGuest) {
            toast.error(error.message || "Sign in required to join this meeting");
            onRequireLogin();
            return;
        }
        toast.error(error instanceof Error ? error.message : "Could not load meeting");
        onFailed();
    }
}

function useRoomMeeting(
    code: string,
    user: ReturnType<typeof useAuth>["user"],
    location: ReturnType<typeof useLocation>,
    navigate: ReturnType<typeof useNavigate>
) {
    const [meeting, setMeeting] = useState<Meeting | null>(null);

    useEffect(() => {
        if (code === "DEMO-ROOM") return;

        let ignore = false;
        void loadRoomMeeting(
            code,
            !user,
            () => ignore,
            setMeeting,
            () => void navigate("/login", { state: { from: location }, replace: true }),
            () => void navigate(user ? "/dashboard" : "/", { replace: true })
        );

        return () => {
            ignore = true;
        };
    }, [code, location, navigate, user]);

    return { meeting, setMeeting };
}

function useRoomExitEffects({
    joinError,
    wasKicked,
    waitingRoomStatus,
    meetingEnded,
    endedByHostSelfRef,
    user,
    navigate,
}: {
    joinError: string | null;
    wasKicked: boolean;
    waitingRoomStatus: string;
    meetingEnded: boolean;
    endedByHostSelfRef: React.RefObject<boolean>;
    user: ReturnType<typeof useAuth>["user"];
    navigate: ReturnType<typeof useNavigate>;
}) {
    const leaveTarget = user ? "/dashboard" : "/";

    useEffect(() => {
        if (!joinError) return;
        toast.error(JOIN_ERROR_MESSAGES[joinError] || "Could not join live meeting room");
        void navigate(leaveTarget, { replace: true });
    }, [joinError, leaveTarget, navigate]);

    useEffect(() => {
        if (!wasKicked) return;
        toast.error("You were removed from this meeting by the host");
        void navigate(leaveTarget, { replace: true });
    }, [wasKicked, leaveTarget, navigate]);

    useEffect(() => {
        if (waitingRoomStatus !== "denied") return;
        toast.error("The host denied your request to join this meeting");
        void navigate(leaveTarget, { replace: true });
    }, [waitingRoomStatus, leaveTarget, navigate]);

    useEffect(() => {
        if (!meetingEnded || endedByHostSelfRef.current) return;
        toast.error("The host ended this meeting");
        void navigate(leaveTarget, { replace: true });
    }, [meetingEnded, endedByHostSelfRef, leaveTarget, navigate]);
}

async function executeLeaveMeeting(
    code: string,
    isDemo: boolean,
    endForAll: boolean,
    guestId: string | undefined,
    endedByHostSelfRef: React.RefObject<boolean>,
    onLeaveWebRTC: () => void
): Promise<boolean> {
    if (isDemo) return true;

    if (endForAll) {
        endedByHostSelfRef.current = true;
        const res = await endMeetingRequest(code);
        if (res.success) {
            onLeaveWebRTC();
            toast.success(res.message || "Meeting ended");
            return true;
        }
        endedByHostSelfRef.current = false;
        toast.error(res.message || "Could not end meeting");
        return false;
    }

    const res = await leaveMeetingRequest(code, guestId);
    if (res.success) {
        onLeaveWebRTC();
        return true;
    }
    toast.error(res.message || "Could not leave meeting");
    return false;
}

function useRoomActions({
    code,
    isDemo,
    isHost,
    guestId,
    leaveTarget,
    endedByHostSelfRef,
    setMeeting,
    onLeaveWebRTC,
    navigate,
}: {
    code: string;
    isDemo: boolean;
    isHost: boolean;
    guestId: string | undefined;
    leaveTarget: string;
    endedByHostSelfRef: React.RefObject<boolean>;
    setMeeting: React.Dispatch<React.SetStateAction<Meeting | null>>;
    onLeaveWebRTC: () => void;
    navigate: ReturnType<typeof useNavigate>;
}) {
    const [busy, setBusy] = useState(false);

    const handleToggleGuestAccess = async (allowed: boolean) => {
        if (isDemo || !isHost) return;
        try {
            const res = await updateMeetingSettingsRequest(code, {
                guestParticipantsAllowed: allowed,
            });
            if (res.success && res.data) {
                setMeeting(res.data);
                toast.success(
                    allowed ? "Guest participants allowed" : "Guest participants disabled"
                );
            } else {
                toast.error(res.message || "Could not update guest access");
            }
        } catch (error) {
            toast.error(
                error instanceof Error ? error.message : "Could not update guest access"
            );
        }
    };

    const handleUpdateSettings = async (settingsPatch: Partial<MeetingSettings>) => {
        if (isDemo || !isHost) return;
        try {
            const res = await updateMeetingSettingsRequest(code, {
                settings: settingsPatch,
            });
            if (res.success && res.data) {
                setMeeting(res.data);
            } else {
                toast.error(res.message || "Could not update meeting settings");
            }
        } catch (error) {
            toast.error(
                error instanceof Error ? error.message : "Could not update meeting settings"
            );
        }
    };

    const handleLeave = async (endForAll: boolean) => {
        setBusy(true);
        try {
            const shouldNavigate = await executeLeaveMeeting(
                code,
                isDemo,
                endForAll,
                guestId,
                endedByHostSelfRef,
                onLeaveWebRTC
            );
            if (shouldNavigate) {
                await navigate(leaveTarget);
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not leave meeting");
        } finally {
            setBusy(false);
        }
    };

    return { busy, handleToggleGuestAccess, handleUpdateSettings, handleLeave };
}

const MeetingTimer = () => {
    const [elapsed, setElapsed] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => setElapsed((n) => n + 1), 1000);
        return () => clearInterval(interval);
    }, []);

    const mins = String(Math.floor(elapsed / 60)).padStart(2, "0");
    const secs = String(elapsed % 60).padStart(2, "0");
    return <>{mins}:{secs}</>;
};

const Room = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { code: paramCode } = useParams();
    const { user } = useAuth();
    const code = (paramCode || "DEMO-ROOM").toUpperCase();

    const { meeting, setMeeting } = useRoomMeeting(code, user, location, navigate);
    const isDemo = code === "DEMO-ROOM";
    const isHost = meeting !== null && getHostId(meeting.hostId) === user?._id;
    const [name] = useState<string>(
        () => localStorage.getItem(STORAGE_KEYS.HUDDLE_NAME) || "You"
    );
    const [initialPrefs] = useState(() => readRoomPreferences(code));
    const initialMicOn = typeof initialPrefs.micOn === "boolean" ? initialPrefs.micOn : true;
    const initialCameraOn =
        typeof initialPrefs.cameraOn === "boolean" ? initialPrefs.cameraOn : false;
    const [guestId] = useState<string | undefined>(() => !user
        ? localStorage.getItem(`${STORAGE_KEYS.HUDDLE_GUEST_ID_PREFIX}${code}`) || undefined
        : undefined);

    const [demoMicOn, setDemoMicOn] = useState<boolean>(initialMicOn);
    const [demoCameraOn, setDemoCameraOn] = useState<boolean>(initialCameraOn);
    const [demoSharing, setDemoSharing] = useState(false);

    const webrtc = useWebRTC({
        meetingCode: code,
        displayName: name,
        guestId,
        isHost,
        allowScreenShare: meeting?.settings?.allowScreenShare ?? false,
        initialMicOn,
        initialCameraOn,
        enabled: !isDemo && meeting !== null,
    });

    const micOn = isDemo ? demoMicOn : webrtc.micOn;
    const cameraOn = isDemo ? demoCameraOn : webrtc.cameraOn;
    const sharing = isDemo ? demoSharing : webrtc.isScreenSharing;
    const [panel, setPanel] = useState<"chat" | "people" | "info" | null>("people");
    const [copied, setCopied] = useState(false);
    const [demoMessages, setDemoMessages] = useState<ChatMessage[]>([]);
    const [seenMessageCount, setSeenMessageCount] = useState(0);
    const [showLeave, setShowLeave] = useState(false);
    const [showWaitingRoom, setShowWaitingRoom] = useState(false);
    const endedByHostSelfRef = useRef(false);
    const prevWaitingCountRef = useRef(0);
    const leaveTarget = user ? "/dashboard" : "/";

    useEffect(() => {
        const count = webrtc.waitingParticipants.length;
        if (isHost && !isDemo && count > prevWaitingCountRef.current) {
            const newest = webrtc.waitingParticipants[count - 1];
            toast(
                newest
                    ? `${newest.displayName} is waiting to join`
                    : `${count} participant(s) waiting to join`
            );
        }
        prevWaitingCountRef.current = count;
    }, [isHost, isDemo, webrtc.waitingParticipants]);

    const { busy, handleToggleGuestAccess, handleUpdateSettings, handleLeave } = useRoomActions({
        code,
        isDemo,
        isHost,
        guestId,
        leaveTarget,
        endedByHostSelfRef,
        setMeeting,
        onLeaveWebRTC: webrtc.leave,
        navigate,
    });

    useRoomExitEffects({
        joinError: webrtc.joinError,
        wasKicked: webrtc.wasKicked,
        waitingRoomStatus: webrtc.waitingRoomStatus,
        meetingEnded: webrtc.meetingEnded,
        endedByHostSelfRef,
        user,
        navigate,
    });

    const activeMeeting =
        meeting && webrtc.updatedSettings
            ? { ...meeting, settings: webrtc.updatedSettings }
            : meeting;
    const activeParticipantCount = isDemo ? 4 : webrtc.participants.length + 1;
    const title =
        activeMeeting?.title || (isDemo ? "Team catch-up" : "Your meeting space");

    const copyInviteLink = async () => {
        if (!navigator.clipboard) {
            toast.error("Clipboard not available — please copy the link manually.");
            return;
        }
        try {
            await navigator.clipboard.writeText(
                `${window.location.origin}/lobby/${code}`
            );
            setCopied(true);
            setTimeout(() => setCopied(false), 2300);
        } catch {
            toast.error("Could not copy link");
        }
    };

    const activeMessages = isDemo ? demoMessages : webrtc.messages;
    const unreadChatCount =
        panel === "chat" ? 0 : Math.max(0, activeMessages.length - seenMessageCount);

    const selectPanel = (nextPanel: "chat" | "people" | "info" | null) => {
        if (panel === "chat" || nextPanel === "chat") {
            setSeenMessageCount(activeMessages.length);
        }
        setPanel(nextPanel);
    };

    const handleSendMessage = ({ message }: MessageFields) => {
        if (!isDemo) {
            webrtc.sendMessage(message);
            return;
        }
        setDemoMessages((prev) => [
            ...prev,
            {
                id: String(Date.now()),
                name,
                text: message.trim(),
                time: new Date().toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                }),
                own: true,
            },
        ]);
    };

    if (!isDemo && webrtc.waitingRoomStatus === "waiting") {
        return (
            <WaitingRoomView
                title={title}
                onLeave={() => {
                    webrtc.leave();
                    void navigate(user ? "/dashboard" : "/", { replace: true });
                }}
            />
        );
    }

    return (
        <div className="flex h-screen min-h-96 flex-col overflow-hidden bg-ink text-white">
            <header className="flex h-16 shrink-0 items-center justify-between border-b border-grey-dark bg-ink px-3.5 md:h-18 md:px-7">
                <div className="flex items-center">
                    <span className="inline-flex">
                        <Logo />
                    </span>
                    <span className="mx-3 h-7 border-l border-grey-dark md:mx-5" />
                    <div>
                        <strong className="block max-w-28 overflow-hidden text-ellipsis whitespace-nowrap text-sm md:max-w-none">
                            {title}
                        </strong>
                        <span className="mt-1 block text-[10px] text-lilac md:text-xs">
                            <span className="mr-1.5 inline-block size-1.5 rounded-full bg-success-light ring-2 ring-success-light/20" />{" "}
                            {isDemo ? "Demo room" : "Live meeting"}{" "}
                            <span className="mx-1">·</span> <MeetingTimer />
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 md:gap-3">
                    <span className="mr-2 hidden text-[11px] font-bold tracking-wider text-gray lg:block">
                        {code}
                    </span>
                    <Button
                        type="button"
                        variant="purple"
                        size="sm"
                        onClick={copyInviteLink}
                    >
                        {copied ? (
                            <FiCheck className="text-sm" />
                        ) : (
                            <FiLink className="text-sm" />
                        )}
                        <span className="hidden md:inline">
                            {copied ? "Copied!" : "Copy invite link"}
                        </span>
                    </Button>
                    <Button
                        type="button"
                        variant="text"
                        size="sm"
                        onClick={() => selectPanel(panel === "info" ? null : "info")}
                        aria-label="Meeting information"
                        className="grid size-8 place-items-center bg-grey-dark/50 p-0 text-lg text-gray hover:text-white"
                    >
                        <FiMoreHorizontal />
                    </Button>
                </div>
            </header>

            <div className="relative flex min-h-0 flex-1">
                <main className="flex min-w-0 flex-1 flex-col px-2.5 pb-4 pt-3 md:px-6 md:pt-5">
                    <div className="mb-2 flex h-5 items-center justify-between text-xs text-gray md:mb-4">
                        <span className="flex items-center gap-1.5">
                            <FiGrid /> Gallery view <FiChevronDown />
                        </span>
                        <span className="hidden items-center gap-1.5 xs:flex [&>svg]:text-purple-light">
                            <FiShield /> Your meeting space
                        </span>
                    </div>

                    <RoomVideoGrid
                        isDemo={isDemo}
                        name={name}
                        micOn={micOn}
                        cameraOn={cameraOn}
                        sharing={sharing}
                        sharingPeerId={webrtc.sharingPeerId}
                        localStream={webrtc.localStream}
                        displayStream={webrtc.displayStream}
                        remoteStreams={webrtc.remoteStreams}
                        participants={webrtc.participants}
                    />

                    <div className="mt-2 flex h-7 items-center justify-between text-xs text-gray">
                        <span className="flex items-center gap-2">
                            <span className="inline-block size-1.5 rounded-full bg-success-light ring-2 ring-success-light/20" />{" "}
                            {isDemo ? "Preview meeting" : "Meeting in progress"}
                        </span>
                        <span>{getParticipantStatusText(isDemo, activeParticipantCount)}</span>
                    </div>
                </main>

                {panel && (
                    <RoomSidePanel
                        panel={panel}
                        name={name}
                        isHost={isHost}
                        isDemo={isDemo}
                        code={code}
                        title={title}
                        meeting={activeMeeting}
                        micOn={micOn}
                        messages={activeMessages}
                        copied={copied}
                        liveParticipants={webrtc.participants}
                        waitingCount={webrtc.waitingParticipants.length}
                        onClose={() => selectPanel(null)}
                        onCopy={copyInviteLink}
                        onSendMessage={handleSendMessage}
                        onToggleGuestAccess={handleToggleGuestAccess}
                        onUpdateSettings={handleUpdateSettings}
                        onMuteParticipant={webrtc.muteParticipant}
                        onMuteAllParticipants={webrtc.muteAllParticipants}
                        onKickParticipant={webrtc.kickParticipant}
                        onOpenWaitingRoom={() => setShowWaitingRoom(true)}
                    />
                )}
            </div>

            <RoomControls
                title={title}
                micOn={micOn}
                cameraOn={cameraOn}
                sharing={sharing}
                panel={panel}
                isDemo={isDemo}
                participantCount={activeParticipantCount}
                waitingCount={isHost ? webrtc.waitingParticipants.length : 0}
                unreadChatCount={unreadChatCount}
                onToggleMic={isDemo ? () => setDemoMicOn(!demoMicOn) : webrtc.toggleMic}
                onToggleCamera={isDemo ? () => setDemoCameraOn(!demoCameraOn) : webrtc.toggleCamera}
                onToggleSharing={
                    isDemo
                        ? () => setDemoSharing(!demoSharing)
                        : () => {
                            void webrtc.toggleScreenShare().catch(() => {
                                toast.error("Could not start screen sharing");
                            });
                        }
                }
                onOpenLeaveModal={() => setShowLeave(true)}
                onTogglePanel={(targetPanel) =>
                    selectPanel(panel === targetPanel ? null : targetPanel)
                }
            />

            <LeaveMeetingModal
                isOpen={showLeave}
                isHost={isHost}
                isSubmitting={busy}
                onClose={() => setShowLeave(false)}
                onLeave={handleLeave}
            />

            {isHost && !isDemo && (
                <WaitingRoomModal
                    isOpen={showWaitingRoom}
                    waitingParticipants={webrtc.waitingParticipants}
                    onClose={() => setShowWaitingRoom(false)}
                    onAdmit={webrtc.admitParticipant}
                    onDeny={webrtc.denyParticipant}
                />
            )}
        </div>
    );
};

export default Room;

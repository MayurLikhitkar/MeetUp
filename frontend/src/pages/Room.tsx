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
import { useWebRTC } from "../hooks/useWebRTC";
import { getHostId, type ChatMessage, type Meeting } from "../types/meeting";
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
            />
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

const Room = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { code: paramCode } = useParams();
    const { user } = useAuth();
    const code = (paramCode || "DEMO-ROOM").toUpperCase();

    const [meeting, setMeeting] = useState<Meeting | null>(null);
    const isDemo = code === "DEMO-ROOM";
    const isHost = meeting !== null && getHostId(meeting.hostId) === user?._id;
    const [name] = useState<string>(
        () => localStorage.getItem(STORAGE_KEYS.HUDDLE_NAME) || "You"
    );
    const [initialPrefs] = useState(() => readRoomPreferences(code));
    const initialMicOn = typeof initialPrefs.micOn === "boolean" ? initialPrefs.micOn : true;
    const initialCameraOn =
        typeof initialPrefs.cameraOn === "boolean" ? initialPrefs.cameraOn : false;
    const guestId = !user
        ? localStorage.getItem(`${STORAGE_KEYS.HUDDLE_GUEST_ID_PREFIX}${code}`) || undefined
        : undefined;

    const [demoMicOn, setDemoMicOn] = useState<boolean>(initialMicOn);
    const [demoCameraOn, setDemoCameraOn] = useState<boolean>(initialCameraOn);
    const [demoSharing, setDemoSharing] = useState(false);

    const webrtc = useWebRTC({
        meetingCode: code,
        displayName: name,
        isHost,
        guestId,
        initialMicOn,
        initialCameraOn,
        enabled: !isDemo && meeting !== null,
    });

    const micOn = isDemo ? demoMicOn : webrtc.micOn;
    const cameraOn = isDemo ? demoCameraOn : webrtc.cameraOn;
    const sharing = isDemo ? demoSharing : webrtc.isScreenSharing;
    const [panel, setPanel] = useState<"chat" | "people" | "info" | null>("chat");
    const [copied, setCopied] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [showLeave, setShowLeave] = useState(false);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (code === "DEMO-ROOM") return;

        let ignore = false;

        fetchMeetingByCode(code)
            .then((res) => {
                if (ignore) return;
                if (res.success && res.data) {
                    if (!user && !res.data.guestParticipantsAllowed) {
                        toast.error("Guest participants are not allowed in this meeting");
                        void navigate("/login", { state: { from: location }, replace: true });
                        return;
                    }
                    setMeeting(res.data);
                } else {
                    toast.error(res.message || "Could not load meeting");
                }
            })
            .catch((error) => {
                if (ignore) return;
                if (error instanceof ApiError && error.status === 403 && !user) {
                    toast.error(error.message || "Sign in required to join this meeting");
                    void navigate("/login", { state: { from: location }, replace: true });
                    return;
                }
                toast.error(error instanceof Error ? error.message : "Could not load meeting");
            });

        return () => {
            ignore = true;
        };
    }, [code, location, navigate, user]);

    useEffect(() => {
        if (!webrtc.joinError) return;
        const message =
            webrtc.joinError === "GUEST_NOT_ALLOWED"
                ? "Guest participants are not allowed in this meeting"
                : webrtc.joinError === "MEETING_ENDED"
                    ? "This meeting has ended"
                    : "Could not join live meeting room";
        toast.error(message);
    }, [webrtc.joinError]);

    useEffect(() => {
        const interval = setInterval(() => setElapsed((n) => n + 1), 1000);
        return () => clearInterval(interval);
    }, []);

    const time = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(
        elapsed % 60
    ).padStart(2, "0")}`;
    const remoteEntries = Object.entries(webrtc.remoteStreams);
    const liveTileCount = remoteEntries.length + 1;
    const liveGridClass =
        liveTileCount === 1
            ? "grid-cols-1 grid-rows-1"
            : liveTileCount === 2
                ? "grid-cols-2 grid-rows-1"
                : liveTileCount <= 4
                    ? "grid-cols-2 grid-rows-2"
                    : "grid-cols-3 auto-rows-fr";
    const activeParticipantCount = isDemo ? 4 : webrtc.participants.length + 1;
    const title =
        meeting?.title || (isDemo ? "Team catch-up" : "Your meeting space");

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

    const handleSendMessage = ({ message }: MessageFields) => {
        setMessages((prev) => [
            ...prev,
            {
                id: Date.now(),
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

    const handleLeave = async (endForAll: boolean) => {
        const leaveTarget = user ? "/dashboard" : "/";
        setBusy(true);
        try {
            if (isDemo) {
                await navigate(leaveTarget);
                return;
            }

            if (endForAll) {
                const res = await endMeetingRequest(code);
                if (res.success) {
                    webrtc.leave();
                    toast.success(res.message || "Meeting ended");
                    await navigate(leaveTarget);
                } else {
                    toast.error(res.message || "Could not end meeting");
                }
                return;
            }

            const res = await leaveMeetingRequest(code, guestId);
            if (res.success) {
                webrtc.leave();
                await navigate(leaveTarget);
            } else {
                toast.error(res.message || "Could not leave meeting");
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not leave meeting");
        } finally {
            setBusy(false);
        }
    };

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
                            <span className="mx-1">·</span> {time}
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
                        onClick={() => setPanel(panel === "info" ? null : "info")}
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

                    <div
                        className={`grid min-h-0 flex-1 gap-1.5 md:gap-2.5 ${isDemo ? "grid-cols-2 grid-rows-2" : liveGridClass
                            }`}
                    >
                        {isDemo && (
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
                        )}

                        {!isDemo && (
                            <>
                                {remoteEntries.map(([socketId, stream]) => {
                                    const remoteInfo = webrtc.participants.find(
                                        (p) => p.socketId === socketId
                                    );
                                    return (
                                        <VideoTile
                                            key={socketId}
                                            stream={stream}
                                            name={remoteInfo?.displayName || "Participant"}
                                            micOn={remoteInfo?.micOn ?? true}
                                            cameraOn={remoteInfo?.cameraOn ?? true}
                                        />
                                    );
                                })}

                                <VideoTile
                                    stream={webrtc.localStream}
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

                    <div className="mt-2 flex h-7 items-center justify-between text-xs text-gray">
                        <span className="flex items-center gap-2">
                            <span className="inline-block size-1.5 rounded-full bg-success-light ring-2 ring-success-light/20" />{" "}
                            {isDemo ? "Preview meeting" : "Meeting in progress"}
                        </span>
                        <span>
                            {isDemo
                                ? "4 people in this space"
                                : activeParticipantCount === 1
                                    ? "Just you for now"
                                    : `${activeParticipantCount} people in this space`}
                        </span>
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
                        meeting={meeting}
                        micOn={micOn}
                        messages={messages}
                        copied={copied}
                        onClose={() => setPanel(null)}
                        onCopy={copyInviteLink}
                        onSendMessage={handleSendMessage}
                        onToggleGuestAccess={handleToggleGuestAccess}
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
                    setPanel(panel === targetPanel ? null : targetPanel)
                }
            />

            <LeaveMeetingModal
                isOpen={showLeave}
                isHost={isHost}
                isSubmitting={busy}
                onClose={() => setShowLeave(false)}
                onLeave={handleLeave}
            />
        </div>
    );
};

export default Room;

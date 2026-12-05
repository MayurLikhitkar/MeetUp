import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
    FiCheck,
    FiChevronDown,
    FiCopy,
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
import { endMeetingRequest, fetchMeetingByCode, leaveMeetingRequest } from "../services/meetingService";
import type { ChatMessage, Meeting } from "../types/meeting";
import toast from "react-hot-toast";

const VIDEO_NAME =
    "absolute bottom-1.5 left-1.5 z-10 flex items-center gap-1.5 rounded-md bg-ink/70 p-1.5 text-[10px] font-bold xs:bottom-3 xs:left-3 xs:px-2.5 xs:py-1.5 xs:text-xs [&>svg]:text-xs";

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
    const { code: paramCode } = useParams();
    const [searchParams] = useSearchParams();
    const code = (paramCode || searchParams.get("code") || "DEMO-ROOM").toUpperCase();
    const isHost = searchParams.get("host") === "1";

    const [meeting, setMeeting] = useState<Meeting | null>(null);
    const [name] = useState<string>(
        () => localStorage.getItem(STORAGE_KEYS.HUDDLE_NAME) || "You"
    );
    const [micOn, setMicOn] = useState<boolean>(() => {
        const prefs = readRoomPreferences(code);
        return typeof prefs.micOn === "boolean" ? prefs.micOn : true;
    });
    const [cameraOn, setCameraOn] = useState<boolean>(() => {
        const prefs = readRoomPreferences(code);
        return typeof prefs.cameraOn === "boolean" ? prefs.cameraOn : false;
    });
    const [sharing, setSharing] = useState(false);
    const [panel, setPanel] = useState<"chat" | "people" | "info" | null>("chat");
    const [copied, setCopied] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [showLeave, setShowLeave] = useState(false);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (code === "DEMO-ROOM") return;
        fetchMeetingByCode(code)
            .then((res) => {
                if (res.success && res.data) setMeeting(res.data);
                else toast.error(res.message || "Could not load meeting");
            })
            .catch((error) => {
                toast.error(error instanceof Error ? error.message : "Could not load meeting");
            });
    }, [code]);

    useEffect(() => {
        const interval = setInterval(() => setElapsed((n) => n + 1), 1000);
        return () => clearInterval(interval);
    }, []);

    const time = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(
        elapsed % 60
    ).padStart(2, "0")}`;
    const isDemo = code === "DEMO-ROOM";
    const title =
        meeting?.title || (isDemo ? "Team catch-up" : "Your meeting space");

    const copyInviteLink = async () => {
        try {
            await navigator.clipboard.writeText(
                `${window.location.origin}/lobby?code=${code}`
            );
            setCopied(true);
            setTimeout(() => setCopied(false), 2300);
        } catch {
            /* empty */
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

    const handleLeave = async (endForAll: boolean) => {
        setBusy(true);
        try {
            if (isDemo) {
                await navigate("/dashboard");
                return;
            }

            if (endForAll) {
                const res = await endMeetingRequest(code);
                if (res.success) {
                    toast.success(res.message || "Meeting ended");
                    await navigate("/dashboard");
                } else {
                    toast.error(res.message || "Could not end meeting");
                }
                return;
            }

            const res = await leaveMeetingRequest(code);
            if (res.success) {
                await navigate("/dashboard");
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
                        <strong className="block max-w-28 overflow-hidden text-ellipsis whitespace-nowrap text-xs md:max-w-none">
                            {title}
                        </strong>
                        <span className="mt-1 block text-[10px] text-gray md:text-xs">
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
                        variant="transparent"
                        size="sm"
                        onClick={copyInviteLink}
                        className="h-8 w-9 border-purple-light bg-purple-dark/40 px-0 text-xs font-bold text-lilac hover:bg-purple-dark/60 md:w-auto md:justify-start md:px-3"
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
                        className={`grid min-h-0 flex-1 grid-cols-2 gap-1.5 md:gap-2.5 ${isDemo ? "grid-rows-2" : "grid-rows-1"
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
                            </>
                        )}

                        {!isDemo && (
                            <div className="relative flex min-h-0 min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl bg-grey-dark/50 p-5 text-center">
                                <span className="mb-4 text-6xl leading-none text-purple-light">
                                    ✳
                                </span>
                                <strong className="font-display text-lg">
                                    It starts with you.
                                </strong>
                                <p className="max-w-52 text-xs leading-relaxed text-gray">
                                    Share your meeting link to bring everyone together.
                                </p>
                                <button
                                    type="button"
                                    onClick={copyInviteLink}
                                    className="mt-2 flex items-center gap-1.5 rounded-lg border border-purple-light bg-purple-dark/40 px-3 py-2 text-xs font-bold text-lilac"
                                >
                                    <FiCopy /> {copied ? "Link copied" : "Copy invite link"}
                                </button>
                            </div>
                        )}

                        <div className="relative grid min-h-0 min-w-0 place-items-center overflow-hidden rounded-xl bg-radial from-grey-dark via-ink to-ink">
                            <span className="absolute right-5 top-2.5 text-3xl text-grey-dark">
                                ✳
                            </span>
                            <div className="flex flex-col items-center gap-3">
                                <span className="grid size-14 place-items-center rounded-full bg-linear-to-br from-purple-light to-purple text-2xl font-extrabold xs:size-22 xs:text-3xl">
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
                    </div>

                    <div className="mt-2 flex h-7 items-center justify-between text-xs text-gray">
                        <span className="flex items-center gap-2">
                            <span className="inline-block size-1.5 rounded-full bg-success-light ring-2 ring-success-light/20" />{" "}
                            {isDemo ? "Preview meeting" : "Meeting in progress"}
                        </span>
                        <span>{isDemo ? "4 people in this space" : "Just you for now"}</span>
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
                onToggleMic={() => setMicOn(!micOn)}
                onToggleCamera={() => setCameraOn(!cameraOn)}
                onToggleSharing={() => setSharing(!sharing)}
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

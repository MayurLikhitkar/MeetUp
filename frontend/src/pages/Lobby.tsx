import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
    FiArrowLeft,
    FiArrowRight,
    FiCheck,
    FiCopy,
    FiHeadphones,
    FiLock,
    FiMic,
    FiMicOff,
    FiShield,
    FiVideo,
    FiVideoOff,
} from "react-icons/fi";
import Logo from "../components/common/Logo";
import { type Meeting } from "../types/meeting";
import Button from "../components/templates/Button";
import Input from "../components/templates/Input";
import { FORM_ERROR, KICKER, PAGE } from "../utils/ui";
import { STORAGE_KEYS } from "../utils/constants";
import { ApiError } from "../config/apiConfig";
import { fetchMeetingByCode, joinMeetingRequest } from "../services/meetingService";
import useAuth from "../context/useAuth";
import toast from "react-hot-toast";

const nameSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Enter at least 2 characters")
        .max(100, "Name is too long"),
});
type NameFields = z.infer<typeof nameSchema>;

const TOGGLE =
    "grid size-12 place-items-center rounded-full border bg-white text-lg text-ink transition-colors";

const Lobby = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { code: paramCode } = useParams();
    const { user } = useAuth();
    const code = (paramCode || "DEMO-ROOM").toUpperCase();

    const [meeting, setMeeting] = useState<Meeting | null>(null);
    const [guestRestricted, setGuestRestricted] = useState(false);
    const [loading, setLoading] = useState(true);
    const [joining, setJoining] = useState(false);
    const [micOn, setMicOn] = useState(true);
    const [cameraOn, setCameraOn] = useState(false);
    const [copied, setCopied] = useState(false);

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        formState: { errors },
    } = useForm<NameFields>({
        resolver: zodResolver(nameSchema),
        defaultValues: { name: "" },
    });

    const watchedName = watch("name");
    const avatarInitial = (watchedName.trim() || "Y").charAt(0).toUpperCase();

    useEffect(() => {
        setValue("name", localStorage.getItem(STORAGE_KEYS.HUDDLE_NAME) || user?.name || "");
        if (code === "DEMO-ROOM") {
            setLoading(false);
            return;
        }

        let ignore = false;

        fetchMeetingByCode(code)
            .then((res) => {
                if (!ignore && res?.success && res.data) {
                    setMeeting(res.data);
                    setGuestRestricted(!user && !res.data.guestParticipantsAllowed);
                }
            })
            .catch((error) => {
                if (ignore) return;
                if (error instanceof ApiError && error.status === 403) {
                    setGuestRestricted(true);
                    return;
                }
                toast.error("Could not load meeting details");
            })
            .finally(() => {
                if (!ignore) setLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [code, setValue, user]);

    const title =
        meeting?.title ||
        (code === "DEMO-ROOM" ? "Team catch-up" : "Your meeting space");

    const enter = async ({ name }: NameFields) => {
        localStorage.setItem(STORAGE_KEYS.HUDDLE_NAME, name.trim());
        localStorage.setItem(
            `${STORAGE_KEYS.HUDDLE_PREFERENCES_PREFIX}${code}`,
            JSON.stringify({ micOn, cameraOn })
        );

        if (code === "DEMO-ROOM") {
            await navigate(`/room/${encodeURIComponent(code)}`);
            return;
        }

        setJoining(true);
        try {
            const guestStorageKey = `${STORAGE_KEYS.HUDDLE_GUEST_ID_PREFIX}${code}`;
            const existingGuestId = !user ? localStorage.getItem(guestStorageKey) || undefined : undefined;
            const res = await joinMeetingRequest(
                code,
                !user ? { guestName: name.trim(), guestId: existingGuestId } : undefined
            );
            if (res.success) {
                if (!user && res.meta?.guestId) {
                    localStorage.setItem(guestStorageKey, res.meta.guestId);
                }
                await navigate(`/room/${encodeURIComponent(code)}`);
            } else {
                toast.error(res.message || "Could not join meeting");
            }
        } catch (error) {
            if (error instanceof ApiError && error.status === 403 && !user) {
                setGuestRestricted(true);
            }
            toast.error(error instanceof Error ? error.message : "Could not join meeting");
        } finally {
            setJoining(false);
        }
    };

    const copy = async () => {
        if (!navigator.clipboard) {
            toast.error("Clipboard not available — please copy the link manually.");
            return;
        }
        try {
            await navigator.clipboard.writeText(
                `${window.location.origin}/lobby/${code}`
            );
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Could not copy link");
        }
    };

    return (
        <div className="min-h-screen bg-cream text-ink">
            <header
                className={`flex h-18 items-center justify-between border-b border-cream-dark md:h-22 ${PAGE}`}
            >
                <Logo />
                <Link
                    to={user ? "/dashboard" : "/"}
                    className="flex items-center gap-2 text-xs font-bold text-grey transition-colors hover:text-purple"
                >
                    <FiArrowLeft /> {user ? "Back to dashboard" : "Back to home"}
                </Link>
            </header>

            <main className={`pt-9 md:pt-14 ${PAGE}`}>
                <div className="mb-10 text-center">
                    <span className={KICKER}>ALMOST THERE</span>
                    <h1 className="mb-2 mt-3 font-display text-4xl font-extrabold tracking-tight text-ink md:text-5xl">
                        Ready when <em className="not-italic text-purple">you are.</em>
                    </h1>
                    <p className="m-0 text-sm text-grey">
                        Settle in, check your setup, and join the conversation.
                    </p>
                </div>

                <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-7 lg:grid-cols-[1.13fr_0.87fr]">
                    <div className="min-w-0">
                        <div className="relative grid h-72 place-items-center overflow-hidden rounded-2xl bg-radial from-grey-dark via-ink to-ink text-white md:h-96">
                            <div className="z-10 flex flex-col items-center">
                                <span className="mb-5 grid size-24 place-items-center rounded-full bg-linear-to-br from-purple-light to-purple font-display text-4xl font-bold text-white shadow-xl">
                                    {avatarInitial}
                                </span>
                                <strong className="text-sm">
                                    {cameraOn ? "Camera preview" : "Your camera is off"}
                                </strong>
                                <small className="mt-1.5 text-xs text-gray">
                                    {cameraOn
                                        ? "Camera is on for when you join"
                                        : "Your space, your pace. Turn it on anytime."}
                                </small>
                            </div>
                            <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-md bg-ink/60 px-2.5 py-1.5 text-[11px]">
                                You <span>{micOn ? <FiMic /> : <FiMicOff />}</span>
                            </span>
                            <span className="absolute right-5 top-3 text-2xl text-grey-light">
                                ✳
                            </span>
                        </div>

                        <div className="mt-4 flex items-center justify-center gap-2.5">
                            <Button
                                type="button"
                                variant="white"
                                onClick={() => setMicOn(!micOn)}
                                disabled={joining}
                                aria-label={
                                    micOn ? "Turn microphone off" : "Turn microphone on"
                                }
                                className={`${TOGGLE} p-0 ${micOn
                                    ? "border-cream-dark"
                                    : "border-purple-light bg-lilac text-purple"
                                    }`}
                            >
                                {micOn ? <FiMic /> : <FiMicOff />}
                            </Button>
                            <Button
                                type="button"
                                variant="white"
                                onClick={() => setCameraOn(!cameraOn)}
                                aria-label={cameraOn ? "Turn camera off" : "Turn camera on"}
                                className={`${TOGGLE} p-0 ${cameraOn
                                    ? "border-cream-dark"
                                    : "border-purple-light bg-lilac text-purple"
                                    }`}
                            >
                                {cameraOn ? <FiVideo /> : <FiVideoOff />}
                            </Button>
                            <span className="ml-3 text-xs text-grey-light">
                                {micOn ? "Mic on" : "Mic off"} <span className="mx-1">·</span>{" "}
                                {cameraOn ? "Camera on" : "Camera off"}
                            </span>
                        </div>

                        <div className="mt-6 flex items-center justify-center gap-2 border-t border-cream-dark pt-5 text-xs text-grey-light md:mt-11 [&>svg]:text-base [&>svg]:text-purple-light">
                            <FiHeadphones />
                            <span>
                                For the best experience, use headphones in a quiet space.
                            </span>
                        </div>
                    </div>

                    <div className="mt-1 rounded-2xl border border-cream-dark bg-white p-7 shadow-sm lg:mt-0">
                        <div className="mb-6 flex items-center justify-between">
                            <span className="grid size-10 place-items-center rounded-xl bg-lilac text-lg text-purple">
                                <FiVideo />
                            </span>
                            <span className="flex items-center gap-1.5 text-[10px] text-grey-light">
                                <FiShield /> A space for your people
                            </span>
                        </div>

                        <span className={KICKER}>YOU&apos;RE JOINING</span>
                        <h2 className="mb-2 mt-2 font-display text-2xl font-extrabold tracking-tight text-ink">
                            {loading ? "Finding your meeting..." : title}
                        </h2>
                        <p className="m-0 mb-5 text-xs text-grey">
                            {meeting?.description ||
                                "Good conversations are about to happen."}
                        </p>

                        <div className="mb-5 flex items-center justify-between rounded-lg border border-cream-dark bg-cream-light px-3.5 py-3">
                            <span>
                                <small className="mb-1 block text-[10px] font-extrabold tracking-wider text-grey-light">
                                    MEETING CODE
                                </small>
                                <strong className="block text-sm tracking-wide text-ink">
                                    {code}
                                </strong>
                            </span>
                            <Button
                                type="button"
                                variant="white"
                                size="sm"
                                onClick={copy}
                                title="Copy invite link"
                                aria-label="Copy invite link"
                                className="grid size-8 place-items-center p-0 text-purple hover:border-purple-light"
                            >
                                {copied ? <FiCheck /> : <FiCopy />}
                            </Button>
                        </div>

                        {guestRestricted && !user ? (
                            <div className="rounded-xl border border-cream-dark bg-cream-light p-4 text-center">
                                <span className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-lilac text-purple">
                                    <FiLock />
                                </span>
                                <strong className="block text-sm text-ink">
                                    Sign-in required
                                </strong>
                                <p className="mb-4 mt-1.5 text-xs leading-relaxed text-grey">
                                    Guest participants are not allowed in this meeting. Log in to continue.
                                </p>
                                <Button
                                    type="button"
                                    variant="purple"
                                    onClick={() => navigate("/login", { state: { from: location } })}
                                    className="flex min-h-11 w-full"
                                >
                                    Log in to join <FiArrowRight />
                                </Button>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit(enter)}>
                                <label
                                    htmlFor="lobby-name"
                                    className="mb-2 block text-xs font-extrabold text-ink"
                                >
                                    What should we call you?
                                </label>
                                <Input
                                    id="lobby-name"
                                    placeholder="Enter your name"
                                    autoComplete="name"
                                    disabled={joining}
                                    {...register("name")}
                                />
                                <span className={FORM_ERROR}>{errors.name?.message}</span>
                                <Button
                                    type="submit"
                                    variant="purple"
                                    disabled={joining}
                                    className="mt-3 flex min-h-12 w-full"
                                >
                                    {joining ? "Joining..." : "Join meeting"} <FiArrowRight />
                                </Button>
                            </form>
                        )}

                        <div className="mt-5 border-t border-cream-dark pt-4 text-center text-[11px] text-grey-light">
                            <span className="mr-1.5 inline-block size-1.5 rounded-full bg-success-light" />{" "}
                            Take a breath. You’re right on time.
                        </div>
                    </div>
                </div>

                <div className="pb-6 pt-12 text-center text-[11px] text-grey-light">
                    A better way to be together{" "}
                    <span className="mx-2 text-purple-light">✳</span> Made with care by
                    Huddle
                </div>
            </main>
        </div>
    );
};

export default Lobby;

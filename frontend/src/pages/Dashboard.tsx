import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
    FiCalendar,
    FiMenu,
    FiMoreHorizontal,
    FiPlus,
    FiSearch,
    FiVideo,
    FiCalendar as FiCalendarIcon,
    FiLink as FiLinkIcon,
    FiArrowUpRight,
} from "react-icons/fi";
import DashboardSidebar from "../components/dashboard/DashboardSidebar";
import MeetingCard from "../components/dashboard/MeetingCard";
import ScheduleMeetingModal, { type ScheduleFormFields } from "../components/modals/ScheduleMeetingModal";
import JoinMeetingModal, { type JoinMeetingFields } from "../components/modals/JoinMeetingModal";
import Button from "../components/templates/Button";
import Input from "../components/templates/Input";
import { SMALL_KICKER } from "../utils/ui";
import { DEMO_MEETING, DEFAULT_GUEST_PARTICIPANTS_ALLOWED, DEFAULT_MEETING_SETUP, STORAGE_KEYS } from "../utils/constants";
import { createMeetingRequest, fetchMeetings, updateMeetingSettingsRequest } from "../services/meetingService";
import { getHostId, type Meeting, type MeetingSettings } from "../types/meeting";
import SettingsModal from "../components/modals/SettingsModal";
import useAuth from "../context/useAuth";
import { useNavigate } from "react-router-dom";
import type { EditMeetingSubmitPayload } from "../components/modals/EditMeetingModal";
import EditMeetingModal from "../components/modals/EditMeetingModal";

interface QuickCardProps {
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    onClick: () => void;
    disabled?: boolean;
    className?: string;
    iconClassName?: string;
    subtitleClassName?: string;
    arrowClassName?: string;
    children?: React.ReactNode;
}

const QuickCard = ({
    icon,
    title,
    subtitle,
    onClick,
    disabled,
    className = "",
    iconClassName = "",
    subtitleClassName = "",
    arrowClassName = "text-grey-light",
    children,
}: QuickCardProps) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`relative grid h-24 grid-cols-[40px_1fr] content-center gap-x-3 overflow-hidden rounded-xl border border-cream-dark bg-white px-4 py-3.5 text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 md:flex md:h-36 md:flex-col md:items-stretch md:gap-x-0 ${className}`}
    >
        <span className={`row-span-2 grid size-9 shrink-0 place-items-center self-start rounded-lg bg-white/20 text-base md:row-auto md:z-10 md:mb-4 ${iconClassName}`}>
            {icon}
        </span>
        <span className="self-center md:z-10">
            <strong className="block font-display text-xs tracking-tight md:text-xs lg:text-sm">
                {title}
            </strong>
            <small className={`mt-1.5 block text-[10px] text-grey-light ${subtitleClassName}`}>
                {subtitle}
            </small>
        </span>
        <span className={`absolute right-5 top-9 z-10 text-base md:top-6 ${arrowClassName}`}>
            <FiArrowUpRight />
        </span>
        {children}
    </button>
);

export type { Meeting };

function getEffectiveMeetingDate(meeting: Meeting): Date {
    return new Date(meeting.scheduledStartTime || meeting.createdAt);
}

function isPastMeeting(meeting: Meeting, nowMs: number = Date.now()): boolean {
    if (meeting.status === "ended" || meeting.status === "cancelled") {
        return true;
    }
    if (meeting.status === "scheduled" && meeting.scheduledStartTime) {
        return new Date(meeting.scheduledStartTime).getTime() < nowMs;
    }
    return false;
}

function buildMeetingSearchText(meeting: Meeting): string {
    const date = getEffectiveMeetingDate(meeting);
    const validDate = !Number.isNaN(date.getTime());

    const parts: string[] = [
        meeting.title,
        meeting.description ?? "",
        meeting.meetingCode,
        meeting.status,
        meeting.isInstant ? "instant meeting" : "scheduled",
    ];

    if (validDate) {
        const dayNum = String(date.getDate());
        const dayPad = dayNum.padStart(2, "0");
        const monthNum = String(date.getMonth() + 1);
        const monthPad = monthNum.padStart(2, "0");
        const year = String(date.getFullYear());
        const monthShort = date.toLocaleDateString("en-US", { month: "short" });
        const monthLong = date.toLocaleDateString("en-US", { month: "long" });
        const weekdayLong = date.toLocaleDateString("en-US", { weekday: "long" });
        const time12 = date.toLocaleTimeString("en-US", {
            hour: "numeric",
            minute: "2-digit",
        });
        const time24 = date.toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
        });

        parts.push(
            dayNum,
            dayPad,
            monthNum,
            monthPad,
            monthShort,
            monthLong,
            weekdayLong,
            year,
            time12,
            time24,
            `${dayPad} ${monthShort} ${year}`,
            `${monthShort} ${dayPad} ${year}`,
            `${monthLong} ${dayNum} ${year}`,
            `${year}-${monthPad}-${dayPad}`,
            `${dayPad}/${monthPad}/${year}`,
            `${monthPad}/${dayPad}/${year}`
        );
    }

    return parts.join(" ").toLowerCase();
}

const Dashboard = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const [meetings, setMeetings] = useState<Meeting[]>([]);
    const [meetingsLoadError, setMeetingsLoadError] = useState<string | null>(null);
    const [editMeeting, setEditMeeting] = useState<Meeting | null>(null);
    const [loading, setLoading] = useState(true);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [modal, setModal] = useState<"schedule" | "join" | "settings" | null>(null);
    const [tab, setTab] = useState<"all" | "upcoming" | "past">("all");
    const [search, setSearch] = useState("");
    const [busy, setBusy] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [displayNameOverride, setDisplayNameOverride] = useState<string | null>(null);
    const displayName =
        displayNameOverride ??
        user?.name ??
        (localStorage.getItem(STORAGE_KEYS.HUDDLE_NAME) || "You");
    const [preferences, setPreferences] = useState<MeetingSettings>(DEFAULT_MEETING_SETUP);
    const [guestParticipantsAllowed, setGuestParticipantsAllowed] = useState<boolean>(
        DEFAULT_GUEST_PARTICIPANTS_ALLOWED
    );

    useEffect(() => {
        let ignore = false;

        fetchMeetings()
            .then((res) => {
                if (!ignore && res.success && Array.isArray(res.data)) {
                    setMeetings(res.data);
                }
            })
            .catch((error) => {
                if (!ignore) {
                    const message =
                        error instanceof Error
                            ? error.message
                            : 'Failed to load meetings';

                    setMeetingsLoadError(message);
                    toast.error(message);
                }
            })
            .finally(() => {
                if (!ignore) setLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, []);

    useEffect(() => {
        const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
        return () => window.clearInterval(id);
    }, []);

    async function handleCreateMeeting(values?: ScheduleFormFields) {
        setBusy(true);
        try {
            const res = await createMeetingRequest({
                title: values?.title,
                description: values?.description,
                isInstant: !values,
                scheduledStartTime: values ? new Date(`${values.date}T${values.time}`).toISOString() : null,
                guestParticipantsAllowed: values
                    ? values.guestParticipantsAllowed
                    : guestParticipantsAllowed,
                settings: preferences,
            });

            if (res.success && res.data) {
                const createdMeeting = res.data;
                setMeetings((current) => [createdMeeting, ...current]);
                setModal(null);

                if (values) {
                    toast.success(res.message || "Meeting scheduled successfully");
                } else {
                    await navigate(`/lobby/${createdMeeting.meetingCode}`);
                }
            } else {
                toast.error(res.message || "Could not create meeting");
            }
        } catch (error) {
            toast.error(
                error instanceof Error ? error.message : "Could not create meeting"
            );
        } finally {
            setBusy(false);
        }
    }

    async function handleEditMeeting(
        meetingCode: string,
        payload: EditMeetingSubmitPayload
    ) {
        setBusy(true);
        try {
            const res = await updateMeetingSettingsRequest(meetingCode, payload);
            if (res.success && res.data) {
                const updated = res.data;
                setMeetings((current) =>
                    current.map((m) => (m._id === updated._id ? updated : m))
                );
                setEditMeeting(null);
                toast.success(res.message || "Meeting updated successfully");
            } else {
                toast.error(res.message || "Could not update meeting");
            }
        } catch (error) {
            toast.error(
                error instanceof Error ? error.message : "Could not update meeting"
            );
        } finally {
            setBusy(false);
        }
    }

    const copyLink = async (code: string) => {
        if (!navigator.clipboard) {
            toast.error("Clipboard not available — please copy the link manually.");
            return;
        }
        try {
            await navigator.clipboard.writeText(
                `${window.location.origin}/lobby/${code}`
            );
            toast.success("Meeting link copied to clipboard");
        } catch {
            toast.error("Unable to copy link");
        }
    };

    const handleJoinFromModal = async ({ code }: JoinMeetingFields) => {
        await navigate(`/lobby/${encodeURIComponent(code.trim().toUpperCase())}`);
    };

    const handleSavePreferences = (
        name: string,
        updatedPrefs: MeetingSettings,
        updatedGuestAllowed: boolean
    ) => {
        const cleanName = name.trim() || "You";
        localStorage.setItem(STORAGE_KEYS.HUDDLE_NAME, cleanName);
        setDisplayNameOverride(cleanName);
        setPreferences(updatedPrefs);
        setGuestParticipantsAllowed(updatedGuestAllowed);
        setModal(null);
        toast.success("Preferences saved");
    };

    const visibleMeetings = useMemo(() => {
        const sourceMeetings = meetingsLoadError
            ? []
            : meetings.length
                ? meetings
                : [DEMO_MEETING];
        const tokens = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

        const filtered = sourceMeetings.filter((m) => {
            const isPast = isPastMeeting(m, nowMs);
            const matchesTab =
                tab === "all" || (tab === "upcoming" ? !isPast : isPast);
            if (!matchesTab) return false;

            if (tokens.length === 0) return true;
            const haystack = buildMeetingSearchText(m);
            return tokens.every((token) => haystack.includes(token));
        });

        return [...filtered].sort((a, b) => {
            if (tab === "upcoming") {
                // Live meetings first, then soonest scheduled time ascending
                if (a.status === "ongoing" && b.status !== "ongoing") return -1;
                if (b.status === "ongoing" && a.status !== "ongoing") return 1;
                return (
                    getEffectiveMeetingDate(a).getTime() -
                    getEffectiveMeetingDate(b).getTime()
                );
            }

            if (tab === "past") {
                // Most recently ended / occurred first
                const aTime = new Date(
                    a.endedAt || a.scheduledStartTime || a.createdAt
                ).getTime();
                const bTime = new Date(
                    b.endedAt || b.scheduledStartTime || b.createdAt
                ).getTime();
                return bTime - aTime;
            }

            // "all": newest first by effective meeting date
            return (
                getEffectiveMeetingDate(b).getTime() -
                getEffectiveMeetingDate(a).getTime()
            );
        });
    }, [meetings, tab, search, meetingsLoadError, nowMs]);

    const upcomingCount = useMemo(
        () => meetings.filter((m) => !isPastMeeting(m, nowMs)).length,
        [meetings, nowMs]
    );

    const dateLabel = new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
    }).format(new Date());

    return (
        <div className="flex min-h-screen bg-cream-light text-ink">
            <DashboardSidebar
                isOpen={sidebarOpen}
                upcomingCount={upcomingCount}
                activeTab={tab}
                displayName={displayName}
                onClose={() => setSidebarOpen(false)}
                onSelectTab={(selectedTab) => {
                    setTab(selectedTab);
                    setSidebarOpen(false);
                }}
                onOpenJoin={() => {
                    setModal("join");
                    setSidebarOpen(false);
                }}
                onOpenSettings={() => {
                    setModal("settings");
                    setSidebarOpen(false);
                }}
                userEmail={user?.email}
                onLogout={
                    user
                        ? async () => {
                            await logout();
                            await navigate("/login");
                        }
                        : undefined
                }
            />

            <div className="min-w-0 flex-1">
                <header className="flex h-16 items-center justify-start border-b border-cream-dark bg-white px-5 md:h-18 md:justify-between md:px-7 xl:px-11">
                    <Button
                        type="button"
                        variant="text"
                        size="sm"
                        onClick={() => setSidebarOpen(true)}
                        aria-label="Open navigation"
                        className="mr-3 p-0 text-2xl text-ink md:hidden"
                    >
                        <FiMenu />
                    </Button>
                    <div className="text-xs text-grey-light">
                        Workspace <span className="mx-3 text-gray">/</span>{" "}
                        <strong className="text-ink">Overview</strong>
                    </div>
                    <div className="ml-auto flex items-center gap-5 md:ml-0">
                        <span className="flex items-center gap-2 text-xs font-semibold text-grey [&>svg]:text-sm">
                            <FiCalendar />{" "}
                            {new Intl.DateTimeFormat("en-US", {
                                month: "short",
                                day: "numeric",
                            }).format(new Date())}
                        </span>
                        <Button
                            type="button"
                            variant="lilac"
                            size="sm"
                            onClick={() => setModal("settings")}
                            aria-label="Open profile"
                            className="grid size-8 place-items-center rounded-full p-0 text-xs font-extrabold"
                        >
                            {displayName.charAt(0).toUpperCase()}
                        </Button>
                    </div>
                </header>

                <div className="mx-auto max-w-7xl px-5 pb-6 pt-8 md:px-7 md:pt-11 xl:px-12">
                    <div className="mb-8 flex items-center justify-between gap-5">
                        <div>
                            <span className={SMALL_KICKER}>{dateLabel.toUpperCase()}</span>
                            <h1 className="mb-2 mt-2.5 font-display text-2xl leading-tight tracking-tight text-ink md:text-3xl">
                                Good to see you, {displayName.split(" ")[0]}{" "}
                                <span className="align-middle text-2xl text-warn">✳</span>
                            </h1>
                            <p className="m-0 text-xs text-grey">
                                Here’s what’s happening in your space today.
                            </p>
                        </div>
                        <Button
                            variant="purple"
                            onClick={() => handleCreateMeeting()}
                            disabled={busy}
                            className="hidden min-h-11 md:inline-flex shadow-md"
                        >
                            <FiPlus /> {busy ? "Creating..." : "New meeting"}
                        </Button>
                    </div>

                    <div className="mb-12 grid grid-cols-1 gap-3 md:grid-cols-3 lg:gap-4">
                        <QuickCard
                            icon={<FiVideo />}
                            title={busy ? "Starting meeting..." : "Start an instant meeting"}
                            subtitle="Jump in and get talking right away"
                            onClick={() => handleCreateMeeting()}
                            disabled={busy}
                            className="border-purple bg-purple text-white"
                            subtitleClassName="text-lilac"
                            arrowClassName="text-white"
                        >
                            <span className="pointer-events-none absolute -bottom-24 -right-5 select-none text-[180px] leading-none text-white/10">
                                ✳
                            </span>
                        </QuickCard>

                        <QuickCard
                            icon={<FiCalendarIcon />}
                            title="Schedule for later"
                            subtitle="Find a time that works for everyone"
                            onClick={() => setModal("schedule")}
                            iconClassName="bg-lilac text-purple"
                        />

                        <QuickCard
                            icon={<FiLinkIcon />}
                            title="Join a meeting"
                            subtitle="Have a code? You're in the right place"
                            onClick={() => setModal("join")}
                            iconClassName="bg-cream text-warn-dark"
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_224px] xl:grid-cols-[minmax(0,1fr)_256px]">
                        <section>
                            <div className="mb-5 flex items-end justify-between">
                                <div>
                                    <span className={SMALL_KICKER}>YOUR SPACE</span>
                                    <h2 className="mt-2 font-display text-xl tracking-tight text-ink">
                                        Your meetings{" "}
                                        <span className="ml-1 rounded-md bg-lilac px-2 py-0.5 align-middle font-sans text-[10px] font-semibold text-purple">
                                            {meetings.length || 1}
                                        </span>
                                    </h2>
                                </div>
                                <Button
                                    type="button"
                                    variant="text"
                                    size="sm"
                                    onClick={() => setModal("schedule")}
                                    className="flex items-center gap-1.5 p-0 pb-1 text-xs font-extrabold text-purple"
                                >
                                    Schedule new <FiArrowUpRight />
                                </Button>
                            </div>

                            <div className="mb-3.5 flex flex-col items-stretch gap-2.5 border-b border-cream-dark md:flex-row md:items-center md:justify-between">
                                <div className="flex gap-5">
                                    {(
                                        [
                                            ["all", "All meetings"],
                                            ["upcoming", "Upcoming"],
                                            ["past", "Past"],
                                        ] as const
                                    ).map(([key, label]) => (
                                        <Button
                                            key={key}
                                            type="button"
                                            variant="text"
                                            size="sm"
                                            onClick={() => setTab(key)}
                                            className={`relative whitespace-nowrap rounded-none p-0 pb-3 text-xs font-bold ${tab === key
                                                ? "text-purple after:absolute after:-bottom-px after:left-0 after:right-0 after:h-0.5 after:bg-purple after:content-['']"
                                                : "text-grey-light"
                                                }`}
                                        >
                                            {label}
                                        </Button>
                                    ))}
                                </div>
                                <label className="flex items-center gap-2 pb-2.5 text-grey-light [&>svg]:text-sm">
                                    <FiSearch />
                                    <Input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search meetings"
                                        aria-label="Search meetings"
                                        className="w-full border-0 bg-transparent p-0 text-xs focus:ring-0 md:w-28"
                                    />
                                </label>
                            </div>

                            <div className="flex flex-col gap-2.5">
                                {loading ? (
                                    <div className="flex min-h-40 items-center justify-center">
                                        Loading your meetings...
                                    </div>
                                ) : meetingsLoadError ? (
                                    <div
                                        role="alert"
                                        className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-cream-dark p-5 text-center"
                                    >
                                        <strong className="text-ink">
                                            Unable to load meetings
                                        </strong>

                                        <p className="text-sm text-grey">
                                            {meetingsLoadError}
                                        </p>

                                        <button
                                            type="button"
                                            onClick={() => window.location.reload()}
                                            className="rounded-lg bg-purple px-4 py-2 text-sm text-white"
                                        >
                                            Retry
                                        </button>
                                    </div>
                                ) : visibleMeetings.length ? (
                                    visibleMeetings.map((meeting, index) => (
                                        <MeetingCard
                                            key={meeting._id}
                                            meeting={meeting}
                                            index={index}
                                            isHost={getHostId(meeting.hostId) === user?._id}
                                            onEdit={(m) => setEditMeeting(m)}
                                            isDemo={!meetings.length}
                                            onCopy={copyLink}
                                            onJoin={(code) => navigate(`/lobby/${code}`)}
                                        />
                                    ))
                                ) : (
                                    <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-cream-dark text-xs text-grey-light">
                                        <FiCalendar className="text-2xl text-purple-light" />
                                        <strong className="text-ink">No meetings here yet</strong>
                                        <span>Try a different search or create a new meeting.</span>
                                    </div>
                                )}
                            </div>
                        </section>

                        <aside className="relative hidden min-h-96 self-start overflow-hidden rounded-xl border border-lilac bg-lilac px-5 pb-4 pt-5 lg:block">
                            <div className="flex items-center justify-between">
                                <span className={SMALL_KICKER}>A LITTLE REMINDER</span>
                                <FiMoreHorizontal className="text-purple-light" />
                            </div>
                            <div className="relative h-28">
                                <span className="absolute left-10 top-1 size-36 rounded-full border border-purple-light/40" />
                                <span className="absolute left-16 top-7 size-24 rounded-full border border-purple-light/40 bg-white/25" />
                                <span className="absolute left-20 top-6 -rotate-12 text-6xl leading-none text-purple-light">
                                    ✳
                                </span>
                                <span className="absolute right-3 top-6 rotate-6 rounded-lg bg-white px-3 py-1.5 text-[11px] font-extrabold text-purple shadow-md">
                                    hello!
                                </span>
                            </div>
                            <h3 className="mb-2 mt-3 font-display text-xl leading-snug tracking-tight text-ink">
                                Make room for
                                <br />
                                <em className="not-italic text-purple">great ideas.</em>
                            </h3>
                            <p className="mb-4 max-w-52 text-xs leading-relaxed text-grey-dark">
                                Whether it’s a quick check-in or a big brainstorm, every
                                conversation matters.
                            </p>
                            <Button
                                type="button"
                                variant="text"
                                size="sm"
                                onClick={() => handleCreateMeeting()}
                                disabled={busy}
                                className="flex items-center gap-1.5 p-0 text-xs font-extrabold text-purple"
                            >
                                Let’s talk <FiArrowUpRight />
                            </Button>
                            <div className="mt-5 flex justify-between border-t border-purple-light/30 pt-3 text-[10px] font-extrabold tracking-wider text-grey-dark">
                                YOUR WORKSPACE{" "}
                                <span className="text-base leading-none">✳</span>
                            </div>
                        </aside>
                    </div>

                    <div className="mt-14 flex justify-between text-[11px] text-grey-light">
                        Made for conversations that matter.{" "}
                        <span>Huddle © {new Date().getFullYear()}</span>
                    </div>
                </div>
            </div>

            <ScheduleMeetingModal
                isOpen={modal === "schedule"}
                isSubmitting={busy}
                defaultGuestParticipantsAllowed={guestParticipantsAllowed}
                onClose={() => setModal(null)}
                onSubmit={handleCreateMeeting}
            />

            <EditMeetingModal
                meeting={editMeeting}
                isSubmitting={busy}
                onClose={() => setEditMeeting(null)}
                onSubmit={handleEditMeeting}
            />

            <JoinMeetingModal
                isOpen={modal === "join"}
                onClose={() => setModal(null)}
                onSubmit={handleJoinFromModal}
            />

            {modal === "settings" && (
                <SettingsModal
                    isOpen
                    initialName={displayName}
                    initialPreferences={preferences}
                    initialGuestParticipantsAllowed={guestParticipantsAllowed}
                    onClose={() => setModal(null)}
                    onSave={handleSavePreferences}
                />
            )}
        </div>
    );
};

export default Dashboard;

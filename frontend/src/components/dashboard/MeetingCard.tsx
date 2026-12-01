import { FiArrowRight, FiClock, FiCopy, FiUsers } from "react-icons/fi";
import Button from "../templates/Button";
import type { Meeting } from "../../types/meeting";

interface MeetingCardProps {
    meeting: Meeting;
    index: number;
    onCopy: (code: string) => void;
    onJoin: (code: string) => void;
}

export function MeetingCard({ meeting, index, onCopy, onJoin }: MeetingCardProps) {
    const meetingDate = new Date(meeting.scheduledStartTime || meeting.createdAt);
    const day = meetingDate.toLocaleDateString("en-US", { day: "2-digit" });
    const month = meetingDate.toLocaleDateString("en-US", { month: "short" }).toUpperCase();

    const isOngoing = meeting.status === "ongoing";
    const isScheduled = meeting.status === "scheduled";
    const isEnded = meeting.status === "ended";
    const isCancelled = meeting.status === "cancelled";
    const isInactive = isEnded || isCancelled;
    const participantCount = meeting.participants?.length || 1;

    return (
        <div className="flex min-h-28 flex-wrap items-start gap-2.5 rounded-xl border border-cream-dark bg-white p-3 xs:items-center md:gap-4 md:px-4 md:py-3.5">
            <div
                className={`flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-lg ${
                    index % 2 ? "bg-cream text-warn-dark" : "bg-lilac text-purple"
                }`}
            >
                <strong className="font-display text-xl leading-tight">{day}</strong>
                <span className="text-[10px] font-extrabold tracking-wider">{month}</span>
            </div>

            <div className="min-w-0 flex-1 basis-3/4 xs:basis-auto">
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="m-0 overflow-hidden text-ellipsis whitespace-nowrap font-display text-sm tracking-tight text-ink">
                        {meeting.title}
                    </h3>
                    <span
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            isCancelled
                                ? "bg-error-light/20 text-error-dark"
                                : isEnded
                                    ? "bg-cream-light text-grey"
                                    : isScheduled
                                        ? "bg-lilac text-purple"
                                        : "bg-success-light/30 text-success-dark"
                        }`}
                    >
                        <span className="size-1.5 rounded-full bg-current" />
                        {meeting.id === "demo"
                            ? "Demo room"
                            : isOngoing
                                ? "Live now"
                                : isScheduled
                                    ? "Scheduled"
                                    : isCancelled
                                        ? "Cancelled"
                                        : "Ended"}
                    </span>
                </div>
                <p className="mb-1.5 mt-2 flex items-center gap-1.5 whitespace-nowrap text-[11px] text-grey-light [&_svg]:text-xs">
                    <FiClock />{" "}
                    {meeting.isInstant
                        ? "Instant meeting"
                        : meetingDate.toLocaleTimeString("en-US", {
                            hour: "numeric",
                            minute: "2-digit",
                        })}{" "}
                    <span className="mx-1">·</span> <FiUsers /> {participantCount}{" "}
                    {participantCount === 1 ? "participant" : "participants"}
                </p>
                <span className="text-[10px] font-bold tracking-wider text-grey-light">
                    {meeting.meetingCode}
                </span>
            </div>

            <div className="ml-auto flex items-center gap-2 max-xs:w-full max-xs:justify-end md:ml-0">
                <Button
                    type="button"
                    variant="white"
                    size="sm"
                    onClick={() => onCopy(meeting.meetingCode)}
                    title="Copy invite link"
                    aria-label="Copy invite link"
                    className="grid size-8 place-items-center p-0 text-xs text-grey hover:border-purple-light hover:text-purple"
                >
                    <FiCopy />
                </Button>
                <Button
                    type="button"
                    variant="lilac"
                    size="sm"
                    onClick={() => onJoin(meeting.meetingCode)}
                    className="h-8 gap-1.5 px-3 text-[11px] font-extrabold"
                >
                    {isInactive ? "View room" : "Join"} <FiArrowRight />
                </Button>
            </div>
        </div>
    );
}

export default MeetingCard;

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
    FiClock,
    FiCopy,
    FiLink,
    FiMessageSquare,
    FiMic,
    FiMicOff,
    FiSend,
    FiShield,
    FiUserX,
    FiX,
} from "react-icons/fi";
import type { RemoteParticipant } from "../../hooks/useWebRTC";
import type { ChatMessage, Meeting, MeetingSettings } from "../../types/meeting";
import Input from "../templates/Input";
import Button from "../templates/Button";
import Modal from "../ui/Modal";
import { FORM_ERROR } from "../../utils/ui";
import { faces } from "../../utils/content";

const messageSchema = z.object({
    message: z
        .string()
        .trim()
        .min(1, "Write a message first")
        .max(500, "Message is too long"),
});
export type MessageFields = z.infer<typeof messageSchema>;

const PANEL_CLOSE =
    "grid size-7 place-items-center rounded-md border-0 bg-cream-light text-grey hover:text-ink";

interface RoomSidePanelProps {
    panel: "chat" | "people" | "info";
    name: string;
    isHost: boolean;
    isDemo: boolean;
    code: string;
    title: string;
    meeting: Meeting | null;
    micOn: boolean;
    messages: ChatMessage[];
    copied: boolean;
    liveParticipants?: RemoteParticipant[];
    waitingCount?: number;
    onClose: () => void;
    onCopy: () => void;
    onSendMessage: (fields: MessageFields) => void;
    onToggleGuestAccess?: (allowed: boolean) => void;
    onUpdateSettings?: (settings: Partial<MeetingSettings>) => void;
    onMuteParticipant?: (socketId: string) => void;
    onMuteAllParticipants?: () => void;
    onKickParticipant?: (socketId: string) => void;
    onOpenWaitingRoom?: () => void;
}

const PANEL_TITLES: Record<RoomSidePanelProps["panel"], string> = {
    chat: "In-call messages",
    people: "People",
    info: "Meeting details",
};

const PeoplePanel = ({
    name,
    isHost,
    isDemo,
    micOn,
    copied,
    liveParticipants = [],
    waitingCount = 0,
    onCopy,
    onMuteParticipant,
    onMuteAllParticipants,
    onKickParticipant,
    onOpenWaitingRoom,
}: Pick<
    RoomSidePanelProps,
    | "name"
    | "isHost"
    | "isDemo"
    | "micOn"
    | "copied"
    | "liveParticipants"
    | "waitingCount"
    | "onCopy"
    | "onMuteParticipant"
    | "onMuteAllParticipants"
    | "onKickParticipant"
    | "onOpenWaitingRoom"
>) => {
    const [confirmKickTarget, setConfirmKickTarget] = useState<RemoteParticipant | null>(null);
    const totalCount = isDemo ? 4 : liveParticipants.length + 1;

    return (
        <div className="overflow-y-auto px-4 py-6">
            {isHost && !isDemo && waitingCount > 0 && onOpenWaitingRoom && (
                <Button
                    type="button"
                    variant="lilac"
                    size="sm"
                    onClick={onOpenWaitingRoom}
                    className="mb-5 flex w-full items-center justify-between px-3 py-2 text-xs font-extrabold"
                >
                    <span className="flex items-center gap-1.5">
                        <FiClock /> Waiting room
                    </span>
                    <span className="rounded-full bg-purple px-2 py-0.5 text-[10px] text-white">
                        {waitingCount}
                    </span>
                </Button>
            )}

            <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold tracking-wider text-grey-light">
                    IN THIS MEETING ({totalCount})
                </span>
                {isHost && !isDemo && liveParticipants.length > 0 && onMuteAllParticipants && (
                    <Button
                        type="button"
                        variant="text"
                        size="sm"
                        onClick={onMuteAllParticipants}
                        className="p-0 text-[10px] font-extrabold text-purple hover:text-purple-dark"
                    >
                        Mute all
                    </Button>
                )}
            </div>

            <div className="mt-5 flex items-center gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success-light/30 text-[11px] font-extrabold text-success-dark">
                    {name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                    <strong className="block truncate text-xs text-ink">{name} (You)</strong>
                    <small className="mt-0.5 block text-[10px] text-grey-light">
                        {isHost ? "Host" : "Participant"}
                    </small>
                </span>
                {micOn ? (
                    <FiMic className="text-xs text-grey-light" />
                ) : (
                    <FiMicOff className="text-xs text-grey-light" />
                )}
            </div>

            {!isDemo &&
                liveParticipants.map((participant) => (
                    <div key={participant.socketId} className="mt-5 flex items-center gap-2.5">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lilac text-[11px] font-extrabold text-purple">
                            {participant.displayName.charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1">
                            <strong className="block truncate text-xs text-ink">
                                {participant.displayName}
                            </strong>
                            <small className="mt-0.5 block text-[10px] text-grey-light">
                                {participant.isHost ? "Host" : "Participant"}
                            </small>
                        </span>
                        {participant.micOn ? (
                            <FiMic className="text-xs text-grey-light" />
                        ) : (
                            <FiMicOff className="text-xs text-error" />
                        )}
                        {isHost && (
                            <div className="flex items-center gap-1">
                                {onMuteParticipant && (
                                    <Button
                                        type="button"
                                        variant="text"
                                        size="sm"
                                        onClick={() => onMuteParticipant(participant.socketId)}
                                        title={`Mute ${participant.displayName}`}
                                        aria-label={`Mute ${participant.displayName}`}
                                        className="grid size-6 place-items-center rounded-md border border-cream-dark p-0 text-xs text-grey hover:text-ink"
                                    >
                                        <FiMicOff />
                                    </Button>
                                )}
                                {onKickParticipant && (
                                    <Button
                                        type="button"
                                        variant="text"
                                        size="sm"
                                        onClick={() => setConfirmKickTarget(participant)}
                                        title={`Remove ${participant.displayName}`}
                                        aria-label={`Remove ${participant.displayName}`}
                                        className="grid size-6 place-items-center rounded-md border border-cream-dark p-0 text-xs text-error hover:border-error"
                                    >
                                        <FiUserX />
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                ))}

            {isDemo &&
                (
                    [
                        ["Ava Chen", faces.ava],
                        ["James Wilson", faces.james],
                        ["Maya Patel", faces.maya],
                    ] as const
                ).map(([person, image]) => (
                    <div key={person} className="mt-5 flex items-center gap-2.5">
                        <img
                            src={image}
                            alt=""
                            className="size-7 rounded-full object-cover"
                        />
                        <span className="flex-1">
                            <strong className="block text-xs text-ink">{person}</strong>
                            <small className="mt-0.5 block text-[10px] text-grey-light">
                                Participant
                            </small>
                        </span>
                        <FiMic className="text-xs text-grey-light" />
                    </div>
                ))}

            <Button
                type="button"
                variant="lilac"
                size="sm"
                onClick={onCopy}
                className="mt-7 w-full py-2.5 text-xs font-extrabold"
            >
                <FiLink /> {copied ? "Invite link copied" : "Copy invite link"}
            </Button>

            <Modal
                isOpen={confirmKickTarget !== null}
                onClose={() => setConfirmKickTarget(null)}
                title="Remove participant?"
                icon={FiUserX}
                maxWidth="sm"
            >
                <p className="mb-6 text-xs leading-relaxed text-grey">
                    Remove <strong>{confirmKickTarget?.displayName}</strong> from this meeting? They will not be able to rejoin this session.
                </p>
                <div className="flex gap-2.5">
                    <Button
                        type="button"
                        size="md"
                        variant="white"
                        onClick={() => setConfirmKickTarget(null)}
                        className="flex-1 border border-cream-dark px-2.5"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        size="md"
                        variant="error"
                        onClick={() => {
                            if (confirmKickTarget && onKickParticipant) {
                                onKickParticipant(confirmKickTarget.socketId);
                            }
                            setConfirmKickTarget(null);
                        }}
                        className="flex-1 px-2.5"
                    >
                        Remove
                    </Button>
                </div>
            </Modal>
        </div>
    );
};

interface SettingsToggleRowProps {
    id: string;
    label: string;
    description: string;
    checked: boolean;
    showToggle: boolean;
    onChange: (checked: boolean) => void;
}

const SettingsToggleRow = ({
    id,
    label,
    description,
    checked,
    showToggle,
    onChange,
}: SettingsToggleRowProps) => (
    <div className="mt-3 flex items-center justify-between rounded-lg border border-cream-dark bg-white px-3 py-2.5">
        <span>
            <small className="block text-[10px] font-extrabold tracking-wider text-grey-light">
                {label}
            </small>
            <strong className="mt-0.5 block text-xs text-ink">{description}</strong>
        </span>
        {showToggle && (
            <label htmlFor={id} className="relative cursor-pointer">
                <Input
                    id={id}
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => onChange(e.target.checked)}
                    className="peer absolute right-0 z-10 h-5 w-8 cursor-pointer opacity-0"
                />
                <span className="relative block h-5 w-8 rounded-full bg-gray transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform after:content-[''] peer-checked:bg-purple peer-checked:after:translate-x-3" />
            </label>
        )}
    </div>
);

const DetailsPanel = ({
    title,
    meeting,
    code,
    isHost,
    isDemo,
    copied,
    onCopy,
    onToggleGuestAccess,
    onUpdateSettings,
}: Pick<
    RoomSidePanelProps,
    | "title"
    | "meeting"
    | "code"
    | "isHost"
    | "isDemo"
    | "copied"
    | "onCopy"
    | "onToggleGuestAccess"
    | "onUpdateSettings"
>) => {
    const guestsAllowed = meeting?.guestParticipantsAllowed ?? true;
    const screenShareAllowed = meeting?.settings?.allowScreenShare ?? false;
    const chatAllowed = meeting?.settings?.allowChat ?? true;
    const canHostEdit = isHost && !isDemo;

    return (
        <div className="px-5 py-7">
            <span className="text-5xl text-purple-light">✳</span>
            <h3 className="mb-1 mt-1.5 font-display text-lg font-extrabold text-ink">
                {title}
            </h3>
            <p className="text-xs leading-relaxed text-grey">
                {meeting?.description || "A place for conversations that matter."}
            </p>
            <div className="mt-7 rounded-lg bg-cream-light p-3">
                <small className="block text-[10px] font-extrabold tracking-wider text-grey-light">
                    MEETING CODE
                </small>
                <strong className="mt-1 block text-xs text-ink">{code}</strong>
            </div>

            <SettingsToggleRow
                id="room-guest-access"
                label="GUEST ACCESS"
                description={guestsAllowed ? "Guests allowed" : "Signed-in users only"}
                checked={guestsAllowed}
                showToggle={Boolean(canHostEdit && onToggleGuestAccess)}
                onChange={(checked) => onToggleGuestAccess?.(checked)}
            />

            {canHostEdit && onUpdateSettings && (
                <>
                    <SettingsToggleRow
                        id="room-allow-screen-share"
                        label="SCREEN SHARING"
                        description={
                            screenShareAllowed ? "Participants can share" : "Host only"
                        }
                        checked={screenShareAllowed}
                        showToggle
                        onChange={(checked) =>
                            onUpdateSettings({ allowScreenShare: checked })
                        }
                    />
                    <SettingsToggleRow
                        id="room-allow-chat"
                        label="CHAT"
                        description={chatAllowed ? "Chat enabled" : "Chat disabled"}
                        checked={chatAllowed}
                        showToggle
                        onChange={(checked) => onUpdateSettings({ allowChat: checked })}
                    />
                </>
            )}

            <Button
                type="button"
                variant="lilac"
                size="sm"
                onClick={onCopy}
                className="mt-3 w-full py-2.5 text-xs font-extrabold"
            >
                <FiCopy /> {copied ? "Copied" : "Copy invite link"}
            </Button>
            <span className="mt-7 flex items-center gap-1.5 text-[11px] text-grey-light">
                <FiShield /> Your meeting, your space.
            </span>
        </div>
    );
};

const RoomSidePanel = ({
    panel,
    name,
    isHost,
    isDemo,
    code,
    title,
    meeting,
    micOn,
    messages,
    copied,
    liveParticipants,
    waitingCount,
    onClose,
    onCopy,
    onSendMessage,
    onToggleGuestAccess,
    onUpdateSettings,
    onMuteParticipant,
    onMuteAllParticipants,
    onKickParticipant,
    onOpenWaitingRoom,
}: RoomSidePanelProps) => {
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<MessageFields>({ resolver: zodResolver(messageSchema) });

    const messagesEndRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (panel === "chat") {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages.length, panel]);

    const handleFormSubmit = (data: MessageFields) => {
        onSendMessage(data);
        reset();
    };

    return (
        <aside className="absolute bottom-18 right-0 top-16 z-10 flex w-80 max-w-full flex-col border-l border-cream-dark bg-white text-left text-ink shadow-2xl md:static md:z-auto md:w-72 md:shrink-0 md:shadow-none xl:w-80">
            <div className="flex h-20 shrink-0 items-center justify-between border-b border-cream-dark px-5 py-5">
                <div>
                    <span className="text-[10px] font-extrabold tracking-widest text-purple-light">
                        YOUR SPACE
                    </span>
                    <h2 className="mt-1 font-display text-base font-extrabold tracking-tight text-ink">
                        {PANEL_TITLES[panel]}
                    </h2>
                </div>
                <Button
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={onClose}
                    aria-label="Close panel"
                    className={`${PANEL_CLOSE} p-0`}
                >
                    <FiX />
                </Button>
            </div>

            {panel === "chat" ? (
                <>
                    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
                        <div className="px-3 pb-8 pt-3 text-center">
                            <span className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-lilac text-lg text-purple">
                                <FiMessageSquare />
                            </span>
                            <strong className="text-xs text-ink">
                                Conversation starts here
                            </strong>
                            <p className="mx-auto mb-0 mt-1.5 max-w-52 text-[11px] leading-relaxed text-grey-light">
                                Messages in this room are visible to everyone here.
                            </p>
                        </div>

                        {isDemo && (
                            <div className="mb-5 flex items-start gap-2.5">
                                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lilac text-[11px] font-extrabold text-purple">
                                    A
                                </span>
                                <div>
                                    <div className="mt-px text-[11px] font-extrabold text-ink">
                                        Ava Chen{" "}
                                        <small className="ml-1 text-[10px] font-normal text-grey-light">
                                            09:41
                                        </small>
                                    </div>
                                    <p className="mb-0 mt-1 text-xs leading-relaxed text-grey-dark">
                                        Hey everyone! So good to see you all here.
                                    </p>
                                </div>
                            </div>
                        )}

                        {messages.map((m) => (
                            <div key={m.id} className="mb-5 flex items-start gap-2.5">
                                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success-light/30 text-[11px] font-extrabold text-success-dark">
                                    {m.name.charAt(0).toUpperCase()}
                                </span>
                                <div>
                                    <div className="mt-px text-[11px] font-extrabold text-ink">
                                        {m.name}{" "}
                                        <small className="ml-1 text-[10px] font-normal text-grey-light">
                                            {m.time}
                                        </small>
                                    </div>
                                    <p className="mb-0 mt-1 text-xs leading-relaxed text-grey-dark">
                                        {m.text}
                                    </p>
                                </div>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>

                    <form
                        onSubmit={handleSubmit(handleFormSubmit)}
                        className="border-t border-cream-dark px-4 pb-4 pt-3"
                    >
                        <div className="flex items-center rounded-lg border border-cream-dark py-1 pl-3 pr-1">
                            <Input
                                placeholder="Send a message..."
                                aria-label="Message"
                                disabled={meeting?.settings?.allowChat === false}
                                {...register("message")}
                                className="min-w-0 flex-1 border-0 p-0 focus:ring-0 disabled:opacity-60"
                            />
                            <Button
                                type="submit"
                                variant="purple"
                                size="sm"
                                aria-label="Send message"
                                disabled={meeting?.settings?.allowChat === false}
                                className="grid size-7 place-items-center rounded-md p-0 text-xs"
                            >
                                <FiSend />
                            </Button>
                        </div>
                        {errors.message && (
                            <span className={FORM_ERROR}>{errors.message.message}</span>
                        )}
                        <small className="mt-2.5 block text-center text-[10px] text-grey-light">
                            {meeting?.settings?.allowChat === false
                                ? "Chat is disabled for this meeting"
                                : "Be kind. Great conversations start with you."}
                        </small>
                    </form>
                </>
            ) : panel === "people" ? (
                <PeoplePanel
                    name={name}
                    isHost={isHost}
                    isDemo={isDemo}
                    micOn={micOn}
                    copied={copied}
                    liveParticipants={liveParticipants}
                    waitingCount={waitingCount}
                    onCopy={onCopy}
                    onMuteParticipant={onMuteParticipant}
                    onMuteAllParticipants={onMuteAllParticipants}
                    onKickParticipant={onKickParticipant}
                    onOpenWaitingRoom={onOpenWaitingRoom}
                />
            ) : (
                <DetailsPanel
                    title={title}
                    meeting={meeting}
                    code={code}
                    isHost={isHost}
                    isDemo={isDemo}
                    copied={copied}
                    onCopy={onCopy}
                    onToggleGuestAccess={onToggleGuestAccess}
                    onUpdateSettings={onUpdateSettings}
                />
            )}
        </aside>
    );
}

export default RoomSidePanel;

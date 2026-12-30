import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FiCheck, FiEdit2 } from "react-icons/fi";
import type { Meeting, MeetingSettings } from "../../types/meeting";
import Modal from "../ui/Modal";
import Button from "../templates/Button";
import Input from "../templates/Input";
import Label from "../templates/Label";
import TextArea from "../templates/TextArea";
import { FORM_ERROR } from "../../utils/ui";

const editMeetingSchema = (originalStartMs: number | null) => z
    .object({
        title: z.string().trim().min(3, "Title must be at least 3 characters").max(100),
        description: z.string().trim().max(500),
        date: z.string().optional(),
        time: z.string().optional(),
        guestParticipantsAllowed: z.boolean(),
        waitingRoom: z.boolean(),
        allowScreenShare: z.boolean(),
        allowChat: z.boolean(),
        muteOnEntry: z.boolean(),
        isScheduled: z.boolean(),
    })
    .superRefine((v, ctx) => {
        if (!v.isScheduled) return;
        if (!v.date || Number.isNaN(Date.parse(v.date))) {
            ctx.addIssue({ code: "custom", message: "Choose a valid date", path: ["date"] });
            return;
        }
        if (!v.time) {
            ctx.addIssue({ code: "custom", message: "Choose a time", path: ["time"] });
            return;
        }

        const nextMs = new Date(`${v.date}T${v.time}`).getTime();
        // The inputs only hold minute precision, so compare by minute
        const toMinute = (ms: number) => Math.floor(ms / 60_000);
        const unchanged =
            originalStartMs !== null && toMinute(nextMs) === toMinute(originalStartMs);

        if (!unchanged && nextMs <= Date.now()) {
            ctx.addIssue({
                code: "custom",
                message: "Choose a future date and time",
                path: ["date"],
            });
        }
    });

export type EditMeetingFormFields = z.infer<ReturnType<typeof editMeetingSchema>>;

export interface EditMeetingSubmitPayload {
    title: string;
    description: string;
    scheduledStartTime?: string;
    guestParticipantsAllowed: boolean;
    settings: MeetingSettings;
}

interface EditMeetingModalProps {
    meeting: Meeting | null;
    isSubmitting: boolean;
    onClose: () => void;
    onSubmit: (meetingCode: string, payload: EditMeetingSubmitPayload) => Promise<void>;
}

const getLocalDateValue = (date: Date): string => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
};

const getLocalTimeValue = (date: Date): string => {
    const hours = String(date.getHours()).padStart(2, "0");
    const mins = String(date.getMinutes()).padStart(2, "0");
    return `${hours}:${mins}`;
};

const SETTING_TOGGLES: Array<{
    key: keyof MeetingSettings;
    label: string;
    hint: string;
}> = [
        { key: "waitingRoom", label: "Waiting room", hint: "Review participants before they join" },
        { key: "allowScreenShare", label: "Allow screen sharing", hint: "Let people share their screen" },
        { key: "allowChat", label: "Allow meeting chat", hint: "Enable messages in the room" },
        { key: "muteOnEntry", label: "Mute on entry", hint: "Start new participants on mute" },
    ];

const EditMeetingModal = ({
    meeting,
    isSubmitting,
    onClose,
    onSubmit,
}: EditMeetingModalProps) => {
    const isScheduled = meeting?.status === "scheduled";

    const originalStartMs = meeting?.scheduledStartTime
        ? new Date(meeting.scheduledStartTime).getTime()
        : null;

    const schema = useMemo(
        () => editMeetingSchema(originalStartMs),
        [originalStartMs]
    );

    const { register, handleSubmit, reset, formState: { errors } } =
        useForm<EditMeetingFormFields>({
            resolver: zodResolver(schema),
        });

    useEffect(() => {
        if (!meeting) return;
        const baseDate = meeting.scheduledStartTime
            ? new Date(meeting.scheduledStartTime)
            : new Date();

        reset({
            title: meeting.title,
            description: meeting.description ?? "",
            date: getLocalDateValue(baseDate),
            time: getLocalTimeValue(baseDate),
            guestParticipantsAllowed: meeting.guestParticipantsAllowed,
            waitingRoom: meeting.settings.waitingRoom,
            allowScreenShare: meeting.settings.allowScreenShare,
            allowChat: meeting.settings.allowChat,
            muteOnEntry: meeting.settings.muteOnEntry,
            isScheduled: meeting.status === "scheduled",
        });
    }, [meeting, reset]);

    const handleFormSubmit = async (values: EditMeetingFormFields) => {
        if (!meeting) return;
        await onSubmit(meeting.meetingCode, {
            title: values.title,
            description: values.description,
            ...(values.isScheduled && values.date && values.time
                ? { scheduledStartTime: new Date(`${values.date}T${values.time}`).toISOString() }
                : {}),
            guestParticipantsAllowed: values.guestParticipantsAllowed,
            settings: {
                waitingRoom: values.waitingRoom,
                allowScreenShare: values.allowScreenShare,
                allowChat: values.allowChat,
                muteOnEntry: values.muteOnEntry,
            },
        });
    };

    return (
        <Modal
            isOpen={meeting !== null}
            onClose={onClose}
            title="Edit meeting"
            icon={FiEdit2}
        >
            <p className="mb-5 text-xs leading-relaxed text-grey">
                Update details and room controls for{" "}
                <strong className="text-ink">{meeting?.meetingCode}</strong>.
            </p>

            <form onSubmit={handleSubmit(handleFormSubmit)} noValidate>
                <Label label="Meeting title" htmlFor="edit-meeting-title" />
                <Input
                    id="edit-meeting-title"
                    errorId="edit-meeting-title-error"
                    hasError={!!errors.title}
                    {...register("title")}
                />
                <span id="edit-meeting-title-error" className={FORM_ERROR}>
                    {errors.title?.message}
                </span>

                <label
                    htmlFor="edit-meeting-description"
                    className="mb-1.75 mt-3.25 block text-[11px] font-extrabold text-ink"
                >
                    Description <span className="font-medium text-grey-light">(optional)</span>
                </label>
                <TextArea
                    id="edit-meeting-description"
                    rows={3}
                    {...register("description")}
                    className="resize-y"
                />
                <span className={FORM_ERROR}>{errors.description?.message}</span>

                {isScheduled && (
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label label="Date" htmlFor="edit-meeting-date" />
                            <Input
                                id="edit-meeting-date"
                                type="date"
                                min={getLocalDateValue(new Date())}
                                errorId="edit-meeting-date-error"
                                hasError={!!errors.date}
                                {...register("date")}
                            />
                            <span id="edit-meeting-date-error" className={FORM_ERROR}>
                                {errors.date?.message}
                            </span>
                        </div>
                        <div>
                            <Label label="Time" htmlFor="edit-meeting-time" />
                            <Input
                                id="edit-meeting-time"
                                type="time"
                                errorId="edit-meeting-time-error"
                                hasError={!!errors.time}
                                {...register("time")}
                            />
                            <span id="edit-meeting-time-error" className={FORM_ERROR}>
                                {errors.time?.message}
                            </span>
                        </div>
                    </div>
                )}

                <span className="mb-1 mt-4 block text-[10px] font-extrabold tracking-widest text-grey-light">
                    MEETING CONTROLS
                </span>

                <label
                    htmlFor="edit-guest-allowed"
                    className="flex cursor-pointer items-center justify-between border-b border-cream-dark py-2.5"
                >
                    <span>
                        <strong className="block text-xs text-ink">Allow guest participants</strong>
                        <small className="mt-0.5 block text-[11px] text-grey-light">
                            Guests can join using the link without signing in
                        </small>
                    </span>
                    <span className="relative">
                        <Input
                            id="edit-guest-allowed"
                            type="checkbox"
                            {...register("guestParticipantsAllowed")}
                            className="peer absolute right-0 z-10 h-5 w-8 cursor-pointer opacity-0"
                        />
                        <span className="relative block h-5 w-8 rounded-full bg-gray transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform after:content-[''] peer-checked:bg-purple peer-checked:after:translate-x-3" />
                    </span>
                </label>

                {SETTING_TOGGLES.map((item) => (
                    <label
                        key={item.key}
                        htmlFor={`edit-setting-${item.key}`}
                        className="flex cursor-pointer items-center justify-between border-b border-cream-dark py-2.5"
                    >
                        <span>
                            <strong className="block text-xs text-ink">{item.label}</strong>
                            <small className="mt-0.5 block text-[11px] text-grey-light">
                                {item.hint}
                            </small>
                        </span>
                        <span className="relative">
                            <Input
                                id={`edit-setting-${item.key}`}
                                type="checkbox"
                                {...register(item.key)}
                                className="peer absolute right-0 z-10 h-5 w-8 cursor-pointer opacity-0"
                            />
                            <span className="relative block h-5 w-8 rounded-full bg-gray transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform after:content-[''] peer-checked:bg-purple peer-checked:after:translate-x-3" />
                        </span>
                    </label>
                ))}

                <Button
                    type="submit"
                    variant="purple"
                    disabled={isSubmitting}
                    className="mt-4 flex min-h-11 w-full"
                >
                    {isSubmitting ? "Saving..." : "Save changes"} <FiCheck />
                </Button>
            </form>
        </Modal>
    );
};

export default EditMeetingModal;
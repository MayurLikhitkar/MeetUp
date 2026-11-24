import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FiArrowRight, FiCalendar, FiX } from "react-icons/fi";
import {
    BTN_PURPLE,
    CLOSE_BTN,
    DIALOG,
    DIALOG_ICON,
    DIALOG_SUB,
    DIALOG_TITLE,
    FORM_ERROR,
    INPUT,
    LABEL,
    MODAL_BACKDROP,
} from "../../utils/ui";

const scheduleSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(3, "Title must be at least 3 characters")
            .max(160),
        description: z.string().max(500),
        date: z.string().min(1, "Choose a date"),
        time: z.string().min(1, "Choose a time"),
    })
    .refine(
        (v) =>
            !v.date ||
            !v.time ||
            new Date(`${v.date}T${v.time}`).getTime() > Date.now(),
        { message: "Choose a future date and time", path: ["date"] }
    );

export type ScheduleFormFields = z.infer<typeof scheduleSchema>;

interface ScheduleMeetingModalProps {
    isOpen: boolean;
    isSubmitting: boolean;
    onClose: () => void;
    onSubmit: (values: ScheduleFormFields) => void;
}

export function ScheduleMeetingModal({
    isOpen,
    isSubmitting,
    onClose,
    onSubmit,
}: ScheduleMeetingModalProps) {
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<ScheduleFormFields>({
        resolver: zodResolver(scheduleSchema),
        defaultValues: { title: "", description: "", date: "", time: "" },
    });

    if (!isOpen) return null;

    return (
        <div
            className={MODAL_BACKDROP}
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className={DIALOG} role="dialog" aria-modal="true" aria-labelledby="schedule-dialog-title">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className={CLOSE_BTN}
                >
                    <FiX />
                </button>
                <span className={DIALOG_ICON}>
                    <FiCalendar />
                </span>
                <h2 id="schedule-dialog-title" className={DIALOG_TITLE}>
                    Schedule a meeting
                </h2>
                <p className={DIALOG_SUB}>
                    Set a time, share the link, and make it happen.
                </p>

                <form onSubmit={handleSubmit(onSubmit)}>
                    <label htmlFor="meeting-title" className={LABEL}>
                        Meeting title
                    </label>
                    <input
                        id="meeting-title"
                        placeholder="e.g. Weekly team sync"
                        {...register("title")}
                        className={INPUT}
                    />
                    <span className={FORM_ERROR}>{errors.title?.message}</span>

                    <label htmlFor="meeting-description" className={LABEL}>
                        Description{" "}
                        <span className="font-medium text-grey-light">(optional)</span>
                    </label>
                    <textarea
                        id="meeting-description"
                        placeholder="What’s this meeting about?"
                        rows={3}
                        {...register("description")}
                        className={`${INPUT} resize-y`}
                    />
                    <span className={FORM_ERROR}>{errors.description?.message}</span>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="meeting-date" className={LABEL}>
                                Date
                            </label>
                            <input
                                id="meeting-date"
                                type="date"
                                min={new Date().toISOString().split("T")[0]}
                                {...register("date")}
                                className={INPUT}
                            />
                            <span className={FORM_ERROR}>{errors.date?.message}</span>
                        </div>
                        <div>
                            <label htmlFor="meeting-time" className={LABEL}>
                                Time
                            </label>
                            <input
                                id="meeting-time"
                                type="time"
                                {...register("time")}
                                className={INPUT}
                            />
                            <span className={FORM_ERROR}>{errors.time?.message}</span>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`${BTN_PURPLE} mt-4 flex min-h-12 w-full`}
                    >
                        {isSubmitting ? "Scheduling..." : "Schedule meeting"}{" "}
                        <FiArrowRight />
                    </button>
                </form>
            </div>
        </div>
    );
}

export default ScheduleMeetingModal;

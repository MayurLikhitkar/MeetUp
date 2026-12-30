import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FiArrowRight, FiCalendar } from "react-icons/fi";
import Modal from "../ui/Modal";
import Button from "../templates/Button";
import Input from "../templates/Input";
import Label from "../templates/Label";
import TextArea from "../templates/TextArea";
import { FORM_ERROR } from "../../utils/ui";
import { useEffect } from "react";

const scheduleSchema = z
    .object({
        title: z.string().trim().min(3).max(100),
        description: z.string().trim().max(500),
        date: z
            .string()
            .min(1, "Choose a date")
            .refine((v) => !Number.isNaN(Date.parse(v)), "Choose a valid date"),
        time: z.string().min(1, "Choose a time"),
        guestParticipantsAllowed: z.boolean(),
    })
    .refine(
        (v) => new Date(`${v.date}T${v.time}`).getTime() > Date.now(),
        { message: "Choose a future date and time", path: ["date"] }
    );

export type ScheduleFormFields = z.infer<typeof scheduleSchema>;

interface ScheduleMeetingModalProps {
    isOpen: boolean;
    isSubmitting: boolean;
    defaultGuestParticipantsAllowed?: boolean;
    onClose: () => void;
    onSubmit: (values: ScheduleFormFields) => void;
}

const ScheduleMeetingModal = ({
    isOpen,
    isSubmitting,
    defaultGuestParticipantsAllowed = true,
    onClose,
    onSubmit,
}: ScheduleMeetingModalProps) => {
    const getLocalDateValue = (date: Date = new Date()): string => {
        const localDate = new Date(
            date.getTime() - date.getTimezoneOffset() * 60_000
        );

        return localDate.toISOString().slice(0, 10);
    };

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<ScheduleFormFields>({
        resolver: zodResolver(scheduleSchema),
        defaultValues: {
            title: "",
            description: "",
            date: getLocalDateValue(),
            time: "",
            guestParticipantsAllowed: defaultGuestParticipantsAllowed,
        },
    });

    useEffect(() => {
        if (isOpen) {
            reset({
                title: "",
                description: "",
                date: getLocalDateValue(),
                time: "",
                guestParticipantsAllowed: defaultGuestParticipantsAllowed,
            });
        }
    }, [isOpen, defaultGuestParticipantsAllowed, reset]);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Schedule a meeting" icon={FiCalendar}>
            <p className="mb-6 text-xs leading-relaxed text-grey">
                Set a time, share the link, and make it happen.
            </p>

            <form onSubmit={handleSubmit(onSubmit)}>
                <Label label="Meeting title" htmlFor="meeting-title" />
                <Input
                    id="meeting-title"
                    placeholder="e.g. Weekly team sync"
                    errorId="meeting-title-error"
                    hasError={!!errors.title}
                    {...register("title")}
                />
                <span id="meeting-title-error" className={FORM_ERROR}>{errors.title?.message}</span>

                <label htmlFor="meeting-description" className="mb-1.75 mt-3.25 block text-[11px] font-extrabold text-ink">
                    Description{" "}
                    <span className="font-medium text-grey-light">(optional)</span>
                </label>
                <TextArea
                    id="meeting-description"
                    placeholder="What's this meeting about?"
                    rows={3}
                    {...register("description")}
                    className="resize-y"
                />
                <span className={FORM_ERROR}>{errors.description?.message}</span>

                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <Label label="Date" htmlFor="meeting-date" />
                        <Input
                            id="meeting-date"
                            type="date"
                            errorId="meeting-date-error"
                            hasError={!!errors.date}
                            min={getLocalDateValue()}
                            {...register("date")}
                        />
                        <span id="meeting-date-error" className={FORM_ERROR}>{errors.date?.message}</span>
                    </div>
                    <div>
                        <Label label="Time" htmlFor="meeting-time" />
                        <Input
                            id="meeting-time"
                            type="time"
                            errorId="meeting-time-error"
                            hasError={!!errors.time}
                            {...register("time")}
                        />
                        <span id="meeting-time-error" className={FORM_ERROR}>{errors.time?.message}</span>
                    </div>
                </div>

                <label
                    htmlFor="schedule-guest-allowed"
                    className="mt-2 flex cursor-pointer items-center justify-between rounded-lg border border-cream-dark bg-cream-light px-3.5 py-3"
                >
                    <span>
                        <strong className="block text-xs text-ink">
                            Allow guest participants
                        </strong>
                        <small className="mt-0.5 block text-[11px] text-grey-light">
                            Guests can join using the link without signing in
                        </small>
                    </span>
                    <span className="relative">
                        <Input
                            id="schedule-guest-allowed"
                            type="checkbox"
                            {...register("guestParticipantsAllowed")}
                            className="peer absolute right-0 z-10 h-5 w-8 cursor-pointer opacity-0"
                        />
                        <span className="relative block h-5 w-8 rounded-full bg-gray transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform after:content-[''] peer-checked:bg-purple peer-checked:after:translate-x-3" />
                    </span>
                </label>

                <Button
                    type="submit"
                    variant="purple"
                    disabled={isSubmitting}
                    className="mt-4 flex min-h-12 w-full"
                >
                    {isSubmitting ? "Scheduling..." : "Schedule meeting"}{" "}
                    <FiArrowRight />
                </Button>
            </form>
        </Modal>
    );
};

export default ScheduleMeetingModal;

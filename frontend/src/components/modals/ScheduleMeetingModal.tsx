import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FiArrowRight, FiCalendar } from "react-icons/fi";
import Modal from "../ui/Modal";
import Button from "../templates/Button";
import Input from "../templates/Input";
import Label from "../templates/Label";
import TextArea from "../templates/TextArea";
import { FORM_ERROR } from "../../utils/ui";
import DatePicker from "../templates/DatePicker";

const scheduleSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(3, "Title must be at least 3 characters")
            .max(100, "Title cannot exceed 100 characters"),
        description: z.string().trim().max(500, "Description cannot exceed 500 characters"),
        date: z.date({ message: "Choose a date" }),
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

const ScheduleMeetingModal = ({
    isOpen,
    isSubmitting,
    onClose,
    onSubmit,
}: ScheduleMeetingModalProps) => {
    const {
        control,
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<ScheduleFormFields>({
        resolver: zodResolver(scheduleSchema),
        defaultValues: { title: "", description: "", date: new Date(), time: "" },
    });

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
                    {...register("title")}
                />
                <span className={FORM_ERROR}>{errors.title?.message}</span>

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
                        <Controller
                            name="date"
                            control={control}
                            render={({ field, fieldState }) => (
                                <DatePicker
                                    id="meeting-date"
                                    value={field.value}
                                    onChange={field.onChange}
                                    disabledDays={{ before: new Date() }}
                                    hasError={Boolean(fieldState.error)}
                                />
                            )}
                        />
                        <span className={FORM_ERROR}>{errors.date?.message}</span>
                    </div>
                    <div>
                        <Label label="Time" htmlFor="meeting-time" />
                        <Input
                            id="meeting-time"
                            type="time"
                            {...register("time")}
                        />
                        <span className={FORM_ERROR}>{errors.time?.message}</span>
                    </div>
                </div>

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
}

export default ScheduleMeetingModal;

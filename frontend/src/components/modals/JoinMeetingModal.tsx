import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FiArrowRight, FiVideo, FiX } from "react-icons/fi";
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

const joinSchema = z.object({
    code: z.string().trim().min(4, "Enter a valid meeting code").max(24, "Meeting code is too long"),
});

export type JoinMeetingFields = z.infer<typeof joinSchema>;

interface JoinMeetingModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (fields: JoinMeetingFields) => void;
}

export function JoinMeetingModal({ isOpen, onClose, onSubmit }: JoinMeetingModalProps) {
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<JoinMeetingFields>({
        resolver: zodResolver(joinSchema),
    });

    if (!isOpen) return null;

    return (
        <div
            className={MODAL_BACKDROP}
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className={DIALOG} role="dialog" aria-modal="true" aria-labelledby="join-heading">
                <button type="button" onClick={onClose} aria-label="Close" className={CLOSE_BTN}>
                    <FiX />
                </button>
                <span className={DIALOG_ICON}>
                    <FiVideo />
                </span>
                <h2 id="join-heading" className={DIALOG_TITLE}>
                    Join a meeting
                </h2>
                <p className={DIALOG_SUB}>Have a code? Enter it below and we’ll take you there.</p>
                <form onSubmit={handleSubmit(onSubmit)}>
                    <label htmlFor="home-code" className={LABEL}>
                        Meeting code
                    </label>
                    <input
                        id="home-code"
                        placeholder="e.g. HDL-A1B2C3"
                        {...register("code")}
                        autoFocus
                        className={INPUT}
                    />
                    <span className={FORM_ERROR}>{errors.code?.message}</span>
                    <button type="submit" className={`${BTN_PURPLE} mt-3.5 flex min-h-12 w-full`}>
                        Continue <FiArrowRight />
                    </button>
                </form>
            </div>
        </div>
    );
}

export default JoinMeetingModal;

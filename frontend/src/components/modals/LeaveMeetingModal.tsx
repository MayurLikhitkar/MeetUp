import { FiArrowLeft, FiPhoneOff, FiX } from "react-icons/fi";
import {
    BTN_OUTLINE,
    BTN_PURPLE,
    CLOSE_BTN,
    DIALOG,
    DIALOG_ICON,
    DIALOG_SUB,
    DIALOG_TITLE,
    MODAL_BACKDROP,
} from "../../utils/ui";

interface LeaveMeetingModalProps {
    isOpen: boolean;
    isHost: boolean;
    isSubmitting: boolean;
    onClose: () => void;
    onLeave: (endForAll: boolean) => void;
}

export function LeaveMeetingModal({
    isOpen,
    isHost,
    isSubmitting,
    onClose,
    onLeave,
}: LeaveMeetingModalProps) {
    if (!isOpen) return null;

    return (
        <div
            className={MODAL_BACKDROP}
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className={DIALOG}
                role="dialog"
                aria-modal="true"
                aria-labelledby="leave-heading"
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className={CLOSE_BTN}
                >
                    <FiX />
                </button>
                <span className={`${DIALOG_ICON} bg-error-light/20 text-error`}>
                    <FiPhoneOff />
                </span>
                <h2 id="leave-heading" className={DIALOG_TITLE}>
                    Heading out?
                </h2>
                <p className={DIALOG_SUB}>
                    You can always come back using the same meeting link.
                </p>
                <div className="flex gap-2.5">
                    <button
                        type="button"
                        onClick={onClose}
                        className={`${BTN_OUTLINE} flex-1 px-2.5`}
                    >
                        Stay in meeting
                    </button>
                    <button
                        type="button"
                        onClick={() => onLeave(false)}
                        disabled={isSubmitting}
                        className={`${BTN_PURPLE} flex-1 px-2.5`}
                    >
                        Leave meeting <FiArrowLeft />
                    </button>
                </div>
                {isHost && (
                    <button
                        type="button"
                        onClick={() => onLeave(true)}
                        disabled={isSubmitting}
                        className="mx-auto mt-4 block border-0 bg-transparent text-xs font-extrabold text-error hover:text-error-dark"
                    >
                        End meeting for everyone
                    </button>
                )}
            </div>
        </div>
    );
}

export default LeaveMeetingModal;

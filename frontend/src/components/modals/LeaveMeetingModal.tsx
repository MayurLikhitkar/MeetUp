import { FiArrowLeft, FiPhoneOff } from "react-icons/fi";
import Modal from "../ui/Modal";
import Button from "../templates/Button";

interface LeaveMeetingModalProps {
    isOpen: boolean;
    isHost: boolean;
    isSubmitting: boolean;
    onClose: () => void;
    onLeave: (endForAll: boolean) => void;
}

const LeaveMeetingModal = ({
    isOpen,
    isHost,
    isSubmitting,
    onClose,
    onLeave,
}: LeaveMeetingModalProps) => {
    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Heading out?" icon={FiPhoneOff}>
            <p className="mb-6 text-xs leading-relaxed text-grey">
                You can always come back using the same meeting link.
            </p>
            <div className="flex gap-2.5">
                <Button
                    type="button"
                    size="md"
                    variant="white"
                    onClick={onClose}
                    className="flex-1 border border-cream-dark px-2.5"
                >
                    Stay in meeting
                </Button>
                <Button
                    type="button"
                    size="md"
                    variant="purple"
                    onClick={() => onLeave(false)}
                    disabled={isSubmitting}
                    className="flex-1 px-2.5"
                >
                    Leave meeting <FiArrowLeft />
                </Button>
            </div>
            {isHost && (
                <Button
                    type="button"
                    variant="text"
                    onClick={() => onLeave(true)}
                    disabled={isSubmitting}
                    className="mx-auto mt-6 block p-0 text-xs font-extrabold text-error hover:text-error-dark"
                >
                    End meeting for everyone
                </Button>
            )}
        </Modal>
    );
}

export default LeaveMeetingModal;

import { FiCheck, FiClock, FiX } from "react-icons/fi";
import type { WaitingParticipantInfo } from "../../lib/socket";
import Button from "../templates/Button";
import Modal from "../ui/Modal";

interface WaitingRoomModalProps {
    isOpen: boolean;
    waitingParticipants: WaitingParticipantInfo[];
    onClose: () => void;
    onAdmit: (socketId: string) => void;
    onDeny: (socketId: string) => void;
}

const WaitingRoomModal = ({
    isOpen,
    waitingParticipants,
    onClose,
    onAdmit,
    onDeny,
}: WaitingRoomModalProps) => {
    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Waiting room" icon={FiClock}>
            {waitingParticipants.length === 0 ? (
                <p className="py-4 text-center text-xs text-grey">
                    No one is currently waiting to join.
                </p>
            ) : (
                <div className="space-y-3">
                    {waitingParticipants.map((person) => (
                        <div
                            key={person.socketId}
                            className="flex items-center justify-between gap-3 rounded-lg border border-cream-dark px-3 py-2.5"
                        >
                            <div className="flex min-w-0 items-center gap-2.5">
                                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-lilac text-xs font-extrabold text-purple">
                                    {person.displayName.charAt(0).toUpperCase()}
                                </span>
                                <span className="truncate text-xs font-bold text-ink">
                                    {person.displayName}
                                </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="white"
                                    onClick={() => onDeny(person.socketId)}
                                    className="border border-cream-dark px-2.5 py-1.5 text-xs text-error hover:border-error"
                                >
                                    <FiX /> Deny
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="purple"
                                    onClick={() => onAdmit(person.socketId)}
                                    className="px-2.5 py-1.5 text-xs"
                                >
                                    <FiCheck /> Admit
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </Modal>
    );
};

export default WaitingRoomModal;

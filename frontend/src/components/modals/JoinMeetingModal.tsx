import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FiArrowRight, FiVideo } from "react-icons/fi";
import Modal from "../ui/Modal";
import Button from "../templates/Button";
import Input from "../templates/Input";
import Label from "../templates/Label";
import { FORM_ERROR } from "../../utils/ui";

const joinSchema = z.object({
    code: z.string().trim().min(4, "Enter a valid meeting code").max(24, "Meeting code is too long"),
});

export type JoinMeetingFields = z.infer<typeof joinSchema>;

interface JoinMeetingModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (fields: JoinMeetingFields) => void;
}
const JoinMeetingModal: React.FC<JoinMeetingModalProps> = ({ isOpen, onClose, onSubmit }) => {
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<JoinMeetingFields>({
        resolver: zodResolver(joinSchema),
    });

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Join a meeting" icon={FiVideo}>
            <p className="mb-6 text-xs leading-relaxed text-grey">
                Have a code? Enter it below and we'll take you there.
            </p>
            <form onSubmit={handleSubmit(onSubmit)}>
                <Label label="Meeting code" htmlFor="home-code" />
                <Input
                    id="home-code"
                    placeholder="e.g. HDL-A1B2C3"
                    {...register("code")}
                    autoFocus
                />
                <span className={FORM_ERROR}>{errors.code?.message}</span>
                <Button
                    type="submit"
                    variant="purple"
                    className="w-full"
                    size="md"
                >
                    Continue <FiArrowRight className="ml-1" />
                </Button>
            </form>
        </Modal>
    );
}

export default JoinMeetingModal;

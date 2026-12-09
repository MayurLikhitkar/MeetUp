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
const JoinMeetingModal = ({ isOpen, onClose, onSubmit }: JoinMeetingModalProps) => {
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<JoinMeetingFields>({
        resolver: zodResolver(joinSchema),
    });

    const handleClose = () => {
        reset();
        onClose();
    };

    const handleFormSubmit = (fields: JoinMeetingFields) => {
        onSubmit(fields);
        reset();
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="Join a meeting" icon={FiVideo}>
            <p className="mb-6 text-xs leading-relaxed text-grey">
                Have a code? Enter it below and we'll take you there.
            </p>
            <form onSubmit={handleSubmit(handleFormSubmit)}>
                <Label label="Meeting code" htmlFor="home-code" />
                <Input
                    id="home-code"
                    placeholder="e.g. ABC-DEFG-HIJ"
                    autoCapitalize="characters"
                    style={{ textTransform: "uppercase" }}
                    errorId="home-code-error"
                    hasError={!!errors.code}
                    {...register("code")}
                    autoFocus
                />
                <span id="home-code-error" className={FORM_ERROR}>{errors.code?.message}</span>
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

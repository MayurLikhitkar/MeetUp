import { useState } from "react";
import { FiCheck, FiSettings } from "react-icons/fi";
import type { MeetingSettings } from "../../types/meeting";
import Modal from "../ui/Modal";
import Button from "../templates/Button";
import Input from "../templates/Input";
import Label from "../templates/Label";

const SETTING_ITEMS: Array<{
    key: keyof MeetingSettings;
    label: string;
    hint: string;
}> = [
        {
            key: "waitingRoom",
            label: "Waiting room",
            hint: "Review participants before they join",
        },
        {
            key: "allowScreenShare",
            label: "Allow screen sharing",
            hint: "Let people share their screen",
        },
        {
            key: "allowChat",
            label: "Allow meeting chat",
            hint: "Enable messages in the room",
        },
        {
            key: "muteOnEntry",
            label: "Mute on entry",
            hint: "Start new participants on mute",
        },
    ];

interface SettingsModalProps {
    isOpen: boolean;
    initialName: string;
    initialPreferences: MeetingSettings;
    initialGuestParticipantsAllowed: boolean;
    onClose: () => void;
    onSave: (
        displayName: string,
        preferences: MeetingSettings,
        guestParticipantsAllowed: boolean
    ) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({
    isOpen,
    initialName,
    initialPreferences,
    initialGuestParticipantsAllowed,
    onClose,
    onSave,
}) => {
    const [displayName, setDisplayName] = useState(initialName);
    const [preferences, setPreferences] = useState<MeetingSettings>(initialPreferences);
    const [guestParticipantsAllowed, setGuestParticipantsAllowed] = useState<boolean>(
        initialGuestParticipantsAllowed
    );

    const handleSave = () => {
        onSave(displayName, preferences, guestParticipantsAllowed);
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Your preferences" icon={FiSettings}>
            <p className="mb-6 text-xs leading-relaxed text-grey">
                Make your Huddle space feel like yours.
            </p>

            <div>
                <Label label="Your display name" htmlFor="display-name" />
                <Input
                    id="display-name"
                    value={displayName}
                    maxLength={100}
                    onChange={(e) => setDisplayName(e.target.value)}
                />

                <span className="mb-1 mt-6 block text-[10px] font-extrabold tracking-widest text-grey-light">
                    DEFAULT MEETING SETTINGS
                </span>
                <label
                    htmlFor="setting-guestParticipantsAllowed"
                    className="relative flex cursor-pointer items-center justify-between border-b border-cream-dark py-3"
                >
                    <span>
                        <strong className="block text-xs text-ink">
                            Allow guest participants
                        </strong>
                        <small className="mt-0.5 block text-[11px] text-grey-light">
                            Let people join via link without signing in
                        </small>
                    </span>
                    <span className="relative">
                        <Input
                            id="setting-guestParticipantsAllowed"
                            type="checkbox"
                            checked={guestParticipantsAllowed}
                            onChange={(e) => setGuestParticipantsAllowed(e.target.checked)}
                            className="peer absolute right-0 z-10 h-5 w-8 cursor-pointer opacity-0"
                        />
                        <span className="relative block h-5 w-8 rounded-full bg-gray transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform after:content-[''] peer-checked:bg-purple peer-checked:after:translate-x-3" />
                    </span>
                </label>

                {SETTING_ITEMS.map((item) => (
                    <label
                        key={item.key}
                        htmlFor={`setting-${item.key}`}
                        className="relative flex cursor-pointer items-center justify-between border-b border-cream-dark py-3"
                    >
                        <span>
                            <strong className="block text-xs text-ink">
                                {item.label}
                            </strong>
                            <small className="mt-0.5 block text-[11px] text-grey-light">
                                {item.hint}
                            </small>
                        </span>
                        <span className="relative">
                            <Input
                                id={`setting-${item.key}`}
                                type="checkbox"
                                checked={preferences[item.key]}
                                onChange={(e) =>
                                    setPreferences((p) => ({
                                        ...p,
                                        [item.key]: e.target.checked,
                                    }))
                                }
                                className="peer absolute right-0 z-10 h-5 w-8 cursor-pointer opacity-0"
                            />
                            <span className="relative block h-5 w-8 rounded-full bg-gray transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform after:content-[''] peer-checked:bg-purple peer-checked:after:translate-x-3" />
                        </span>
                    </label>
                ))}

                <Button
                    type="button"
                    variant="purple"
                    onClick={handleSave}
                    className="mt-4 w-full"
                >
                    Save preferences <FiCheck className="ml-1" />
                </Button>
            </div>
        </Modal>
    );
};

export default SettingsModal;

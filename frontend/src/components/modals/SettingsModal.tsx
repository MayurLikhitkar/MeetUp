import { useState } from "react";
import { FiCheck, FiSettings, FiX } from "react-icons/fi";
import type { MeetingSettings } from "../../types/meeting";
import {
    BTN_PURPLE,
    CLOSE_BTN,
    DIALOG,
    DIALOG_ICON,
    DIALOG_SUB,
    DIALOG_TITLE,
    INPUT,
    LABEL,
    MODAL_BACKDROP,
} from "../../utils/ui";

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
    onClose: () => void;
    onSave: (displayName: string, preferences: MeetingSettings) => void;
}

export function SettingsModal({
    isOpen,
    initialName,
    initialPreferences,
    onClose,
    onSave,
}: SettingsModalProps) {
    const [displayName, setDisplayName] = useState(initialName);
    const [preferences, setPreferences] = useState<MeetingSettings>(initialPreferences);

    if (!isOpen) return null;

    const handleSave = () => {
        onSave(displayName, preferences);
    };

    return (
        <div
            className={MODAL_BACKDROP}
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className={DIALOG} role="dialog" aria-modal="true" aria-labelledby="settings-dialog-title">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className={CLOSE_BTN}
                >
                    <FiX />
                </button>
                <span className={DIALOG_ICON}>
                    <FiSettings />
                </span>
                <h2 id="settings-dialog-title" className={DIALOG_TITLE}>
                    Your preferences
                </h2>
                <p className={DIALOG_SUB}>
                    Make your Huddle space feel like yours.
                </p>

                <div>
                    <label htmlFor="display-name" className={LABEL}>
                        Your display name
                    </label>
                    <input
                        id="display-name"
                        value={displayName}
                        maxLength={100}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className={INPUT}
                    />

                    <span className="mb-1 mt-6 block text-[10px] font-extrabold tracking-widest text-grey-light">
                        DEFAULT MEETING SETTINGS
                    </span>
                    {SETTING_ITEMS.map((item) => (
                        <label
                            key={item.key}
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
                                <input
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

                    <button
                        type="button"
                        onClick={handleSave}
                        className={`${BTN_PURPLE} mt-4 flex min-h-12 w-full`}
                    >
                        Save preferences <FiCheck />
                    </button>
                </div>
            </div>
        </div>
    );
}

export default SettingsModal;

import {
    FiInfo,
    FiMessageSquare,
    FiMic,
    FiMicOff,
    FiMonitor,
    FiPhoneOff,
    FiUsers,
    FiVideo,
    FiVideoOff,
} from "react-icons/fi";
import Button from "../templates/Button";

const TOOLBAR_BTN =
    "flex h-11 min-w-10 flex-col items-center justify-center gap-1 rounded-lg border border-grey-dark bg-ink text-base text-white transition-colors hover:bg-grey-dark md:h-13 md:min-w-15 md:text-lg";

interface RoomControlsProps {
    title: string;
    micOn: boolean;
    cameraOn: boolean;
    sharing: boolean;
    panel: "chat" | "people" | "info" | null;
    isDemo: boolean;
    participantCount?: number;
    waitingCount?: number;
    unreadChatCount?: number;
    onToggleMic: () => void;
    onToggleCamera: () => void;
    onToggleSharing: () => void;
    onOpenLeaveModal: () => void;
    onTogglePanel: (panel: "chat" | "people" | "info") => void;
}

const RoomControls = ({
    title,
    micOn,
    cameraOn,
    sharing,
    panel,
    isDemo,
    participantCount = 1,
    waitingCount = 0,
    unreadChatCount = 0,
    onToggleMic,
    onToggleCamera,
    onToggleSharing,
    onOpenLeaveModal,
    onTogglePanel,
}: RoomControlsProps) => {
    return (
        <footer className="grid h-18 shrink-0 grid-cols-[1fr_auto] items-center border-t border-grey-dark bg-ink px-2.5 xs:grid-cols-[1fr_auto_1fr] md:h-20 md:px-6">
            <div className="hidden items-center gap-3 text-xs text-gray xs:flex">
                <span>
                    {new Date().toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                    })}
                </span>
                <span className="hidden h-4 border-l border-grey-dark md:block" />
                <span className="hidden max-w-40 overflow-hidden text-ellipsis whitespace-nowrap md:block">
                    {title}
                </span>
            </div>

            <div className="flex items-center gap-1.5 md:gap-2.5">
                <Button
                    type="button"
                    variant="transparent"
                    size="sm"
                    onClick={onToggleMic}
                    title={micOn ? "Mute microphone" : "Unmute microphone"}
                    className={`${TOOLBAR_BTN} ${
                        !micOn ? "border-error bg-error-dark/50 text-error-light" : ""
                    }`}
                >
                    {micOn ? <FiMic /> : <FiMicOff />}
                    <span className="hidden text-[10px] md:block">
                        {micOn ? "Mute" : "Unmute"}
                    </span>
                </Button>

                <Button
                    type="button"
                    variant="transparent"
                    size="sm"
                    onClick={onToggleCamera}
                    title={cameraOn ? "Turn camera off" : "Turn camera on"}
                    className={`${TOOLBAR_BTN} ${
                        !cameraOn ? "border-error bg-error-dark/50 text-error-light" : ""
                    }`}
                >
                    {cameraOn ? <FiVideo /> : <FiVideoOff />}
                    <span className="hidden text-[10px] md:block">Camera</span>
                </Button>

                <Button
                    type="button"
                    variant="transparent"
                    size="sm"
                    onClick={onToggleSharing}
                    title="Toggle screen sharing"
                    className={`${TOOLBAR_BTN} ${
                        sharing ? "border-purple-light bg-purple-dark text-lilac" : ""
                    }`}
                >
                    <FiMonitor />
                    <span className="hidden text-[10px] md:block">
                        {sharing ? "Sharing" : "Share"}
                    </span>
                </Button>

                <Button
                    type="button"
                    variant="error"
                    size="sm"
                    onClick={onOpenLeaveModal}
                    className={`${TOOLBAR_BTN} min-w-11 border-error bg-error text-white hover:bg-error-dark md:min-w-16`}
                >
                    <FiPhoneOff />
                    <span className="hidden text-[10px] md:block">Leave</span>
                </Button>
            </div>

            <div className="flex items-center gap-0 justify-self-end md:gap-2">
                <Button
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={() => onTogglePanel("people")}
                    title="People"
                    className={`relative grid size-8 place-items-center rounded-lg border-0 p-0 text-sm md:size-9 md:text-base ${
                        panel === "people"
                            ? "bg-purple-dark text-lilac"
                            : "bg-transparent text-gray hover:bg-purple-dark/60 hover:text-lilac"
                    }`}
                >
                    <FiUsers />
                    <span className="absolute -top-1 right-0 grid size-3.5 place-items-center rounded-full bg-purple text-[9px] text-white">
                        {isDemo ? 4 : participantCount}
                    </span>
                    {!isDemo && waitingCount > 0 && (
                        <span
                            title={`${waitingCount} waiting for admission`}
                            className="absolute -bottom-1 right-0 grid size-3.5 place-items-center rounded-full bg-error text-[9px] text-white"
                        >
                            {waitingCount}
                        </span>
                    )}
                </Button>

                <Button
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={() => onTogglePanel("chat")}
                    title="Chat"
                    className={`relative grid size-8 place-items-center rounded-lg border-0 p-0 text-sm md:size-9 md:text-base ${
                        panel === "chat"
                            ? "bg-purple-dark text-lilac"
                            : "bg-transparent text-gray hover:bg-purple-dark/60 hover:text-lilac"
                    }`}
                >
                    <FiMessageSquare />
                    {unreadChatCount > 0 && (
                        <span className="absolute -top-1 right-0 grid size-3.5 place-items-center rounded-full bg-purple text-[9px] text-white">
                            {unreadChatCount > 9 ? "9+" : unreadChatCount}
                        </span>
                    )}
                </Button>

                <Button
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={() => onTogglePanel("info")}
                    title="Meeting details"
                    className={`relative grid size-8 place-items-center rounded-lg border-0 p-0 text-sm md:size-9 md:text-base ${
                        panel === "info"
                            ? "bg-purple-dark text-lilac"
                            : "bg-transparent text-gray hover:bg-purple-dark/60 hover:text-lilac"
                    }`}
                >
                    <FiInfo />
                </Button>
            </div>
        </footer>
    );
}

export default RoomControls;

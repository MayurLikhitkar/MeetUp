import { Link } from "react-router-dom";
import { FiArrowUpRight, FiCalendar, FiGrid, FiHelpCircle, FiLink, FiLogOut, FiMoreHorizontal, FiSettings, FiX } from "react-icons/fi";
import Logo from "../common/Logo";
import Button from "../templates/Button";

const SIDEBAR_LINK =
    "flex h-10 w-full items-center gap-3.5 rounded-lg border-0 bg-transparent px-3.5 text-left text-xs font-bold text-grey transition-colors hover:bg-lilac hover:text-purple [&>svg]:shrink-0 [&>svg]:text-base";

interface DashboardSidebarProps {
    isOpen: boolean;
    activeTab: "all" | "upcoming" | "past";
    upcomingCount: number;
    displayName: string;
    userEmail?: string;
    onClose: () => void;
    onSelectTab: (tab: "all" | "upcoming" | "past") => void;
    onOpenJoin: () => void;
    onOpenSettings: () => void;
    onLogout?: () => void;
}

export function DashboardSidebar({
    isOpen,
    upcomingCount,
    displayName,
    userEmail,
    onClose,
    onSelectTab,
    onOpenJoin,
    onOpenSettings,
    onLogout,
}: DashboardSidebarProps) {
    return (
        <aside
            className={`fixed inset-y-0 left-0 z-30 flex w-60 shrink-0 flex-col bg-white px-4 pb-4 pt-8 shadow-xl transition-transform duration-200 md:static md:z-auto md:min-h-screen md:w-56 md:border-r md:border-cream-dark md:shadow-none xl:w-60 ${
                isOpen ? "translate-x-0" : "-translate-x-full"
            } md:translate-x-0`}
        >
            <div className="flex items-center justify-between px-3.5 pb-11">
                <Logo />
                <Button
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={onClose}
                    aria-label="Close navigation"
                    className="p-0 text-lg text-grey md:hidden"
                >
                    <FiX />
                </Button>
            </div>

            <div className="mx-3.5 mb-3 text-[10px] font-extrabold tracking-widest text-grey-light">
                WORKSPACE
            </div>
            <nav className="flex flex-col gap-1">
                <a
                    href="/dashboard"
                    onClick={(e) => {
                        e.preventDefault();
                        onSelectTab("all");
                    }}
                    className={`${SIDEBAR_LINK} bg-lilac text-purple`}
                >
                    <FiGrid /> Overview
                </a>
                <Button
                    type="button"
                    variant="text"
                    onClick={() => onSelectTab("upcoming")}
                    className={`${SIDEBAR_LINK} justify-start font-bold`}
                >
                    <FiCalendar /> My meetings{" "}
                    <span className="ml-auto rounded-md bg-lilac px-1.5 py-0.5 text-[10px] text-purple">
                        {upcomingCount}
                    </span>
                </Button>
                <Button
                    type="button"
                    variant="text"
                    onClick={onOpenJoin}
                    className={`${SIDEBAR_LINK} justify-start font-bold`}
                >
                    <FiLink /> Join a meeting
                </Button>
            </nav>

            <div className="mx-3.5 mb-3 mt-9 text-[10px] font-extrabold tracking-widest text-grey-light">
                PREFERENCES
            </div>
            <nav className="flex flex-col gap-1">
                <Button
                    type="button"
                    variant="text"
                    onClick={onOpenSettings}
                    className={`${SIDEBAR_LINK} justify-start font-bold`}
                >
                    <FiSettings /> Settings
                </Button>
                <a href="mailto:hello@huddle.example" className={SIDEBAR_LINK}>
                    <FiHelpCircle /> Help & support
                </a>
            </nav>

            <div className="mt-auto">
                <div className="relative mx-1 mb-5 overflow-hidden rounded-xl bg-lilac px-4 py-4">
                    <span className="mb-4 block text-3xl leading-none text-purple-light">
                        ✳
                    </span>
                    <strong className="text-xs text-ink">Better together.</strong>
                    <p className="mb-4 mt-1.5 text-xs leading-relaxed text-grey-dark">
                        Your next great conversation is just one click away.
                    </p>
                    <Button
                        type="button"
                        variant="text"
                        size="sm"
                        onClick={onOpenJoin}
                        className="flex items-center gap-1 p-0 text-xs font-extrabold text-purple"
                    >
                        Invite someone <FiArrowUpRight />
                    </Button>
                </div>

                {onLogout ? (
                    <Button
                        type="button"
                        variant="text"
                        onClick={onLogout}
                        className={`${SIDEBAR_LINK} mb-3 justify-start font-bold text-error hover:bg-error-light/15 hover:text-error-dark`}
                    >
                        <FiLogOut /> Log out
                    </Button>
                ) : (
                    <Link to="/" className={`${SIDEBAR_LINK} mb-3`}>
                        <FiLogOut /> Back to home
                    </Link>
                )}

                <Button
                    type="button"
                    variant="text"
                    onClick={onOpenSettings}
                    className="flex w-full items-center justify-start gap-2.5 rounded-none border-0 border-t border-cream-dark bg-white px-1.5 pt-4 text-left"
                >
                    <span className="grid size-9 place-items-center rounded-full bg-lilac text-xs font-extrabold text-purple">
                        {displayName.charAt(0).toUpperCase()}
                    </span>
                    <span>
                        <strong className="block text-xs text-ink">{displayName}</strong>
                        <small className="mt-0.5 block truncate text-[10px] text-grey-light">
                            {userEmail || "Personal workspace"}
                        </small>
                    </span>
                    <FiMoreHorizontal className="ml-auto text-grey-light" />
                </Button>
            </div>
        </aside>
    );
}

export default DashboardSidebar;

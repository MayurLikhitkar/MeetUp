import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    FiArrowRight, FiArrowUpRight, FiCheck, FiChevronDown, FiMenu, FiMessageSquare, FiMic, FiMonitor, FiMoreHorizontal, FiPhoneOff, FiShield, FiUsers, FiVideo, FiX,
    FiZap,
} from "react-icons/fi";
import { MdGroups2, MdStar } from "react-icons/md";
import { twMerge } from "tailwind-merge";
import Logo from "../components/common/Logo";
import Button from "../components/templates/Button";
import JoinMeetingModal, { type JoinMeetingFields } from "../components/modals/JoinMeetingModal";
import useAuth from "../context/useAuth";
import { AVATAR, KICKER, PAGE } from "../utils/ui";
import { faces } from "../utils/content";
import LogoImage from "../assets/images/logo.png"

const NOTE =
    "absolute z-20 flex items-center gap-3 rounded-xl border border-cream-dark bg-white px-2.5 py-2 shadow-xl md:px-4 md:py-3";
const NOTE_TEXT = "block text-[10px] md:text-xs";
const NOTE_SUB = "mt-1 block text-[9px] text-grey-light md:text-[10px]";
const MOCK_TILE = "relative overflow-hidden rounded-lg bg-grey-dark";
const TILE_LABEL =
    "absolute bottom-2 left-2.5 flex items-center gap-1.5 rounded bg-ink/50 px-2 py-1 text-[10px] text-white";
const MOCK_CTRL = "grid size-7 place-items-center rounded-md bg-grey-dark text-xs";

const FEATURES = [
    {
        icon: <FiVideo />,
        tone: "bg-purple-light/10 text-purple",
        title: "Meet in a click",
        desc: "Start a room in seconds. No complicated setup, just you and your people.",
        index: "01 /",
    },
    {
        icon: <FiUsers />,
        tone: "bg-warn-light/25 text-warn",
        title: "Feel closer, anywhere",
        desc: "Turn distance into connection with a space that feels like being there.",
        index: "02 /",
    },
    {
        icon: <FiShield />,
        tone: "bg-success-light/20 text-success",
        title: "Your space, your way",
        desc: "Stay in control with meeting settings made to work the way you do.",
        index: "03 /",
    },
];

const CALL_CAPABILITIES = [
    { icon: <FiZap />, label: "Sub-second WebRTC rooms" },
    { icon: <FiMonitor />, label: "1-click screen & tab share" },
    { icon: <FiShield />, label: "Encrypted peer-to-peer calls" },
    { icon: <FiMessageSquare />, label: "Real-time room chat & reactions" },
];

const Home = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const [joinOpen, setJoinOpen] = useState(false);

    const handleJoin = async ({ code }: JoinMeetingFields) => {
        await navigate(`/lobby/${encodeURIComponent(code.trim().toUpperCase())}`);
    };

    return (
        <main className="relative overflow-hidden bg-cream-light text-ink">
            <header className={twMerge("relative z-3 flex items-center justify-between", PAGE)}>
                <Logo />
                <nav
                    aria-label="Main navigation"
                    className={`${menuOpen ? "flex" : "hidden"
                        } absolute inset-x-0 top-18 flex-col items-stretch rounded-xl bg-white p-4 lg:static lg:flex lg:flex-row lg:items-center lg:rounded-none lg:bg-transparent lg:shadow-none lg:gap-10`}
                >
                    <a
                        href="#features"
                        onClick={() => setMenuOpen(false)}
                        className="p-3 text-sm font-semibold text-grey transition-colors hover:text-purple lg:p-0"
                    >
                        Why Huddle
                    </a>
                    <a
                        href="#how-it-works"
                        onClick={() => setMenuOpen(false)}
                        className="p-3 text-sm font-semibold text-grey transition-colors hover:text-purple lg:p-0"
                    >
                        How it works
                    </a>
                    {user && (
                        <Link
                            to="/dashboard"
                            onClick={() => setMenuOpen(false)}
                            className="p-3 text-sm font-semibold text-grey transition-colors hover:text-purple lg:p-0"
                        >
                            Your meetings
                        </Link>
                    )}
                </nav>
                <div className="flex items-center gap-4">
                    <Button size="md" onClick={() => navigate(user ? "/dashboard" : "/login")} className="hidden md:block">
                        {user ? "Dashboard" : "Log in"}
                    </Button>
                    <Button
                        variant="black"
                        onClick={() => navigate(user ? "/dashboard" : "/signup")}
                        size="md"
                    >
                        Get started <FiArrowUpRight />
                    </Button>
                    <Button
                        variant="text"
                        onClick={() => setMenuOpen(!menuOpen)}
                        aria-label="Toggle menu"
                        className="text-2xl p-0 text-ink lg:hidden"
                    >
                        {menuOpen ? <FiX /> : <FiMenu />}
                    </Button>
                </div>
            </header>

            <section
                className={twMerge(
                    "relative z-1 grid grid-cols-1 lg:min-h-[90vh] lg:grid-cols-[51%_49%] lg:items-center",
                    PAGE
                )}
            >
                <div className="lg:max-w-[50vw] space-y-6">
                    <div className="inline-flex items-center gap-2 rounded-full border border-purple/20 bg-lilac px-3 py-2 text-xs font-bold tracking-widest text-purple">
                        <MdGroups2 className="text-lg" /> THE BETTER WAY TO MEET ONLINE
                    </div>
                    <h1 className="font-display text-5xl font-bold lg:leading-18 tracking-tight text-ink md:text-7xl">
                        Good things
                        <br />
                        happen when
                        <br />
                        <span className="text-purple">we connect</span>.
                    </h1>
                    <p className="text-sm text-grey md:text-base">
                        A little less awkward, a lot more together. Bring your people <br />
                        into one easy space to talk, create, and make things happen.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 md:flex-nowrap">
                        <Button size="lg" onClick={() => navigate("/dashboard")}>
                            Start a meeting <FiArrowUpRight />
                        </Button>
                        <Button variant="white" size="lg" onClick={() => setJoinOpen(true)}>
                            Join a meeting <FiArrowRight />
                        </Button>
                    </div>
                    <div className="flex items-center gap-5 text-[12px] text-grey md:mt-10">
                        <div className="flex pl-1">
                            <img src={faces.ava} alt="" className={AVATAR} />
                            <img src={faces.james} alt="" className={AVATAR} />
                            <img src={faces.maya} alt="" className={AVATAR} />
                            <span className={`${AVATAR} bg-lilac text-[9px] font-extrabold text-purple`}>
                                +2k
                            </span>
                        </div>
                        <div>
                            <div className="flex">
                                <MdStar className="text-warn" />
                                <MdStar className="text-warn" />
                                <MdStar className="text-warn" />
                                <MdStar className="text-warn" />
                                <MdStar className="text-warn" />
                            </div>
                            <span>Better conversations start here</span>
                        </div>
                    </div>
                </div>

                <div
                    className="relative mx-auto flex h-100 items-center justify-center md:h-128 lg:h-149 lg:max-w-none"
                    aria-label="Preview of a Huddle video meeting"
                >
                    <div className="absolute top-0 size-90 translate-x-0 rounded-full border border-purple/20 md:left-0 md:size-140 md:-translate-x-11" />
                    <div className="absolute top-11 size-70 translate-x-0 rounded-full border border-purple/20 md:left-17 md:top-15 md:size-110 md:-translate-x-13" />

                    <div
                        className={`${NOTE} -right-2 top-0 rotate-[4deg] xs:right-0 md:-right-2 md:top-12 lg:-right-1 xl:-right-2`}
                    >
                        <span className="grid size-8 place-items-center rounded-lg bg-lilac text-sm text-purple">
                            <FiUsers />
                        </span>
                        <span>
                            <strong className={NOTE_TEXT}>More than a meeting</strong>
                            <small className={NOTE_SUB}>A space to feel connected</small>
                        </span>
                    </div>

                    <div className="relative z-1 max-w-120 -rotate-2 scale-[0.94] rounded-[17px] bg-ink p-2 xs:scale-100 md:max-w-125 md:p-4 lg:max-w-130 space-y-4">
                        <div className="flex items-center justify-between px-1 pb-[2] text-[10px] text-white">
                            <span className="flex items-center gap-2 text-cream">
                                <span className="size-2 rounded-full bg-success" /> Live meeting
                            </span>
                            <span className="flex items-center gap-1 text-gray">
                                Monday catch-up <FiChevronDown />
                            </span>
                            <FiMoreHorizontal className="text-xs" />
                        </div>
                        <div className="grid h-55 grid-cols-[1.08fr_0.92fr] grid-rows-2 gap-2 md:h-70">
                            <div className={`${MOCK_TILE} row-span-2`}>
                                <img
                                    src={faces.ava}
                                    alt="A participant on a video call"
                                    className="h-full w-full object-cover object-[center_25%]"
                                />
                                <span className={TILE_LABEL}>
                                    Ava Chen <FiMic />
                                </span>
                            </div>
                            <div className={MOCK_TILE}>
                                <img
                                    src={faces.james}
                                    alt="A participant on a video call"
                                    className="h-full w-full object-cover object-[center_36%]"
                                />
                                <span className={TILE_LABEL}>
                                    James <FiMic />
                                </span>
                            </div>
                            <div className={MOCK_TILE}>
                                <img
                                    src={faces.maya}
                                    alt="A participant on a video call"
                                    className="h-full w-full object-cover object-[center_36%]"
                                />
                                <span className={TILE_LABEL}>
                                    Maya <FiMic />
                                </span>
                            </div>
                        </div>
                        <div className="flex items-center justify-between text-[9px] text-gray">
                            <span>
                                09:41 <span className="mx-1">|</span> Monday catch-up
                            </span>
                            <div className="flex items-center gap-1">
                                <span className={MOCK_CTRL}>
                                    <FiMic />
                                </span>
                                <span className={MOCK_CTRL}>
                                    <FiVideo />
                                </span>
                                <span className={MOCK_CTRL}>
                                    <FiMoreHorizontal />
                                </span>
                                <span className={`${MOCK_CTRL} bg-error`}>
                                    <FiPhoneOff />
                                </span>
                            </div>
                            <span className="flex items-center gap-2">
                                <FiUsers /> 3
                            </span>
                        </div>
                    </div>

                    <div className={`${NOTE} bottom-0 left-0 rotate-[5deg] md:bottom-10 md:-left-6`}>
                        <span className="grid size-8 place-items-center rounded-full bg-success-light/20 text-success">
                            <FiCheck />
                        </span>
                        <span>
                            <strong className={NOTE_TEXT}>You're all set!</strong>
                            <small className={NOTE_SUB}>Great conversations ahead</small>
                        </span>
                    </div>
                </div>
            </section>

            <section className={twMerge("py-10", PAGE)}>
                <div className="relative overflow-hidden rounded-2xl bg-purple text-white px-6 py-8 md:px-20 md:py-14 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="relative z-10">
                        <span className={`${KICKER} text-lilac`}>BUILT FOR</span>
                        <h2 className="mt-3.5 font-display text-4xl leading-tight tracking-tighter sm:text-4xl">
                            Real-time connection
                        </h2>
                    </div>
                    <div className="relative z-10 grid xs:grid-cols-2 gap-x-10 gap-y-5">
                        {CALL_CAPABILITIES.map(({ icon, label }) => (
                            <div
                                key={label}
                                className="flex items-center gap-3 border-l-2 border-purple/40 pl-3 sm:border-l-0 sm:pl-0 sm:first:pl-0"
                            >
                                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-cream-dark text-sm text-purple shadow-lg shadow-purple/30">
                                    {icon}
                                </span>
                                <span className="text-xs font-semibold sm:text-sm">{label}</span>
                            </div>
                        ))}
                    </div>
                    <img alt="" src={LogoImage} className="z-0 pointer-events-none absolute top-0 xs:left-1/2 md:left-130 lg:left-100 w-70 lg:w-50 select-none opacity-50" />
                </div>
            </section>

            <section id="features" className={twMerge("py-18 md:pb-30 md:pt-28 space-y-6", PAGE)}>
                <div className="lg:flex lg:items-center lg:justify-between lg:gap-12">
                    <div>
                        <span className={KICKER}>WHY HUDDLE?</span>
                        <h2 className="font-display text-5xl mt-3 tracking-tight">
                            Everything you need.
                            <br />
                            <em className="not-italic text-purple">Nothing you don’t.</em>
                        </h2>
                    </div>
                    <p className="max-w-85 text-sm text-grey">
                        Simple enough to just show up. Thoughtful enough to make every conversation count.
                    </p>
                </div>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    {FEATURES.map((card) => (
                        <div
                            key={card.title}
                            className="relative rounded-xl border space-y-3 border-grey-light/30 bg-white p-7 lg:min-h-50"
                        >
                            <span className={`grid size-12 place-items-center rounded-lg text-xl ${card.tone}`}>
                                {card.icon}
                            </span>
                            <h3 className="font-display text-xl">{card.title}</h3>
                            <p className="m-0 max-w-70 text-sm text-grey">{card.desc}</p>
                            <span className="absolute right-6 top-7 text-xs text-grey">{card.index}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section
                id="how-it-works" className={twMerge("py-10", PAGE)}>
                <div className="relative overflow-hidden rounded-2xl bg-purple p-9 text-white flex flex-col md:flex-row gap-5 md:items-center md:justify-between md:px-20 md:py-14">
                    <div>
                        <span className={`${KICKER} text-lilac`}>LET'S GET TOGETHER</span>
                        <h2 className="mt-3.5 font-display text-4xl leading-tight tracking-tighter sm:text-5xl">
                            Better meetings
                            <br />
                            start <em className="not-italic text-lilac">here.</em>
                        </h2>
                    </div>
                    <div>
                        <Button size="lg" variant="lilac" onClick={() => navigate("/dashboard")} >
                            Make your space <FiArrowUpRight />
                        </Button>
                    </div>
                    <img alt="" src={LogoImage} className="pointer-events-none absolute top-0 right-0 sm:right-10 md:right-1/4 w-80 select-none opacity-50" />
                </div>
            </section>

            <footer
                className={`flex min-h-28 flex-wrap items-center justify-between gap-5 py-6 lg:min-h-36 lg:py-0 ${PAGE}`}
            >
                <Logo />
                <span className="order-3 w-full text-xs text-grey-light lg:order-0 lg:w-auto">
                    Good conversations, made simple. © {new Date().getFullYear()} Huddle
                </span>
                <a href="mailto:hello@huddle.example" className="flex items-center gap-1.5 text-xs font-bold">
                    Say hello <FiArrowUpRight />
                </a>
            </footer>

            <JoinMeetingModal
                isOpen={joinOpen}
                onClose={() => setJoinOpen(false)}
                onSubmit={handleJoin}
            />
        </main>
    );
};

export default Home;

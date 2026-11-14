import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
    FiArrowRight,
    FiArrowUpRight,
    FiCheck,
    FiChevronDown,
    FiMenu,
    FiMic,
    FiMoreHorizontal,
    FiPhoneOff,
    FiShield,
    FiUsers,
    FiVideo,
    FiX,
} from "react-icons/fi";
import {
    AVATAR,
    BTN_LARGE,
    BTN_OUTLINE,
    BTN_PURPLE,
    BTN_WHITE,
    CLOSE_BTN,
    DIALOG,
    DIALOG_ICON,
    DIALOG_SUB,
    DIALOG_TITLE,
    FORM_ERROR,
    INPUT,
    KICKER,
    LABEL,
    MODAL_BACKDROP,
    PAGE,
} from "../utils/ui";
import Button from "../components/templates/Button";
import { MdGroups2 } from "react-icons/md";

const faces = {
    ava: "https://images.pexels.com/photos/7550900/pexels-photo-7550900.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=850&h=1000",
    maya: "https://images.pexels.com/photos/7651651/pexels-photo-7651651.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=700&h=800",
    james: "https://images.pexels.com/photos/7108190/pexels-photo-7108190.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=700&h=800",
    zoe: "https://images.pexels.com/photos/6076115/pexels-photo-6076115.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=700&h=800",
};

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
    return (
        <Link
            to="/"
            aria-label="Huddle home"
            className={`inline-flex items-center gap-[9px] font-display font-extrabold leading-none tracking-[-2px] ${light ? "text-white" : "text-[#22202f]"
                } ${compact ? "text-[20px] md:text-[23px]" : "text-[25px] md:text-[27px]"}`}
        >
            <span
                className={`relative grid -rotate-[13deg] grid-cols-2 grid-rows-2 gap-[3px] ${compact ? "size-[23px] md:size-[26px]" : "size-[25px] md:size-[29px]"
                    }`}
            >
                <span className="rounded bg-[#7656e7]" />
                <span className="rounded-[5px] rounded-bl-[1px] bg-[#967cf1]" />
                <span className="rounded-[5px] rounded-tr-[1px] bg-[#9e87f2]" />
                <span className="rounded bg-[#6544d8]" />
            </span>
            <span>
                huddle<span className="text-purple">.</span>
            </span>
        </Link>
    );
}

const joinSchema = z.object({
    code: z.string().trim().min(4, "Enter a valid meeting code").max(24, "Meeting code is too long"),
});
type JoinFields = z.infer<typeof joinSchema>;

const NOTE =
    "absolute z-[2] flex items-center gap-[11px] rounded-xl border border-[#f2f0f6] bg-white px-[10px] py-2 shadow-[0_14px_35px_rgba(44,35,76,0.13)] md:px-4 md:py-3";
const NOTE_TEXT = "block text-[9px] md:text-[11px]";
const NOTE_SUB = "mt-[3px] block text-[8px] md:text-[9px] text-[#9894a3]";
const MOCK_TILE = "relative overflow-hidden rounded-[9px] bg-[#504656]";
const TILE_LABEL =
    "absolute bottom-[9px] left-[10px] flex items-center gap-[6px] rounded bg-[#131117]/50 px-[7px] py-[5px] text-[9px] text-white";
const MOCK_CTRL = "grid size-[27px] place-items-center rounded-[7px] bg-[#46434e] text-[12px]";

const Home = () => {
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [joinOpen, setJoinOpen] = useState(false);
    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<JoinFields>({ resolver: zodResolver(joinSchema) });

    const join = ({ code }: JoinFields) => {
        navigate(`/lobby?code=${encodeURIComponent(code.trim().toUpperCase())}`);
    };

    return (
        <main className="relative overflow-hidden bg-cream">

            <header className={`relative z-3 flex items-center justify-between ${PAGE}`}>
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
                    <Link
                        to="/dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="p-3 text-sm font-semibold text-grey transition-colors hover:text-purple lg:p-0"
                    >
                        Your meetings
                    </Link>
                </nav>
                <div className="flex items-center gap-4">
                    <Button size="md" onClick={() => navigate("/dashboard")} className="hidden md:block">
                        Log in
                    </Button>
                    <Button
                        variant="black"
                        onClick={() => navigate("/dashboard")}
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
                className={`relative z-1 grid grid-cols-1 lg:min-h-[90vh] lg:grid-cols-[51%_49%] lg:items-center ${PAGE}`}
            >
                <div className="max-w-[50vw]">
                    <div className="inline-flex items-center gap-2 rounded-full border border-purple/20 bg-lilac px-3 py-2 text-xs font-bold tracking-widest text-purple">
                        <MdGroups2 className="text-lg"/> THE BETTER WAY TO MEET ONLINE
                    </div>
                    <h1 className="font-display text-5xl font-bold lg:leading-18 tracking-tight text-ink md:text-7xl "> 
                        {/* ===========================Done Till Here 14/11/26=========================== */}
                        Good things
                        <br />
                        happen when
                        <br />
                        <span className="text-[#7656e7]">
                            we connect<span className="text-[#252330]">.</span>
                        </span>
                    </h1>
                    <p className="m-0 mb-[29px] max-w-[495px] text-sm leading-[1.8] text-[#777483] md:text-base">
                        A little less awkward, a lot more together. Bring your people into one easy space to talk, create, and make
                        things happen.
                    </p>
                    <div className="flex flex-wrap items-center gap-[13px] md:flex-nowrap">
                        <Link to="/dashboard" className={`${BTN_PURPLE} ${BTN_LARGE} max-xs:min-h-12 max-xs:px-4 max-xs:text-xs`}>
                            Start a meeting <FiArrowUpRight />
                        </Link>
                        <button
                            onClick={() => setJoinOpen(true)}
                            className={`${BTN_OUTLINE} ${BTN_LARGE} max-xs:min-h-12 max-xs:px-4 max-xs:text-xs`}
                        >
                            Join a meeting <FiArrowRight />
                        </button>
                    </div>
                    <div className="mt-[36px] flex items-center gap-[15px] text-[12px] text-[#83808c] md:mt-[52px]">
                        <div className="flex pl-1">
                            <img src={faces.ava} alt="" className={AVATAR} />
                            <img src={faces.james} alt="" className={AVATAR} />
                            <img src={faces.maya} alt="" className={AVATAR} />
                            <span className={`${AVATAR} bg-[#ebe5fd] text-[9px] font-extrabold text-[#6b53c2]`}>+2k</span>
                        </div>
                        <div>
                            <div className="text-[13px] leading-4 tracking-[1px] text-[#f4b85b]">★★★★★</div>
                            <span>Better conversations start here</span>
                        </div>
                    </div>
                </div>

                <div
                    className="relative mx-auto mt-[15px] flex h-[390px] w-full max-w-[630px] items-center justify-center md:mt-[25px] md:h-[510px] lg:mx-0 lg:mt-0 lg:h-[595px] lg:max-w-none"
                    aria-label="Preview of a Huddle video meeting"
                >
                    <div className="absolute left-1/2 top-0 size-[390px] -translate-x-1/2 rounded-full border border-[#977ae5]/[0.14] md:left-0 md:size-[590px] md:translate-x-0" />
                    <div className="absolute left-1/2 top-[45px] size-[300px] -translate-x-1/2 rounded-full border border-[#977ae5]/[0.14] md:left-[65px] md:top-[65px] md:size-[460px] md:translate-x-0" />

                    <div
                        className={`${NOTE} right-[-7px] top-[2px] rotate-[4deg] xs:right-0 md:right-[-6px] md:top-[50px] lg:right-[-5px] xl:right-[-6px]`}
                    >
                        <span className="grid size-[32px] place-items-center rounded-lg bg-[#f0ebff] text-[16px] text-purple">
                            <FiUsers />
                        </span>
                        <span>
                            <strong className={NOTE_TEXT}>More than a meeting</strong>
                            <small className={NOTE_SUB}>A space to feel connected</small>
                        </span>
                    </div>

                    <div className="relative z-[1] h-[310px] w-[92%] max-w-[440px] -rotate-2 scale-[0.94] rounded-[17px] bg-[#24222d] p-[10px] shadow-[0_40px_80px_rgba(42,28,76,0.23),0_10px_24px_rgba(42,28,76,0.1)] xs:scale-100 md:h-[393px] md:max-w-[500px] md:p-[14px] lg:max-w-[520px]">
                        <div className="flex h-[33px] items-center justify-between px-1 pb-[10px] text-[10px] text-white">
                            <span className="flex items-center gap-[6px] text-[#eeedf1]">
                                <span className="size-[6px] rounded-full bg-[#81d6a6] shadow-[0_0_0_3px_rgba(129,214,166,0.15)]" /> Live
                                meeting
                            </span>
                            <span className="flex items-center gap-1 text-[#c5c2cc]">
                                Monday catch-up <FiChevronDown />
                            </span>
                            <FiMoreHorizontal className="text-[17px]" />
                        </div>
                        <div className="grid h-[218px] grid-cols-[1.08fr_0.92fr] grid-rows-2 gap-[7px] md:h-[280px]">
                            <div className={`${MOCK_TILE} row-span-2`}>
                                <img src={faces.ava} alt="A participant on a video call" className="h-full w-full object-cover object-[center_25%]" />
                                <span className={TILE_LABEL}>
                                    Ava Chen <FiMic />
                                </span>
                            </div>
                            <div className={MOCK_TILE}>
                                <img src={faces.james} alt="A participant on a video call" className="h-full w-full object-cover object-[center_36%]" />
                                <span className={TILE_LABEL}>
                                    James <FiMic />
                                </span>
                            </div>
                            <div className={MOCK_TILE}>
                                <img src={faces.maya} alt="A participant on a video call" className="h-full w-full object-cover object-[center_36%]" />
                                <span className={TILE_LABEL}>
                                    Maya <FiMic />
                                </span>
                            </div>
                        </div>
                        <div className="flex h-[44px] items-center justify-between text-[9px] text-[#d8d6dd] md:h-[55px]">
                            <span>
                                09:41 <span className="mx-[5px] text-[#655f6d]">|</span> Monday catch-up
                            </span>
                            <div className="flex items-center gap-[7px]">
                                <span className={MOCK_CTRL}>
                                    <FiMic />
                                </span>
                                <span className={MOCK_CTRL}>
                                    <FiVideo />
                                </span>
                                <span className={MOCK_CTRL}>
                                    <FiMoreHorizontal />
                                </span>
                                <span className={`${MOCK_CTRL} bg-[#e76372]`}>
                                    <FiPhoneOff />
                                </span>
                            </div>
                            <span className="flex items-center gap-[6px]">
                                <FiUsers /> 3
                            </span>
                        </div>
                    </div>

                    <div className={`${NOTE} bottom-0 left-0 rotate-[5deg] md:bottom-[41px] md:left-[-25px]`}>
                        <span className="grid size-[32px] place-items-center rounded-full bg-[#def7ea] text-[#3ca478]">
                            <FiCheck />
                        </span>
                        <span>
                            <strong className={NOTE_TEXT}>You're all set!</strong>
                            <small className={NOTE_SUB}>Great conversations ahead</small>
                        </span>
                    </div>
                    <div className="absolute bottom-[28px] right-[6px] hidden text-[48px] text-[#e7a8a1] md:block">✳</div>
                </div>
            </section>

            <section
                className={`flex flex-col items-center justify-center gap-5 border-y border-[#eae7ec] py-5 lg:min-h-[101px] lg:flex-row lg:justify-between lg:py-0 ${PAGE}`}
            >
                <span className="text-[10px] font-extrabold tracking-[1.5px] text-[#96929e]">MADE FOR EVERY WAY YOU WORK</span>
                <div className="flex flex-wrap items-center justify-center gap-[13px] text-[12px] font-extrabold tracking-[-1px] text-[#aaa7af] xs:gap-[18px] xs:text-[14px] md:gap-[28px] md:text-[19px] xl:gap-[65px]">
                    <span>✳&ensp;clarity</span>
                    <span>◈&ensp;Layers</span>
                    <span>◎&ensp;circooles</span>
                    <span>◐&ensp;Sisyphus</span>
                </div>
            </section>

            <section id="features" className={`py-[75px] md:pb-[125px] md:pt-[115px] ${PAGE}`}>
                <div className="mb-[42px] lg:flex lg:items-end lg:justify-between lg:gap-[50px]">
                    <div>
                        <span className={KICKER}>WHY HUDDLE?</span>
                        <h2 className="mt-[17px] font-display text-[clamp(35px,4vw,54px)] leading-[1.15] tracking-[-2.7px]">
                            Everything you need.
                            <br />
                            <em className="not-italic text-purple">Nothing you don’t.</em>
                        </h2>
                    </div>
                    <p className="m-0 mt-5 max-w-[340px] text-sm leading-[1.8] text-[#827d8a] lg:mb-1.5 lg:mt-0">
                        Simple enough to just show up. Thoughtful enough to make every conversation count.
                    </p>
                </div>
                <div className="grid grid-cols-1 gap-[17px] lg:grid-cols-3">
                    {[
                        {
                            icon: <FiVideo />,
                            tone: "bg-lilac text-[#7959e6]",
                            title: "Meet in a click",
                            desc: "Start a room in seconds. No complicated setup, just you and your people.",
                            index: "01 /",
                        },
                        {
                            icon: <FiUsers />,
                            tone: "bg-[#fff0e8] text-[#e58b64]",
                            title: "Feel closer, anywhere",
                            desc: "Turn distance into connection with a space that feels like being there.",
                            index: "02 /",
                        },
                        {
                            icon: <FiShield />,
                            tone: "bg-[#e7f5ee] text-[#58ad83]",
                            title: "Your space, your way",
                            desc: "Stay in control with meeting settings made to work the way you do.",
                            index: "03 /",
                        },
                    ].map((card) => (
                        <div
                            key={card.title}
                            className="relative min-h-[205px] rounded-[15px] border border-[#efedf1] bg-white p-[29px] lg:min-h-[255px]"
                        >
                            <span className={`grid size-[50px] place-items-center rounded-[13px] text-[21px] ${card.tone}`}>
                                {card.icon}
                            </span>
                            <h3 className="mb-2 mt-6 font-display text-[19px] tracking-[-0.5px]">{card.title}</h3>
                            <p className="m-0 max-w-[280px] text-[13px] leading-[1.7] text-[#898592]">{card.desc}</p>
                            <span className="absolute right-[26px] top-[29px] text-[11px] text-[#aaa5b2]">{card.index}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section
                id="how-it-works"
                className={`relative block min-h-[280px] overflow-hidden rounded-[20px] bg-[#7657e6] p-[35px] text-white lg:flex lg:min-h-[310px] lg:items-center lg:justify-between lg:px-[65px] lg:py-[54px] ${PAGE}`}
            >
                <div>
                    <span className={`${KICKER} text-[#dcd1ff]`}>LET'S GET TOGETHER</span>
                    <h2 className="mt-[14px] font-display text-[clamp(35px,4vw,54px)] leading-[1.15] tracking-[-2.7px]">
                        Better meetings
                        <br />
                        start <em className="not-italic text-[#d6c4ff]">here.</em>
                    </h2>
                </div>
                <Link to="/dashboard" className={`${BTN_WHITE} ${BTN_LARGE} relative z-[1] mt-6 lg:mt-0`}>
                    Make your space <FiArrowUpRight />
                </Link>
                <span className="absolute right-[29%] top-[-122px] text-[370px] leading-none opacity-[0.08]">✳</span>
            </section>

            <footer
                className={`flex min-h-[120px] flex-wrap items-center justify-between gap-5 py-6 lg:min-h-[150px] lg:py-0 ${PAGE}`}
            >
                <Logo />
                <span className="order-3 w-full text-[12px] text-[#9894a0] lg:order-none lg:w-auto">
                    Good conversations, made simple. © {new Date().getFullYear()} Huddle
                </span>
                <a href="mailto:hello@huddle.example" className="flex items-center gap-[6px] text-[12px] font-bold">
                    Say hello <FiArrowUpRight />
                </a>
            </footer>

            {joinOpen && (
                <div
                    className={MODAL_BACKDROP}
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) setJoinOpen(false);
                    }}
                >
                    <div className={DIALOG} role="dialog" aria-modal="true" aria-labelledby="join-heading">
                        <button onClick={() => setJoinOpen(false)} aria-label="Close" className={CLOSE_BTN}>
                            <FiX />
                        </button>
                        <span className={DIALOG_ICON}>
                            <FiVideo />
                        </span>
                        <h2 id="join-heading" className={DIALOG_TITLE}>
                            Join a meeting
                        </h2>
                        <p className={DIALOG_SUB}>Have a code? Enter it below and we’ll take you there.</p>
                        <form onSubmit={handleSubmit(join)}>
                            <label htmlFor="home-code" className={LABEL}>
                                Meeting code
                            </label>
                            <input
                                id="home-code"
                                placeholder="e.g. HDL-A1B2C3"
                                {...register("code")}
                                autoFocus
                                className={INPUT}
                            />
                            <span className={FORM_ERROR}>{errors.code?.message}</span>
                            <button type="submit" className={`${BTN_PURPLE} mt-[14px] flex min-h-12 w-full`}>
                                Continue <FiArrowRight />
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </main>
    );
}

export default Home;
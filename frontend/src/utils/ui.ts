export const PAGE = "mx-auto w-full max-w-[1280px] px-5 md:px-10 py-5";
export const KICKER = "text-[11px] font-extrabold tracking-[2px] text-purple-light";
export const SMALL_KICKER = "text-[10px] font-extrabold tracking-[2px] text-purple-light";

export const BTN_CORE = "items-center justify-center gap-3 whitespace-nowrap rounded-[10px] px-[19px] text-[13px] font-bold transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 [&>svg]:text-[16px]";
export const BTN = `inline-flex min-h-[43px] ${BTN_CORE}`;
export const BTN_PURPLE = `${BTN} bg-purple text-white shadow-[0_8px_17px_rgba(119,87,232,0.17)] hover:bg-purple-dark hover:shadow-[0_12px_22px_rgba(119,87,232,0.22)]`;
export const BTN_DARK = `${BTN} bg-ink text-white hover:bg-grey-dark`;
export const BTN_OUTLINE = `${BTN} border border-cream-dark bg-white text-ink hover:bg-cream-light`;
export const BTN_WHITE = `${BTN} bg-white text-purple`;
export const BTN_LARGE = "min-h-[55px] rounded-[11px] px-6 text-sm";

export const MODAL_BACKDROP = "fixed inset-0 z-40 flex items-center justify-center bg-ink/50 p-5 backdrop-blur-[3px]";
export const DIALOG = "relative max-h-[90vh] w-full max-w-[440px] overflow-auto rounded-[17px] bg-white p-[30px] text-ink shadow-[0_22px_70px_rgba(31,24,49,0.2)]";
export const DIALOG_ICON = "grid size-[42px] place-items-center rounded-[11px] bg-lilac text-[19px] text-purple";
export const DIALOG_TITLE = "mb-1.5 mt-[15px] font-display text-[23px] tracking-[-0.8px]";
export const DIALOG_SUB = "m-0 mb-6 text-[12px] leading-[1.6] text-grey";
export const CLOSE_BTN = "absolute right-5 top-5 grid size-[28px] place-items-center rounded-[7px] border-0 bg-cream-light text-[15px] text-grey-dark";
export const LABEL = "mb-[7px] mt-[13px] block text-[11px] font-extrabold text-ink";
export const INPUT = "w-full rounded-lg border border-cream-dark bg-white px-3 py-[11px] text-[12px] text-ink outline-none placeholder:text-grey-light focus:border-purple-light focus:ring-[3px] focus:ring-lilac";
export const FORM_ERROR = "mt-1 mb-2 block min-h-[14px] text-[11px] text-error";

export const AVATAR = "grid size-[34px] -ml-[5px] place-items-center rounded-full border-[3px] border-cream object-cover";

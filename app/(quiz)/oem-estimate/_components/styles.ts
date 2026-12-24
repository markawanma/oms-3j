// class ร่วมของหน้านี้ (สีจาก --gq-* ของ (quiz)/layout) — ขอบ control ใช้ #8A827C ให้คอนทราสต์ >= 3:1
export const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)]";
export const INPUT = `min-h-12 w-full min-w-0 rounded-xl border border-[#8A827C] bg-white px-3 text-base disabled:bg-[var(--gq-divider)] aria-[invalid=true]:border-[var(--gq-burgundy)] aria-[invalid=true]:border-2 ${FOCUS}`;
export const BTN_PRIMARY = `inline-flex min-h-14 w-full items-center justify-center rounded-full bg-[var(--gq-burgundy)] px-6 text-base font-semibold text-white hover:bg-[var(--gq-burgundy-dark)] aria-busy:cursor-wait ${FOCUS}`;
export const BTN_OUTLINE = `inline-flex min-h-12 w-full items-center justify-center rounded-full border border-[var(--gq-burgundy)] bg-white px-5 text-[15px] font-medium text-[var(--gq-burgundy-dark)] hover:bg-[var(--gq-burgundy-soft)] ${FOCUS}`;
export const BTN_TEXT = `inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium text-[var(--gq-burgundy-dark)] underline underline-offset-4 ${FOCUS}`;
export const LABEL = "block text-[15px] font-semibold";
export const HELP = "text-sm text-[var(--gq-text-muted)]";
export const ERROR = "mt-1 text-sm font-medium text-[var(--gq-burgundy)]";
export const H2 = "font-quiz-serif text-[22px] font-semibold leading-snug";
export const H3 = "font-quiz-serif text-lg font-semibold leading-snug";

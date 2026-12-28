// class ร่วมของหน้า GEM BALANCE (สีจากตัวแปร --gq-* ของ (quiz)/layout · light only · คอลัมน์เดียวกว้าง 560px)
import { STATUS } from "@/lib/gem-balance/copy";
import type { Status } from "@/lib/gem-balance/rank";

/** ขอบของสิ่งที่กดได้ เข้มพอให้แยกจากกรอบตกแต่ง (>= 3:1 บนพื้นขาว) */
export const TAP = "border-[#8F857B] shadow-[0_2px_0_#D8D0C7] cursor-pointer";
export const PICKED = "border-[var(--gq-burgundy)] bg-[var(--gq-burgundy-soft)] ring-2 ring-[var(--gq-burgundy)] cursor-pointer";
export const FOCUS = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#8A6A3A]";
const BTN = `inline-flex min-h-[52px] items-center justify-center rounded-[14px] border-[1.5px] px-5 py-2 text-center font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`;
export const BTN_GO = `${BTN} border-[var(--gq-burgundy)] bg-[var(--gq-burgundy)] text-white hover:bg-[var(--gq-burgundy-dark)]`;
export const BTN_PLAIN = `${BTN} border-[#8F857B] shadow-[0_2px_0_#D8D0C7] bg-white hover:bg-[var(--gq-burgundy-soft)]`;
export const CARD = "grid min-w-0 content-start gap-3 rounded-[18px] border border-[var(--gq-border)] bg-white p-4";
export const CARD_MAIN = "grid min-w-0 content-start gap-3 rounded-[18px] border-2 border-[var(--gq-burgundy)] bg-white p-4";
export const H1 = "font-quiz-serif text-[28px] font-semibold leading-snug outline-none";
export const H2 = "font-quiz-serif text-[22px] font-semibold leading-snug outline-none";
export const H3 = "font-quiz-serif text-lg font-semibold leading-snug";
export const SOFT = "text-[15px] text-[var(--gq-text-muted)]";
export const SMALL = "text-sm text-[var(--gq-text-muted)]";
export const WARN = "rounded-xl bg-[#FFF1DA] px-3.5 py-2.5 text-[#6B4300]";
export const STATUS_TONE: Record<Status, string> = {
  recommended: "bg-[#E4F1E8] text-[#1F5132]",
  suitable: "bg-[#E4F1E8] text-[#1F5132]",
  caution: "bg-[#FFF1DA] text-[#6B4300]",
  not_recommended: "bg-[#F6E7E3] text-[#5C4D49]",
};

export function StatusTag({ status, small }: { status: Status; small?: boolean }) {
  return <span className={`inline-block rounded-full font-semibold ${small ? "px-1.5 py-0.5 text-sm" : "px-3 py-0.5 text-sm"} ${STATUS_TONE[status]}`}>{STATUS[status]}</span>;
}

/** loading / โหลดตัวคำนวณไม่สำเร็จ */
export function EngineState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <div className="grid gap-3 p-4">
      {failed ? (
        <>
          <p role="alert" className={WARN}>โหลดตัวคำนวณไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง</p>
          <button type="button" className={BTN_GO} onClick={onRetry}>ลองใหม่</button>
        </>
      ) : (
        <p role="status" data-loading className={`${SOFT} py-10 text-center motion-safe:animate-pulse`}>กำลังคำนวณ…</p>
      )}
    </div>
  );
}

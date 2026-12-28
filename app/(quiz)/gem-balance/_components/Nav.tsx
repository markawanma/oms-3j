"use client";
// แถบล่าง 3 แท็บ + แท็บย่อยของ "ดูดวง" · สองแบบต้องหน้าตาต่างกันชัด (ล่าง = ไอคอน · ย่อย = เส้นใต้)
import type { KeyboardEvent, ReactNode } from "react";
import { FOCUS } from "./ui";

export type Tab = "fortune" | "cal" | "gems";
export type Sub = "all" | "me" | "year" | "luck";

const ICONS: Record<Tab, ReactNode> = {
  fortune: <path d="M12 3a9 9 0 100 18 9 9 0 000-18zm0 0a4.5 4.5 0 010 9 4.5 4.5 0 000 9" />,
  cal: <path d="M5 5h14v15H5zM5 10h14M8 3v4M16 3v4" />,
  gems: <path d="M7 4h10l4 6-9 10L3 10zM3 10h18M9 10l3 10 3-10-3-6z" />,
};
const TABS: [Tab, string][] = [["fortune", "ดูดวง"], ["cal", "ดูปฏิทิน"], ["gems", "ดูพลอย"]];

export function BottomNav({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-20 mx-auto grid max-w-[560px] grid-cols-3 border-t border-[var(--gq-border)] bg-white pb-[env(safe-area-inset-bottom)]">
      {TABS.map(([id, label]) => (
        <button key={id} type="button" aria-current={id === tab ? "page" : undefined} onClick={() => onTab(id)} className={`grid min-h-[60px] justify-items-center gap-0.5 py-1.5 text-sm font-semibold ${id === tab ? "text-[var(--gq-burgundy)]" : "text-[var(--gq-text-muted)]"} ${FOCUS}`}>
          <span className={`grid h-7 w-14 place-items-center rounded-full ${id === tab ? "bg-[var(--gq-burgundy-soft)]" : ""}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{ICONS[id]}</svg>
          </span>
          {label}
        </button>
      ))}
    </nav>
  );
}

export function SubTabs({ sub, year, onSub }: { sub: Sub; year: number; onSub: (s: Sub) => void }) {
  const list: [Sub, string][] = [["all", "ภาพรวม"], ["me", "ตัวตน"], ["year", `ปี ${year + 543}`], ["luck", "วัยจร"]];
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = (list.findIndex(([id]) => id === sub) + step + list.length) % list.length;
    onSub(list[i][0]);
    e.currentTarget.querySelectorAll<HTMLButtonElement>("button")[i]?.focus();
  };
  return (
    <div role="tablist" aria-label="หัวข้อดูดวง" onKeyDown={move} className="sticky top-[61px] z-10 grid grid-cols-4 border-b border-[var(--gq-divider)] bg-white">
      {list.map(([id, label]) => (
        <button key={id} type="button" role="tab" id={`gb-tab-${id}`} aria-controls="gb-panel" aria-selected={id === sub} tabIndex={id === sub ? 0 : -1} onClick={() => onSub(id)} className={`min-h-11 whitespace-nowrap border-b-[3px] px-1 text-[15px] ${id === sub ? "border-[var(--gq-burgundy)] font-bold" : "border-transparent text-[var(--gq-text-muted)]"} ${FOCUS}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

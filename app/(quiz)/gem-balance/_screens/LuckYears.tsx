"use client";
// วัยจร 10 ปี → รายปี → รายเดือน → ปฏิทิน · คะแนนใช้ engine.rate / months ชุดเดียวกับส่วนอื่น
import { useMemo, useState } from "react";
import { LUCK_ROLE } from "@/lib/gem-balance/deep-copy";
import { baziClashPct, months, ZODIAC_LABEL, zodiacClash, type Period } from "@/lib/gem-balance/deep";
import { STEM_CHARS } from "@/lib/gem-balance/copy";
import type { Reading } from "@/lib/gem-balance/engine";
import { EL, type Sex } from "@/lib/gem-balance/rank";
import type { Engine } from "../_components/load-engine";
import { FOCUS, SMALL, SOFT, TAP } from "../_components/ui";

export interface Drill { from: number | null; year: number | null }
export const SHORT_MONTH = "ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.".split(" ");
export const PACE = { support: "หนุน", normal: "ทรงตัว", careful: "ค่อยๆ ไป" } as const;
const TONE = { support: "bg-[#E4F1E8] text-[#1F5132]", normal: "bg-white", careful: "bg-[#FFF1DA] text-[#6B4300]" };
/** ช่วงปีที่ปฏิทินเปิดได้ (เท่ากับปุ่มเลื่อนเดือนในหน้าปฏิทิน) */
const inCalendar = (y: number) => y >= 1950 && y <= 2099;

/** บอกว่ากดเปิด/ปิดได้ · สีเทากลาง ไม่เกี่ยวกับคะแนน */
function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className={`size-3 flex-none text-[#6B6B6B] ${open ? "rotate-180" : ""}`}>
      <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MonthGrid({ list, pick, onPick }: { list: Period[]; pick?: number; onPick: (i: number) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1.5 min-[360px]:grid-cols-4">
      {list.map((p, i) => (
        <button key={`${p.y}-${p.m}`} type="button" aria-pressed={pick === undefined ? undefined : i === pick} onClick={() => onPick(i)} className={`grid justify-items-center rounded-xl border ${TAP} py-1.5 leading-tight ${TONE[p.level]} ${i === pick ? "ring-[3px] ring-inset ring-[var(--gq-burgundy)]" : ""} ${FOCUS}`}>
          <b className="text-sm font-semibold">{SHORT_MONTH[p.m - 1]} {String(p.y + 543).slice(2)}</b>
          <span className="text-lg font-semibold">{p.score}</span>
          <span className="text-sm">{PACE[p.level]}</span>
          <span aria-hidden="true" className="text-sm font-semibold text-[var(--gq-burgundy)]">{pick === undefined ? "เปิด ›" : i === pick ? "✓ เลือก" : "ดู"}</span>
        </button>
      ))}
    </div>
  );
}

export function LuckYears(props: {
  engine: Engine;
  r: Reading;
  sex?: Sex;
  luck: { from: number; to: number; gz: string }[];
  now: Date;
  drill: Drill;
  onDrill: (d: Drill) => void;
  onMonth: (y: number, m: number) => void;
}) {
  const { engine, r, sex, drill, now } = props;
  const dm = EL.indexOf(r.dayMaster.element);
  const list = useMemo(() => (drill.year === null ? [] : months(engine, r, new Date(drill.year, 0, 1), sex)), [engine, r, drill.year, sex]);
  // ช่วงที่อยู่ตอนนี้ขึ้นก่อน ช่วงอื่นซ่อนไว้ · เด็กที่ยังไม่เข้าช่วงแรก = ช่วงแรกที่จะมาถึง
  const year = now.getFullYear();
  const main = props.luck.find((p) => year >= p.from && year <= p.to) ?? props.luck.find((p) => p.from > year) ?? props.luck[props.luck.length - 1];
  const others = props.luck.filter((p) => p !== main);
  const [more, setMore] = useState(() => drill.from !== null && drill.from !== main?.from);
  // กลับจากปฏิทินของช่วงอื่น = รายการต้องกางอยู่ที่เดิม
  const showAll = more || (drill.from !== null && drill.from !== main?.from);
  const toggle = () => {
    if (showAll && drill.from !== main?.from) props.onDrill({ from: null, year: null });
    setMore(!showAll);
  };
  const card = (p: { from: number; to: number; gz: string }) => {
        const on = year >= p.from && year <= p.to, open = drill.from === p.from;
        const x = engine.rate(r, p.gz);
        const role = (Math.floor(STEM_CHARS.indexOf(p.gz[0]) / 2) - dm + 5) % 5;
        return (
          <div key={p.from} className={`rounded-[14px] border ${on ? "border-2 border-[var(--gq-burgundy)]" : "border-[var(--gq-border)]"}`}>
            <button type="button" aria-expanded={open} onClick={() => props.onDrill({ from: open ? null : p.from, year: null })} className={`grid w-full gap-0.5 rounded-[14px] p-3 text-left ${FOCUS}`}>
              <span className="flex justify-between gap-2 font-semibold"><span>พ.ศ. {p.from + 543}–{p.to + 543} <span lang="zh" className="whitespace-nowrap">{p.gz}</span></span><span className="whitespace-nowrap">{x.score} · {PACE[x.level]}</span></span>
              <span className={SOFT}>{LUCK_ROLE[role]}{on ? " (ช่วงปัจจุบัน)" : p.to < year ? " (ผ่านมาแล้ว)" : ""}</span>
              <span className="mt-1 flex items-center gap-1.5 justify-self-start rounded-full border border-[var(--gq-border)] bg-white px-3 py-1 text-sm font-semibold">{open ? "ซ่อนรายปี" : "ดูรายปี"}<Chevron open={open} /></span>
            </button>
            {open && (
              <ul className="grid gap-1.5 px-3 pb-3">
                {Array.from({ length: p.to - p.from + 1 }, (_, i) => p.from + i).map((y) => {
                  const gz = engine.daily(null, y, 6, 15).year, yr = engine.rate(r, gz), shown = drill.year === y;
                  const zc = zodiacClash(r.pillars.year[1], gz[1]);
                  const tags = [zc && `ปีเกิด ${ZODIAC_LABEL[zc]}`, yr.clash.length > 0 && `ปาจื้อ ชง ${baziClashPct(yr.clash.length)}%`].filter((t): t is string => !!t);
                  return (
                    <li key={y} className="grid gap-1.5">
                      <button type="button" disabled={!inCalendar(y)} aria-expanded={shown} onClick={() => props.onDrill({ from: p.from, year: shown ? null : y })} className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border ${TAP} px-3 text-left font-semibold disabled:opacity-40 ${TONE[yr.level]} ${FOCUS}`}>
                        <span className="grid">
                          <span>ปี {y + 543} <span lang="zh">{gz}</span>{y === now.getFullYear() ? " · ปีนี้" : ""}</span>
                          {tags.length > 0 && <span className="flex flex-wrap gap-x-2 text-sm text-[#6B4300]">{tags.map((t) => <span key={t} className="whitespace-nowrap">{t}</span>)}</span>}
                        </span>
                        <span className="flex flex-none items-center gap-1.5">{yr.score} · {PACE[yr.level]} <Chevron open={shown} /></span>
                      </button>
                      {shown && (
                        <>
                          <MonthGrid list={list} onPick={(i) => props.onMonth(list[i].y, list[i].m)} />
                          <p className={SMALL}>แตะเดือนเพื่อเปิดปฏิทินรายวัน</p>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
  };
  return (
    <>
      {main && card(main)}
      {others.length > 0 && (
        <button type="button" aria-expanded={showAll} onClick={toggle} className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] bg-white px-3 font-semibold ${TAP} ${FOCUS}`}>
          {showAll ? "ซ่อนช่วงอื่น" : `ดูช่วง 10 ปีอื่น (${others.length})`}
          <Chevron open={showAll} />
        </button>
      )}
      {showAll && others.map(card)}
    </>
  );
}

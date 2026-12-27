"use client";
import { useMemo, useRef } from "react";
import { DAY_LABEL, dayAdvice, dayLines, gemEffect, INK, GOAL_NAME, goalNote, GOALS, MONTHS, TH, when } from "@/lib/gem-balance/copy";
import type { Day, Reading } from "@/lib/gem-balance/engine";
import { GEMS, type Element, type GemId, type Goal } from "@/lib/gem-balance/rank";
import type { Person } from "@/lib/gem-balance/saved";
import { COLOURS } from "@/lib/gem-balance/deep-copy";
import { balanceDay } from "@/lib/gem-balance/balance-day";
import { dailyTopics, type TopicId } from "@/lib/gem-balance/topics";
import { topicGem } from "@/lib/gem-balance/pairing";
import type { Engine } from "../_components/load-engine";
import { GEM_URI } from "../_components/art";
import { LikedGem } from "../_components/LikedGem";
import { BTN_GO, BTN_PLAIN, CARD, CARD_MAIN, FOCUS, H1, H2, H3, SMALL, SOFT, STATUS_TONE, StatusTag, WARN } from "../_components/ui";

export interface CalDate { y: number; m: number; d: number }

const WEEKDAYS = "อาทิตย์ จันทร์ อังคาร พุธ พฤหัสบดี ศุกร์ เสาร์".split(" ");
const SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const COL_START = ["col-start-1", "col-start-2", "col-start-3", "col-start-4", "col-start-5", "col-start-6", "col-start-7"];
// เรื่องที่อยากเสริม → แถวคะแนนรายเรื่องที่ยกขึ้นบนสุด
const GOAL_TOPIC: Partial<Record<Goal, TopicId>> = { wealth: "money", career: "work", love: "love", expression: "express", learning: "learn" };
const gemTh = (id: GemId) => GEMS.find((g) => g.id === id)!.th;
const TONE = { support: "bg-[#E4F1E8] text-[#1F5132]", careful: "bg-[#FFF1DA] text-[#6B4300]", normal: "bg-white" };
const BAR = { support: "bg-[#1F5132]", careful: "bg-[#6B4300]", normal: "bg-[#5C4D49]" };
const BADGE = { support: [STATUS_TONE.suitable, "วันหนุน"], careful: [STATUS_TONE.caution, "วันชง"], normal: [STATUS_TONE.not_recommended, "วันปกติ"] } as const;

// ปฏิทินทั่วไป (ยังไม่มีดวง): พลอยตามธาตุของราศีบนของวัน · ธาตุไฟมีสองเม็ด แยก 丙 (หยาง) / 丁 (หยิน)
export const dayGem = (q: Day): GemId =>
  q.gem ?? (q.stem === "fire" ? (q.day[0] === "丙" ? "garnet" : "amethyst") : GEMS.find((g) => g.element === q.stem)!.id);

const ELEMENT_WORD = /((?:[甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥] )?ธาตุ(?:ไม้|ไฟ|ดิน|ทอง|น้ำ))/;
/** ระบายสีคำว่า "ธาตุX" ในข้อความ */
function Colored({ text }: { text: string }) {
  return (
    <>
      {text.split(ELEMENT_WORD).map((part, i) =>
        i % 2 ? <b key={i} style={{ color: INK[(Object.keys(TH) as Element[]).find((e) => part.endsWith(TH[e]))!] }}>{part}</b> : part,
      )}
    </>
  );
}

export function CalendarScreen(props: {
  engine: Engine;
  person: Person | null;
  r: Reading | null;
  cal: CalDate;
  onCal: (c: CalDate) => void;
  onToday: () => void;
  onFull: () => void;
  onDeep: () => void;
  onBack: () => void;
  onGoal: (g: Goal) => void;
  fromDeep?: boolean;
}) {
  const { engine, person, r, cal } = props;
  const { y, m } = cal;
  const detail = useRef<HTMLElement>(null);
  const length = new Date(y, m, 0).getDate(), first = new Date(y, m - 1, 1).getDay(), now = new Date();
  const days = useMemo(() => Array.from({ length }, (_, i) => engine.daily(r, y, m, i + 1)), [engine, r, y, m, length]);
  const d = Math.min(cal.d, length), q: Day = days[d - 1];
  const step = (n: number) => {
    const t = new Date(y, m - 1 + n, 1);
    props.onCal({ y: t.getFullYear(), m: t.getMonth() + 1, d: 1 });
  };
  const stoneOf = (x: Day): GemId => (r && balanceDay(r, x)?.gem) || dayGem(x);
  const balance = r ? balanceDay(r, q) : null;
  // พลอยประจำตัว (จากหน้าผลดวง) คนละกติกากับพลอยรายวัน จึงต้องบอกให้เห็นทั้งคู่ · เข้ากันครบทั้ง 6 = ไม่มีเม็ดเฉพาะ
  const own = r && r.top.length < 6 ? r.top.map(gemTh).join(" ") : null;
  const gem = GEMS.find((g) => g.id === stoneOf(q))!;
  // การ์ด "พลอยวันนี้" = วันนี้ของเครื่องเสมอ ไม่ขึ้นกับเดือนที่กำลังเปิดดู
  const today = engine.daily(r, now.getFullYear(), now.getMonth() + 1, now.getDate());
  const todayGem = GEMS.find((g) => g.id === stoneOf(today))!;
  const natalGem = r?.gems.find((g) => g.id === gem.id);
  const list = (level: Day["level"]) => days.map((x, k) => (x.level === level ? k + 1 : 0)).filter(Boolean).join(", ") || "ไม่มี";
  const lines = dayLines(r, q, person?.goal ?? null);

  const advice = r ? dayAdvice(q) : null;
  const topics = r ? dailyTopics(engine, r, q, person?.input.sex) : [];
  const mine = person ? GOAL_TOPIC[person.goal] : undefined;
  const rows = [...topics].sort((a, b) => Number(b.id === mine) - Number(a.id === mine));
  const hot = new Set([...topics].sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.id));
  const pairs = new Map<GemId, string[]>();
  for (const t of r ? rows : []) {
    const { extra } = topicGem(r!, t.id, person?.input.sex);
    if (extra) pairs.set(extra.id, [...(pairs.get(extra.id) ?? []), t.label]);
  }
  const effect = r && natalGem ? gemEffect(r, person?.goal ?? "balance", natalGem.element, q.level) : null;

  return (
    <div className="grid gap-5 p-4 pb-10">
      <section className="grid min-w-0 gap-3">
        <h1 tabIndex={-1} className={H1}>{r ? "ปฏิทินของคุณ" : "ปฏิทินปาจื้อ"}</h1>
        <p className={SOFT}>{r && person ? `เกิด ${when(person.input)} · อยากเสริม${GOAL_NAME[person.goal]}` : "ปฏิทินทั่วไป ทำแบบเต็มก่อน แล้วจะเห็นวันที่หนุนและวันที่ชงกับดวงคุณ"}</p>
        {own && (
          <p className="rounded-2xl border border-[var(--gq-border)] bg-[var(--gq-ivory)] px-3 py-2">
            <b className="font-semibold">พลอยประจำตัวของคุณ: {own}</b> ใส่ได้ทุกวัน
            <span className={`${SMALL} block`}>พลอยในปฏิทินคือพลอยเสริมของแต่ละวัน ใส่คู่กันได้</span>
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            props.onToday();
            detail.current?.scrollIntoView?.({ block: "nearest" });
          }}
          className={`flex items-center gap-3 rounded-2xl border-2 border-[var(--gq-burgundy)] bg-[var(--gq-ivory)] px-3 py-2 text-left ${FOCUS}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={GEM_URI[todayGem.id]} alt="" className="size-10 flex-none" />
          <span className="grid min-w-0">
            <span className={SOFT}>{r ? "พลอยเสริมวันนี้" : "พลอยวันนี้"} จากปฏิทินปาจื้อ · {now.getDate()} {MONTHS[now.getMonth()]}</span>
            <b className="font-quiz-serif text-lg font-semibold leading-tight">{todayGem.th}</b>
          </span>
          <span aria-hidden="true" className="ml-auto flex-none text-sm font-semibold text-[var(--gq-burgundy)]">แตะดู ›</span>
        </button>
        {!r && <button type="button" className={BTN_GO} onClick={props.onFull}>เริ่มแบบเต็ม</button>}
        <div className="grid grid-cols-[52px_minmax(0,1fr)_52px] items-center text-center">
          <button type="button" className={`${BTN_PLAIN} !px-0 text-2xl`} aria-label="เดือนก่อน" disabled={y <= 1950 && m === 1} onClick={() => step(-1)}>‹</button>
          <h2 aria-live="polite" className={H2}>{MONTHS[m - 1]} {y + 543}</h2>
          <button type="button" className={`${BTN_PLAIN} !px-0 text-2xl`} aria-label="เดือนถัดไป" disabled={y >= 2099 && m === 12} onClick={() => step(1)}>›</button>
        </div>
        <p className={SMALL}>แตะวันที่เพื่อดูรายละเอียดของวันนั้น</p>
        <div className="grid grid-cols-7 gap-[3px] text-center">
          {SHORT.map((w) => <span key={w} className="text-sm font-semibold text-[var(--gq-text-muted)]">{w}</span>)}
          {days.map((x, k) => {
            const isToday = k + 1 === now.getDate() && m === now.getMonth() + 1 && y === now.getFullYear();
            const label = x.level ? DAY_LABEL[x.level] : "";
            const stone = GEMS.find((g) => g.id === stoneOf(x))!;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={k + 1 === d}
                aria-label={`${k + 1} ${MONTHS[m - 1]} ${x.day}${label ? " วัน" + label : ""}${r ? ` ${x.score} คะแนน` : ""} พลอย${stone.th}`}
                onClick={() => {
                  props.onCal({ y, m, d: k + 1 });
                  detail.current?.scrollIntoView?.({ block: "nearest" });
                }}
                className={`grid ${r ? "min-h-[116px]" : "min-h-[84px]"} min-w-0 content-start justify-items-center rounded-xl border border-[#8F857B] py-1 leading-tight ${TONE[x.level ?? "normal"]} ${k + 1 === d ? "ring-[3px] ring-inset ring-[var(--gq-burgundy)]" : ""} ${FOCUS} ${k ? "" : COL_START[first]}`}
              >
                <i className={`min-w-[26px] rounded-full text-[15px] font-semibold not-italic ${isToday ? "bg-[var(--gq-burgundy)] text-white" : "text-[var(--gq-text)]"}`}>{k + 1}</i>
                <b lang="zh" className="whitespace-nowrap font-quiz-serif text-base font-semibold"><span style={{ color: INK[x.stem] }}>{x.day[0]}</span><span style={{ color: INK[x.branch] }}>{x.day[1]}</span></b>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={GEM_URI[stone.id]} alt="" data-gem={stone.id} className="my-0.5 size-6" />
                {r && <span className="text-sm font-semibold">{x.score}</span>}
                <em className="text-[13px] font-semibold not-italic">{label}</em>
              </button>
            );
          })}
        </div>
        <ul aria-label="ความหมายของเม็ดพลอยในปฏิทิน" className={`${SMALL} flex flex-wrap justify-center gap-x-3 gap-y-1`}>
          {GEMS.filter((g) => days.some((x) => stoneOf(x) === g.id)).map((g) => (
            <li key={g.id} className="flex items-center gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={GEM_URI[g.id]} alt="" className="size-4" />
              {g.th}
            </li>
          ))}
        </ul>
      </section>

      <section ref={detail} className={`${CARD_MAIN} scroll-mt-20`}>
        <h2 className={H2}>วัน{WEEKDAYS[new Date(y, m - 1, d).getDay()]}ที่ {d} {MONTHS[m - 1]} {y + 543}</h2>
        {r && q.level && (
          <div className="grid gap-1.5 rounded-[14px] bg-[var(--gq-ivory)] p-3.5 font-semibold">
            <span>คะแนนพลังงานของวัน</span>
            <p className="flex items-baseline gap-2">
              <b className="font-quiz-serif text-[44px] font-semibold leading-tight">{q.score}</b>/100
              <span className={`ml-auto rounded-full px-3 py-0.5 text-sm ${BADGE[q.level][0]}`}>{BADGE[q.level][1]}</span>
            </p>
            <span aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-[var(--gq-divider)]">
              <span className={`block h-full rounded-full ${BAR[q.level]}`} style={{ width: `${q.score}%` }} />
            </span>
            <span className={`${SMALL} font-normal`}>{r.useful.length ? "คิดจากธาตุของวันที่หนุนดวงคุณ การชง และการสมพงษ์" : "ดวงคุณสมดุลอยู่แล้ว คะแนนดูจากธาตุที่ดวงมีน้อย การชง และการสมพงษ์"}</span>
          </div>
        )}
        {r && person && (
          <div className="grid gap-1 rounded-2xl border border-[var(--gq-border)] p-3">
            <label htmlFor="gb-cal-goal" className="font-semibold">เรื่องที่อยากเสริม</label>
            <select id="gb-cal-goal" value={person.goal} onChange={(e) => props.onGoal(e.target.value as Goal)} className={`min-h-11 rounded-xl border-[1.5px] border-[#8F857B] bg-white px-3 font-medium ${FOCUS}`}>
              {GOALS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
            <p className={SMALL}>{goalNote(r, person.goal)}</p>
          </div>
        )}
        {!r && (
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={GEM_URI[gem.id]} alt="" className="w-24 flex-none" />
            <div>
              <span className={SOFT}>พลอยตามธาตุของวัน</span>
              <b className="block font-quiz-serif text-2xl font-semibold">{gem.th}</b>
              <span className={SOFT}>{gem.name} · ธาตุ{TH[gem.element]}</span>
              <span className={`${SMALL} block`}>ยังไม่ได้เทียบกับดวงของคุณ</span>
            </div>
          </div>
        )}
        {natalGem && (
          <>
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={GEM_URI[gem.id]} alt="" className="w-24 flex-none" />
              <div>
                <span className={SOFT}>พลอยเสริมของวัน</span>
                <b className="block font-quiz-serif text-2xl font-semibold">{gem.th}</b>
                <span className={SOFT}>{gem.name} · ธาตุ{TH[gem.element]}</span> <StatusTag status={natalGem.status} />
                {own && <span className={`${SMALL} block`}>{r!.top.includes(gem.id) ? "ตรงกับพลอยประจำตัวของคุณ" : `ใส่คู่กับพลอยประจำตัว: ${own}`}</span>}
              </div>
            </div>
            <p className={SOFT}><Colored text={balance ? balance.text : q.gemWhy === "natal" ? "ธาตุของวันนี้ไม่ตรงกับพลอยที่เข้ากับดวงคุณ จึงใช้พลอยอันดับแรกของคุณตามเดิม" : `ธาตุ${TH[gem.element]}ตรงกับ${q.gemWhy === "stem" ? "ราศีบน" : "ราศีล่าง"}ของวัน และเป็นพลอยที่เข้ากับดวงคุณอยู่แล้ว`} /></p>
            {effect && (
              <dl className="grid gap-1.5 rounded-[14px] bg-[var(--gq-ivory)] p-3.5">
                <div><dt className="inline font-semibold">เสริม: </dt><dd className="inline">เรื่อง{effect.boost}</dd></div>
                <div><dt className="inline font-semibold">ปรับสมดุล: </dt><dd className="inline"><Colored text={balance ? `เติมธาตุ${TH[balance.element]} ด้วยพลอย${gem.th} หรือใส่สี${COLOURS[balance.element]}` : effect.fix} /></dd></div>
              </dl>
            )}
          </>
        )}
        {topics.length > 0 && (
          <div className="grid gap-2.5 rounded-[14px] border border-[var(--gq-border)] p-3.5">
            <h3 className="font-semibold">พลอยเสริมแยกรายเรื่อง</h3>
            <p className={SMALL}>วันหนึ่งใส่ได้หลายสี เลือก 1–3 เรื่องที่วันนี้ต้องใช้ ไม่ต้องใส่ครบ</p>
            <ul className="grid gap-3">
              {rows.map((x) => {
                const { gem: stone } = topicGem(r!, x.id, person?.input.sex);
                return (
                  <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_64px] items-center gap-2">
                    <span className="grid gap-0.5">
                      <span className="flex justify-between gap-2 font-semibold">
                        <span>{x.label}{hot.has(x.id) && <span className="ml-1.5 rounded-full bg-[#E4F1E8] px-2 py-0.5 text-xs text-[#1F5132]">สูงสุดวันนี้</span>}</span>
                        <span>{x.score}%</span>
                      </span>
                      <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[var(--gq-divider)]">
                        <span className="block h-full rounded-full bg-[var(--gq-burgundy)]" style={{ width: `${x.score}%` }} />
                      </span>
                    </span>
                    <span className="grid justify-items-center text-center text-xs leading-tight">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={GEM_URI[stone.id]} alt="" data-topic-gem={stone.id} className="size-9" />
                      {gemTh(stone.id)}
                    </span>
                    <span className={`${SMALL} col-span-2`}>{x.why}</span>
                  </li>
                );
              })}
            </ul>
            {pairs.size > 0 && (
              <p className={SMALL}>อยากใส่สีตรงเรื่อง ใส่คู่กับพลอยในแถวได้: {[...pairs].map(([id, labels]) => `${gemTh(id)} (${labels.join(" ")})`).join(" · ")}</p>
            )}
          </div>
        )}
        {advice && (
          <div className="grid gap-2.5">
            <div className="rounded-[14px] bg-[#E4F1E8] p-3.5 text-[#1F5132]">
              <h3 className="font-semibold">ควรทำ</h3>
              <ul className="list-disc pl-5">{advice.ok.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
            <div className="rounded-[14px] bg-[#FFF1DA] p-3.5 text-[#6B4300]">
              <h3 className="font-semibold">ควรเลี่ยง</h3>
              <ul className="list-disc pl-5">{advice.no.map((a) => <li key={a}>{a}</li>)}</ul>
            </div>
          </div>
        )}
        <p className={SOFT}>วัน <span lang="zh">{q.day}</span> · เดือน <span lang="zh">{q.month}</span> · ปี <span lang="zh">{q.year}</span> · จันทรคติจีน วันที่ {q.lunarDay} เดือน {q.lunarMonth}{q.leap ? " (เดือนอธิกมาส)" : ""}</p>
        {lines.length > 0 && <ul className="list-disc pl-5">{lines.map((l) => <li key={l}><Colored text={l} /></li>)}</ul>}
      </section>

      {r && <LikedGem r={r} />}

      {r && (
        <>
          <section className="grid grid-cols-2 gap-3">
            <div className={CARD}><h3 className={H3}>วันหนุนในเดือนนี้</h3><p>{list("support")}</p></div>
            <div className={CARD}><h3 className={H3}>วันชงในเดือนนี้</h3><p>{list("careful")}</p></div>
          </section>
          {r.confidence === "low" && <p className={WARN}>ผลดวงนี้มีความมั่นใจต่ำ ปฏิทินที่คำนวณต่อจากดวงจึงไม่แน่นอนตามไปด้วย</p>}
        </>
      )}
      <div className="grid gap-2.5">
        <button type="button" className={BTN_PLAIN} onClick={props.onToday}>วันนี้</button>
        {r && <button type="button" className={BTN_GO} onClick={props.onDeep}>ดูดวงเชิงลึก</button>}
        {r && <button type="button" className={BTN_PLAIN} onClick={props.onBack}>{props.fromDeep ? "กลับไปดูดวงเชิงลึก" : "กลับไปผลดวง"}</button>}
      </div>
      <p className={SMALL}>พลังรายวันเป็นเรื่องชั่วคราว ไม่เปลี่ยนธาตุประจำตัวหรือผลดวงของคุณ คะแนน วันหนุน วันชง และพลอยประจำวันเป็นกติกาของ GEM BALANCE ไม่ใช่ฤกษ์ เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p>
    </div>
  );
}

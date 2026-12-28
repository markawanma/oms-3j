"use client";
// แท็บ "ดูพลอย": เลือกเรื่อง → พลอย 6 ชนิด → แหวน / LINE · ส่วนต่อท้าย (พลอยประจำปี สี เวลา) ส่งมาเป็น props
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { goalNote, GOALS, ringHref, TH, when, why } from "@/lib/gem-balance/copy";
import type { ClickTarget } from "@/lib/gem-balance/click";
import type { Reading } from "@/lib/gem-balance/engine";
import { companion } from "@/lib/gem-balance/pairing";
import { GEMS, type GemId, type Goal } from "@/lib/gem-balance/rank";
import type { Person } from "@/lib/gem-balance/saved";
import { lineOaMessageUrl } from "@/lib/shop/line";
import { LikedGem, PairNote } from "../_components/LikedGem";
import { ResultCard } from "../_components/ResultCard";
import { GEM_URI } from "../_components/art";
import { BTN_GO, BTN_PLAIN, CARD, CARD_MAIN, FOCUS, H1, H2, PICKED, SMALL, SOFT, StatusTag, TAP, WARN } from "../_components/ui";

const gemOf = (id: GemId) => GEMS.find((g) => g.id === id)!;

/** ยังไม่มีข้อมูลเกิด = ชวนกรอก กรอกเสร็จกลับมาแท็บนี้ */
export function GemInvite({ onFull }: { onFull: () => void }) {
  return (
    <div className="grid justify-items-center gap-4 p-4 pb-10 text-center">
      <h1 tabIndex={-1} className={H1}>ดูพลอยของคุณ</h1>
      <div aria-hidden="true" className="grid grid-cols-3 gap-3">
        {GEMS.map((g) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={g.id} src={GEM_URI[g.id]} alt="" className="w-16" />
        ))}
      </div>
      <p>กรอกวันเกิดก่อน เพื่อดูว่าพลอยไหนเข้ากับธาตุของคุณ</p>
      <button type="button" className={`${BTN_GO} w-full`} onClick={onFull}>เริ่มแบบเต็ม</button>
      <Link href="/gem-quiz" className={`min-h-11 content-center font-semibold text-[var(--gq-burgundy)] underline ${FOCUS}`}>เลือกพลอยแบบเร็ว</Link>
    </div>
  );
}

export function GemsScreen(props: {
  person: Person;
  r: Reading;
  sel: GemId | null;
  onSelect: (id: GemId) => void;
  onGoal: (g: Goal) => void;
  onRing: () => void;
  onTrack: (target: ClickTarget, gem: GemId) => void;
  yearGem: ReactNode;
  colour: ReactNode;
  wipe: ReactNode;
}) {
  const { r, person } = props;
  const { goal, input } = person;
  const cardBox = useRef<HTMLElement>(null);
  const tops = r.top;
  const best = tops.length === 6
    ? "เข้ากับดวงคุณเท่ากันทุกชนิด"
    : `${tops.length > 1 ? "เข้ากับดวงคุณเท่ากัน" : "เข้ากับดวงคุณที่สุด"}: ${tops.map((id) => gemOf(id).th).join(" ")}`;
  const sel = r.gems.find((g) => g.id === (props.sel ?? tops[0]))!;
  const pair = companion(r, sel);
  // ข้อความตั้งต้นใน LINE มีแค่ชื่อพลอย ไม่มีวันเกิด ธาตุ หรือราคา
  const lineUrl = lineOaMessageUrl(`สนใจเครื่องประดับพลอย${gemOf(sel.id).th}${pair ? ` ใส่คู่กับ${gemOf(pair.gem.id).th}` : ""} (จาก GEM BALANCE)`);

  return (
    <div className="grid gap-5 p-4 pb-10">
      <section className={CARD_MAIN}>
        <p className={SOFT}>เกิด {when(input)}</p>
        <h1 tabIndex={-1} className={H1}>อยากเสริมเรื่องอะไร</h1>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="อยากเสริมเรื่องอะไร">
          {GOALS.map(([k, t]) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="goal2" className="peer sr-only" checked={k === goal} onChange={() => props.onGoal(k)} />
              <span className="grid min-h-11 place-items-center rounded-full border-[1.5px] border-[#8F857B] cursor-pointer px-4 py-1.5 font-medium peer-checked:border-[var(--gq-burgundy)] peer-checked:bg-[var(--gq-burgundy)] peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#8A6A3A]">{t}</span>
            </label>
          ))}
        </div>
        <h2 className={H2}>{best}</h2>
        <p role="status" className="sr-only">{best}</p>
        {r.confidence === "low" && <p className={WARN}>ผลดวงนี้มีความมั่นใจต่ำ พลอยที่แนะนำจึงใช้เป็นแนวคร่าวๆ</p>}
        <p className={SOFT}>{goalNote(r, goal)}</p>
        <p className={SMALL}>แตะพลอยเพื่อดูเหตุผล</p>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="พลอยทั้ง 6 ชนิด แตะเพื่อดูเหตุผล">
          {GEMS.map((x) => r.gems.find((g) => g.id === x.id)!).map((g) => (
            <button key={g.id} type="button" aria-pressed={g.id === sel.id} onClick={() => props.onSelect(g.id)} className={`relative grid min-w-0 justify-items-center gap-1 rounded-[14px] border-[1.5px] px-0.5 py-2.5 leading-tight ${g.id === sel.id ? PICKED : TAP} ${FOCUS}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={GEM_URI[g.id]} alt="" className="w-14" />
              {g.id === sel.id && <i aria-hidden="true" className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[var(--gq-burgundy)] text-sm not-italic text-white">✓</i>}
              <b className="text-[15px] font-semibold">{gemOf(g.id).th}</b>
              <StatusTag status={g.status} small />
            </button>
          ))}
        </div>
        <div className="grid gap-1 rounded-[14px] bg-[var(--gq-ivory)] px-3.5 py-3">
          <p>
            <b className="font-quiz-serif text-xl font-semibold">{gemOf(sel.id).th}</b>{" "}
            <span className={SOFT}>{gemOf(sel.id).name} · ธาตุ{TH[sel.element]}</span> <StatusTag status={sel.status} />
          </p>
          {pair ? <PairNote key={sel.id} r={r} gem={sel} reason={why(sel, r, goal)} /> : <p>{why(sel, r, goal)}</p>}
        </div>
        <div className="grid gap-2.5">
          {/* Link: เปลี่ยนหน้าโดยไม่โหลดใหม่ ย้อนกลับมาจึงยังเห็นผลดวง · prefetch ปิดไว้ ไม่โหลดหน้าแหวนก่อนกด */}
          <Link className={BTN_GO} href={ringHref(sel.id)} prefetch={false} onClick={(e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) props.onRing(); props.onTrack("ring", sel.id); }}>เลือกแบบแหวน{gemOf(sel.id).th}</Link>
          <a className={`${BTN_PLAIN} grid place-items-center text-center`} href={lineUrl} target="_blank" rel="noopener noreferrer" onClick={() => props.onTrack("line", sel.id)}>{pair ? `ทัก LINE สอบถาม${gemOf(sel.id).th} + ${gemOf(pair.gem.id).th}` : `ทัก LINE สอบถามพลอย${gemOf(sel.id).th}`}</a>
          <button type="button" className={BTN_PLAIN} onClick={() => cardBox.current?.scrollIntoView({ block: "start" })}>ไปที่รูปสำหรับบันทึก</button>
        </div>
        <p className={SMALL}>การจับคู่พลอยกับธาตุเป็นสัญลักษณ์ของ GEM BALANCE ไม่ใช่มาตรฐานปาจื้อ เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p>
      </section>

      <div data-year-gem className="scroll-mt-20">{props.yearGem}</div>
      <LikedGem r={r} />
      {props.colour}

      <section ref={cardBox} className={`${CARD} scroll-mt-20`}>
        <h2 className={H2}>การ์ดผลของคุณ</h2>
        <p className={SOFT}>บันทึกไว้ดู หรือส่งให้เพื่อนได้ ในรูปไม่มีวันเกิด เวลา หรือจังหวัดเกิดของคุณ</p>
        <ResultCard r={r} />
      </section>
      {props.wipe}
      <p className={SMALL}>ผลนี้คำนวณตามหลักปาจื้อและการเทียบสีพลอยกับธาตุของ GEM BALANCE เป็นความเชื่อส่วนบุคคล ไม่มีหลักฐานทางวิทยาศาสตร์รองรับ และไม่รับประกันผลด้านการเงิน การงาน ความรัก หรือสุขภาพ โปรดใช้วิจารณญาณ</p>
    </div>
  );
}

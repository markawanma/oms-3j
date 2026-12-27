"use client";
import { WipeButton } from "../_components/WipeButton";
import Link from "next/link";
import { useRef } from "react";
import {
  ANIMALS, BRANCH_CHARS, confidenceNotes, CONFIDENCE, ECOL, INK, elementAdvice, EN, goalNote, GOALS, HAN, LEVEL, ringHref,
  sortElements, STEM_CHARS, STEM_IMAGE, TH, when, why,
} from "@/lib/gem-balance/copy";
import type { Reading } from "@/lib/gem-balance/engine";
import { EL, GEMS, type Element, type GemId, type Goal } from "@/lib/gem-balance/rank";
import type { Person } from "@/lib/gem-balance/saved";
import type { ClickTarget } from "@/lib/gem-balance/click";
import { companion } from "@/lib/gem-balance/pairing";
import { lineOaMessageUrl } from "@/lib/shop/line";
import { PairNote } from "../_components/LikedGem";
import { ResultCard } from "../_components/ResultCard";
import { GEM_URI, STEM_URI } from "../_components/art";
import { BTN_GO, BTN_PLAIN, CARD, CARD_MAIN, FOCUS, H1, H2, H3, PICKED, SMALL, SOFT, StatusTag, TAP } from "../_components/ui";

const PILLAR_NAMES = [["year", "ปี"], ["month", "เดือน"], ["day", "วัน"], ["hour", "ยาม"]] as const;
const gemOf = (id: GemId) => GEMS.find((g) => g.id === id)!;
const stemElement = (c: string): Element => EL[Math.floor(STEM_CHARS.indexOf(c) / 2)];
// ธาตุของราศีล่าง = ธาตุแฝงตัวหลัก
const BRANCH_ELEMENT: Element[] = ["water", "earth", "wood", "wood", "earth", "fire", "fire", "earth", "metal", "metal", "earth", "water"];

function Profile({ r, goal }: { r: Reading; goal: Goal }) {
  const k = STEM_CHARS.indexOf(r.dayMaster.stem), me = r.dayMaster.element;
  const list = (a: Element[], ok: boolean) =>
    a.map((e) => (
      <div key={e} className="grid justify-items-start gap-1 border-t border-[var(--gq-divider)] py-2.5 first-of-type:border-t-0">
        <span className="rounded-full border-l-4 bg-[var(--gq-divider)] px-3 text-sm font-semibold" style={{ borderColor: ECOL[e] }}>{TH[e]} {EN[e]}</span>
        <p className="text-[15px]">{elementAdvice(r, goal, e, ok)}</p>
      </div>
    ));
  return (
    <section className={CARD}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className={SOFT}>โปรไฟล์ธาตุของคุณ</span>
          <h2 className="font-quiz-serif text-3xl font-semibold"><span lang="zh">{r.dayMaster.stem}{HAN[me]}</span> {TH[me]}{k % 2 ? "หยิน" : "หยาง"}</h2>
          <p className={SOFT}>{k % 2 ? "Yin" : "Yang"} {EN[me]} · เปรียบเหมือน{STEM_IMAGE[k]}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={STEM_URI[k]} alt={STEM_IMAGE[k]} className="w-24 flex-none rounded-2xl bg-[#F6EFE4] p-1.5" />
      </div>
      <h3 className={H3}>สัดส่วนห้าธาตุในดวง</h3>
      <ul className="grid gap-2.5">
        {EL.map((e) => (
          <li key={e} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-1 font-semibold">
            <span>{TH[e]} {EN[e]}{e === me && <span className="text-sm font-normal text-[var(--gq-text-muted)]"> (ธาตุคุณ)</span>}</span>
            <span>{r.shares[e]}%</span>
            <span aria-hidden="true" className="col-span-2 h-3 overflow-hidden rounded-full bg-[var(--gq-divider)]">
              <span className="block h-full rounded-full" style={{ width: `${r.shares[e]}%`, background: ECOL[e] }} />
            </span>
          </li>
        ))}
      </ul>
      <p className={SMALL}>{r.pillars.hour ? "" : "คิดจาก 3 เสาที่ทราบ · "}ธาตุที่น้อยไม่ได้แปลว่าต้องเติมเสมอ ต้องดูความแข็งอ่อนของดวงประกอบ</p>
      {r.useful.length ? (
        <>
          <div><h3 className={H3}>ธาตุที่ควรส่งเสริม</h3>{list(sortElements(r, r.useful), true)}</div>
          <div><h3 className={H3}>ธาตุที่ควรระวัง</h3>{list(sortElements(r, r.avoid), false)}</div>
        </>
      ) : (
        <>
          <h3 className={H3}>ดวงค่อนข้างสมดุล</h3>
          <p>ไม่มีธาตุที่ต้องส่งเสริมหรือระวังเป็นพิเศษ{r.climate ? ` ถ้าอยากเลือกสักธาตุ ธาตุ${TH[r.climate]}เข้ากับฤดูเกิดของคุณ` : ""}</p>
        </>
      )}
    </section>
  );
}

function Wheel({ r }: { r: Reading }) {
  const me = r.dayMaster.element;
  const at = (deg: number, rad: number) => [160 + rad * Math.cos((deg * Math.PI) / 180), 160 + rad * Math.sin((deg * Math.PI) / 180)];
  return (
    <svg viewBox="0 0 320 320" role="img" aria-label={`วงจรห้าธาตุ ธาตุของคุณคือ${TH[me]}${r.useful.length ? " ธาตุที่หนุนคือ" + r.useful.map((u) => TH[u]).join(" ") : ""}`} className="w-full max-w-[300px] justify-self-center">
      <defs>
        <marker id="gb-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0l10 5-10 5z" fill="#B99A7A" /></marker>
      </defs>
      {EL.map((e, i) => {
        const [x, y] = at(i * 72 - 66, 112), [u, v] = at(i * 72 - 42, 112);
        return <path key={e} d={`M${x.toFixed(1)} ${y.toFixed(1)}A112 112 0 0 1 ${u.toFixed(1)} ${v.toFixed(1)}`} fill="none" stroke="#B99A7A" strokeWidth="3" markerEnd="url(#gb-arrow)" />;
      })}
      {EL.map((e, i) => {
        const [x, y] = at(i * 72 - 90, 112), mine = e === me, useful = r.useful.includes(e);
        return (
          <g key={e} opacity={mine || useful || !r.useful.length ? 1 : 0.4}>
            <circle cx={x} cy={y} r={mine ? 42 : 34} fill={INK[e]} />
            {useful && <circle cx={x} cy={y} r={mine ? 47 : 39} fill="none" stroke="#a2191d" strokeWidth="3" strokeDasharray="5 4" />}
            <text x={x} y={y + 1} textAnchor="middle" fill="#fff" fontWeight="600" fontSize="20">{TH[e]}</text>
            <text x={x} y={y + 21} textAnchor="middle" fill="#fff" fontSize="15">{mine ? "คุณ" : HAN[e]}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Chart({ r }: { r: Reading }) {
  const row = (label: string, han: string, n: 0 | 1) => (
    <tr>
      <th scope="row" className="text-[13px] leading-tight">{label}<br /><span lang="zh">{han}</span></th>
      {PILLAR_NAMES.map(([k]) => {
        const v = r.pillars[k];
        if (!v) return <td key={k} className="rounded-xl border border-[var(--gq-border)] py-2 align-top"><b className="block text-3xl">?</b><span className={SMALL}>ไม่ทราบ</span></td>;
        const c = v[n], e = n ? BRANCH_ELEMENT[BRANCH_CHARS.indexOf(c)] : stemElement(c);
        return (
          <td key={k} className={`rounded-xl border py-2 align-top ${k === "day" && !n ? "border-2 border-[var(--gq-burgundy)]" : "border-[var(--gq-border)]"}`}>
            <b lang="zh" className="block font-quiz-serif text-[32px] leading-tight" style={{ color: INK[e] }}>{c}</b>
            <span className={`block ${SMALL}`}>{TH[e]}{n ? "" : STEM_CHARS.indexOf(c) % 2 ? "หยิน" : "หยาง"}</span>
            {n ? <span className={`block ${SMALL}`}>{ANIMALS[BRANCH_CHARS.indexOf(c)]}</span> : k === "day" ? <span className={`block ${SMALL}`}>ตัวคุณ</span> : null}
          </td>
        );
      })}
    </tr>
  );
  return (
    <table className="w-full table-fixed border-separate border-spacing-1 text-center">
      <thead><tr><td />{PILLAR_NAMES.map(([k, t]) => <th key={k} scope="col">{t}</th>)}</tr></thead>
      <tbody>{row("ราศีบน", "天干", 0)}{row("ราศีล่าง", "地支", 1)}</tbody>
    </table>
  );
}

export function ResultScreen(props: {
  person: Person;
  r: Reading;
  sel: GemId | null;
  onSelect: (id: GemId) => void;
  onGoal: (g: Goal) => void;
  onCalendar: () => void;
  onDeep: () => void;
  onOther: () => void;
  onEdit: () => void;
  onWipe: () => void;
  onRing: () => void;
  onTrack: (target: ClickTarget, gem: GemId) => void;
}) {
  const { r, person } = props;
  const { goal, input } = person;
  const cardBox = useRef<HTMLElement>(null);
  const me = TH[r.dayMaster.element], s = r.strength, unknown = input.hh === null;
  const tops = r.top;
  const best = tops.length === 6
    ? "เข้ากับดวงคุณเท่ากันทุกชนิด"
    : `${tops.length > 1 ? "เข้ากับดวงคุณเท่ากัน" : "เข้ากับดวงคุณที่สุด"}: ${tops.map((id) => gemOf(id).th).join(" ")}`;
  const sel = r.gems.find((g) => g.id === (props.sel ?? tops[0]))!;
  const notes = confidenceNotes(r, unknown);
  const pair = companion(r, sel);
  // ข้อความตั้งต้นใน LINE มีแค่ชื่อพลอย ไม่มีวันเกิด ธาตุ หรือราคา
  const lineUrl = lineOaMessageUrl(`สนใจเครื่องประดับพลอย${gemOf(sel.id).th}${pair ? ` ใส่คู่กับ${gemOf(pair.gem.id).th}` : ""} (จาก GEM BALANCE)`);

  return (
    <div className="grid gap-5 p-4 pb-10">
      <nav aria-label="ทางลัด" className="grid grid-cols-2 gap-2">
        <button type="button" className={`${BTN_PLAIN} !min-h-11 !px-2`} onClick={props.onCalendar}>ไปปฏิทิน</button>
        <button type="button" className={`${BTN_PLAIN} !min-h-11 !px-2`} onClick={props.onDeep}>ไปดวงเชิงลึก</button>
      </nav>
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
        <p className={SOFT}>{goalNote(r, goal)}</p>
        <p className={SMALL}>แตะพลอยเพื่อดูเหตุผล</p>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="พลอยทั้ง 6 ชนิด แตะเพื่อดูเหตุผล">
          {GEMS.map((x) => r.gems.find((g) => g.id === x.id)!).map((g) => (
            <button key={g.id} type="button" aria-pressed={g.id === sel.id} onClick={() => props.onSelect(g.id)} className={`relative grid min-w-0 justify-items-center gap-1 rounded-[14px] border-[1.5px] px-0.5 py-2.5 leading-tight ${g.id === sel.id ? PICKED : TAP} ${FOCUS}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={GEM_URI[g.id]} alt="" className="w-14" />
              {g.id === sel.id && <i aria-hidden="true" className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[var(--gq-burgundy)] text-[13px] not-italic text-white">✓</i>}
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

      <Profile r={r} goal={goal} />

      <section className={CARD}>
        <h2 className={H2}>วงจรห้าธาตุ</h2>
        <Wheel r={r} />
        <p className={SMALL}>ลูกศรคือธาตุที่ให้กำเนิดธาตุถัดไป{r.useful.length ? " · เส้นประคือธาตุที่หนุนคุณ" : ""}</p>
      </section>

      <section className={CARD}>
        <h2 className={H2}>ธาตุ{me}ในดวงนี้{s.level === "balanced" ? "ค่อนข้าง" : ""}{LEVEL[s.level]}</h2>
        {!unknown && (
          <>
            <div role="img" aria-label={`แรงหนุน ${s.pct} เปอร์เซ็นต์`} className="relative h-4 rounded-full border border-[var(--gq-border)] bg-[linear-gradient(90deg,#F6E7E3_45%,#E4F1E8_45%_55%,#F6E7E3_55%)]">
              <i className="absolute -top-1.5 -ml-[3px] h-[26px] w-1.5 rounded-full bg-[var(--gq-burgundy)]" style={{ left: `${s.pct}%` }} />
            </div>
            <div className={`flex justify-between ${SMALL}`}><span>อ่อน</span><span>สมดุล</span><span>แข็ง</span></div>
            <ul className="list-disc pl-5">
              <li>เดือนเกิด{s.deLing ? "หนุน" : "ไม่ได้หนุน"}ธาตุ{me}</li>
              <li>{s.deDi ? "มี" : "ไม่มี"}รากของธาตุ{me}อยู่ในดวง</li>
              <li>{s.deShi ? "มี" : "ไม่มี"}ธาตุรอบข้างที่ช่วยหนุน</li>
            </ul>
          </>
        )}
        {r.climate && <p>เกิดฤดู{r.climate === "fire" ? "หนาว" : "ร้อน"}ตามปฏิทินจีน จึงดูธาตุ{TH[r.climate]}ประกอบด้วย</p>}
        <p>ความมั่นใจของผลนี้: <b>{CONFIDENCE[r.confidence]}</b></p>
        {notes.length > 0 && <ul className={`list-disc pl-5 ${SOFT}`}>{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      </section>

      <section className={CARD}>
        <h2 className={H2}>สี่เสาของคุณ</h2>
        <Chart r={r} />
        <p className={SMALL}>แถวบนของเสาวันคือธาตุประจำตัวคุณ คำนวณตามหลักปาจื้อสายสมดุลธาตุ (扶抑)</p>
      </section>

      <section ref={cardBox} className={`${CARD} scroll-mt-20`}>
        <h2 className={H2}>การ์ดผลของคุณ</h2>
        <p className={SOFT}>บันทึกไว้ดู หรือส่งให้เพื่อนได้ ในรูปไม่มีวันเกิด เวลา หรือจังหวัดเกิดของคุณ</p>
        <ResultCard r={r} />
      </section>

      <div className="grid gap-2.5">
        <button type="button" className={BTN_GO} onClick={props.onCalendar}>ดูปฏิทินของฉัน</button>
        <button type="button" className={BTN_GO} onClick={props.onDeep}>ดูดวงเชิงลึก</button>
        <button type="button" className={BTN_PLAIN} onClick={props.onOther}>ทำแบบทดสอบของอีกคน</button>
        <button type="button" className={BTN_PLAIN} onClick={props.onEdit}>แก้ข้อมูลเกิด</button>
        <WipeButton onWipe={props.onWipe} />
      </div>
      <p className={SMALL}>ผลนี้คำนวณตามหลักปาจื้อและการเทียบสีพลอยกับธาตุของ GEM BALANCE เป็นความเชื่อส่วนบุคคล ไม่มีหลักฐานทางวิทยาศาสตร์รองรับ และไม่รับประกันผลด้านการเงิน การงาน ความรัก หรือสุขภาพ โปรดใช้วิจารณญาณ</p>
    </div>
  );
}

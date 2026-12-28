"use client";
import { useState } from "react";
import {
  ANIMALS, BRANCH_CHARS, confidenceNotes, CONFIDENCE, ECOL, INK, elementAdvice, EN, GOAL_NAME, HAN, LEVEL,
  sortElements, STEM_CHARS, STEM_IMAGE, TH, when,
} from "@/lib/gem-balance/copy";
import { PERSONA, SIDES } from "@/lib/gem-balance/deep-copy";
import type { Reading } from "@/lib/gem-balance/engine";
import { EL, GEMS, type Element, type GemId, type Goal } from "@/lib/gem-balance/rank";
import type { Person } from "@/lib/gem-balance/saved";
import { ElementRadar } from "../_components/ElementRadar";
import { chongNow } from "../_components/ChongCard";
import { ZODIAC_LABEL } from "@/lib/gem-balance/deep";
import type { Engine } from "../_components/load-engine";
import { GEM_URI, STEM_URI } from "../_components/art";
import type { Sub } from "../_components/Nav";
import { BTN_GO, BTN_PLAIN, CARD, CARD_MAIN, FOCUS, H1, H2, H3, SMALL, SOFT } from "../_components/ui";

const PILLAR_NAMES = [["year", "ปี"], ["month", "เดือน"], ["day", "วัน"], ["hour", "ยาม"]] as const;
const stemElement = (c: string): Element => EL[Math.floor(STEM_CHARS.indexOf(c) / 2)];
// ธาตุของราศีล่าง = ธาตุแฝงตัวหลัก
const BRANCH_ELEMENT: Element[] = ["water", "earth", "wood", "wood", "earth", "fire", "fire", "earth", "metal", "metal", "earth", "water"];

const VIEWS = [["persona", "นิสัยและความถนัด"], ["element", "ธาตุ"]] as const;

function Profile({ r, goal, others, split }: { r: Reading; goal: Goal; others: Record<Element, number>; split: [number, number][] }) {
  const k = STEM_CHARS.indexOf(r.dayMaster.stem), me = r.dayMaster.element;
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("persona");
  const roleOrder = EL.map((_, i) => EL[(EL.indexOf(me) + i) % 5]);
  const values = view === "element" ? r.shares : others;
  const ranked = roleOrder.map((e, i) => ({ e, i })).sort((a, b) => others[b.e] - others[a.e]);
  const list = (a: Element[], ok: boolean) =>
    a.map((e) => (
      <div key={e} className="grid justify-items-start gap-1 border-t border-[var(--gq-divider)] py-2.5 first-of-type:border-t-0">
        <span className="rounded-full border-l-4 bg-[var(--gq-divider)] px-3 text-sm font-semibold" style={{ borderColor: ECOL[e] }}>{TH[e]} {EN[e]}</span>
        <p className="text-[15px]">{elementAdvice(r, goal, e, ok)}</p>
      </div>
    ));
  return (
    <section className={CARD}>
      <h3 className={H3}>กราฟดวงของคุณ</h3>
      <div role="group" aria-label="เลือกมุมมองกราฟ" className="grid grid-cols-2 gap-1 rounded-[14px] bg-[var(--gq-divider)] p-1">
        {VIEWS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`min-h-[44px] rounded-[11px] text-[15px] font-semibold ${FOCUS} ${view === id ? "bg-white text-[var(--gq-burgundy)] shadow" : "text-[var(--gq-text-muted)]"}`}>
            {label}
          </button>
        ))}
      </div>
      <ElementRadar
        me={me}
        values={values}
        labels={roleOrder.map((e, i) => (view === "element" ? `ธาตุ${TH[e]}` : SIDES[i].persona))}
      />
      {view === "persona" && (
        <>
          <h3 className={H3}>พรสวรรค์เด่น {Math.min(3, ranked.filter((x) => others[x.e] > 0).length)} อันดับ</h3>
          <ol className="grid gap-3">
            {ranked.filter((x) => others[x.e] > 0).slice(0, 3).map((x, n) => {
              // สองแบบในด้านเดียวกันใกล้กัน (ไม่เกิน 60:40) = บอกทั้งคู่
              const [same, opposite] = split[x.i];
              const types = Math.abs(same - opposite) <= 0.2 * (same + opposite) ? SIDES[x.i].types : [SIDES[x.i].types[same > opposite ? 0 : 1]];
              return (
                <li key={x.e}>
                  <p className="font-semibold">{n + 1}. {types.map((t) => t.name).join(" และ ")}</p>
                  <p className={SMALL}>ด้าน{SIDES[x.i].persona} ({others[x.e]}%)</p>
                  {types.map((t) => <p key={t.name}>{t.text}</p>)}
                </li>
              );
            })}
          </ol>
          <p className={SOFT}>ด้านที่ฝึกเพิ่มได้: {SIDES[ranked[4].i].persona} ({others[ranked[4].e]}%)</p>
          <p className={SMALL}>คิดจากธาตุรอบตัวคุณในดวง ตามความเชื่อปาจื้อ ใช้เป็นแนวรู้จักตัวเอง{r.pillars.hour ? "" : " · ยังไม่ทราบเวลาเกิด ผลอาจเปลี่ยนได้"}</p>
        </>
      )}
      <div hidden={view !== "element"} className={view === "element" ? "grid gap-3" : undefined}>
      <p className={SMALL}>{r.pillars.hour ? "" : "คิดจาก 3 เสาที่ทราบ · "}ธาตุที่น้อยไม่ได้แปลว่าต้องเติมเสมอ ต้องดูความแข็งอ่อนของดวงประกอบ</p>
      {r.useful.length ? (
        <>
          <p className={SMALL}>อ่านตามเรื่อง: {GOAL_NAME[goal]}</p>
          <div><h3 className={H3}>ธาตุที่ควรส่งเสริม</h3>{list(sortElements(r, r.useful), true)}</div>
          <div><h3 className={H3}>ธาตุที่ควรระวัง</h3>{list(sortElements(r, r.avoid), false)}</div>
        </>
      ) : (
        <>
          <h3 className={H3}>ดวงค่อนข้างสมดุล</h3>
          <p>ไม่มีธาตุที่ต้องส่งเสริมหรือระวังเป็นพิเศษ{r.climate ? ` ถ้าอยากเลือกสักธาตุ ธาตุ${TH[r.climate]}เข้ากับฤดูเกิดของคุณ` : ""}</p>
        </>
      )}
      </div>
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
            {useful && <circle cx={x} cy={y} r={mine ? 47 : 39} fill="none" stroke="#2F6130" strokeWidth="3" strokeDasharray="5 4" />}
            <text x={x} y={y + 1} textAnchor="middle" fill="#fff" fontWeight="600" fontSize="20">{TH[e]}</text>
            <text x={x} y={y + 21} textAnchor="middle" fill="#fff" fontSize="18">{mine ? "คุณ" : HAN[e]}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Chart({ r }: { r: Reading }) {
  const row = (label: string, han: string, n: 0 | 1) => (
    <tr>
      <th scope="row" className="text-sm leading-tight">{label}<br /><span lang="zh">{han}</span></th>
      {PILLAR_NAMES.map(([k]) => {
        const v = r.pillars[k];
        if (!v) return <td key={k} className="rounded-xl border border-[var(--gq-border)] py-2 align-top"><b className="block text-3xl">?</b><span className={SMALL}>ไม่ทราบ</span></td>;
        const c = v[n], e = n ? BRANCH_ELEMENT[BRANCH_CHARS.indexOf(c)] : stemElement(c);
        return (
          <td key={k} className={`rounded-xl border py-2 align-top ${k === "day" && !n ? "border-2 border-[var(--gq-text)]" : "border-[var(--gq-border)]"}`}>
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
  engine: Engine;
  person: Person;
  r: Reading;
  onSub: (s: Sub) => void;
  onGems: () => void;
  /** การ์ด "ถามบ่อย" อยู่ต่อจากสรุปผล */
  faq: React.ReactNode;
}) {
  const { r, person, engine } = props;
  const { goal, input } = person;
  const me = TH[r.dayMaster.element], s = r.strength, unknown = input.hh === null;
  const k = STEM_CHARS.indexOf(r.dayMaster.stem);
  const notes = confidenceNotes(r, unknown);
  const { year, zodiac } = chongNow(engine, r);
  const all = r.top.length === 6;

  return (
    <div className="grid gap-5 p-4">
      <section className={CARD_MAIN} aria-label="สรุปผลของคุณ">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className={SOFT}>คุณคือ</p>
            <h1 tabIndex={-1} className={H1}><span lang="zh">{r.dayMaster.stem}{HAN[r.dayMaster.element]}</span> {me}{k % 2 ? "หยิน" : "หยาง"}</h1>
            <p className={SOFT}>{k % 2 ? "Yin" : "Yang"} {EN[r.dayMaster.element]} · เปรียบเหมือน{STEM_IMAGE[k]}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={STEM_URI[k]} alt={STEM_IMAGE[k]} className="w-20 flex-none rounded-2xl bg-[#F6EFE4] p-1.5" />
        </div>
        <p className={SMALL}>เกิด {when(input)}</p>
        <div>
          <p className="line-clamp-2">{PERSONA[k].nature}</p>
          <button type="button" className={`min-h-11 font-semibold text-[var(--gq-burgundy)] ${FOCUS}`} onClick={() => props.onSub("me")}>อ่านตัวตนของคุณต่อ ›</button>
        </div>
        <div className="grid gap-2 rounded-[14px] bg-[var(--gq-ivory)] p-3.5">
          <p className={SOFT}>พลอยประจำตัว</p>
          <ul className="flex flex-wrap gap-3">
            {r.top.map((id: GemId) => (
              <li key={id} className="grid justify-items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={GEM_URI[id]} alt="" className={all ? "w-10" : "w-16"} />
                <span className="text-sm font-semibold">{GEMS.find((g) => g.id === id)!.th}</span>
              </li>
            ))}
          </ul>
          {all && <p className={SMALL}>เข้ากับดวงคุณเท่ากันทุกชนิด</p>}
        </div>
        <button type="button" className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#8F857B] px-3 text-left font-semibold ${FOCUS}`} onClick={() => props.onSub("year")}>
          <span>ปี {year + 543} ตามปีเกิด: <span className={zodiac ? "text-[#8A4B08]" : "text-[#1F5132]"}>{ZODIAC_LABEL[zodiac ?? "none"]}</span></span>
          <span aria-hidden="true">›</span>
        </button>
        <button type="button" className={BTN_GO} onClick={props.onGems}>ดูพลอยของคุณ</button>
      </section>

      {props.faq}

      <Profile r={r} goal={goal} others={engine.otherShares(r.pillars)} split={engine.polaritySplit(r.pillars)} />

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
              <i className="absolute -top-1.5 -ml-[3px] h-[26px] w-1.5 rounded-full bg-[var(--gq-text)]" style={{ left: `${s.pct}%` }} />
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
      <p className={SMALL}>ผลนี้คำนวณตามหลักปาจื้อและการเทียบสีพลอยกับธาตุของ GEM BALANCE เป็นความเชื่อส่วนบุคคล ไม่มีหลักฐานทางวิทยาศาสตร์รองรับ และไม่รับประกันผลด้านการเงิน การงาน ความรัก หรือสุขภาพ โปรดใช้วิจารณญาณ</p>
    </div>
  );
}

/** ท้ายหน้าร่วมของทุกแท็บย่อย */
export function ResultActions(props: { onOther: () => void; onEdit: () => void; wipe: React.ReactNode }) {
  return (
    <div className="grid gap-2.5 px-4 pb-8">
      <button type="button" className={BTN_PLAIN} onClick={props.onOther}>ทำแบบทดสอบของอีกคน</button>
      <button type="button" className={BTN_PLAIN} onClick={props.onEdit}>แก้ข้อมูลเกิด</button>
      {props.wipe}
    </div>
  );
}

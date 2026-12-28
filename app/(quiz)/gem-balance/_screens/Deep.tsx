"use client";
// ดูดวงเชิงลึก · เปิดฟรีทุกหมวด (เจ้าของสั่ง 25 ธ.ค. 69 ให้ซินแสและหลายคนลอง)
import { useMemo, useState, type ReactNode } from "react";
import { ANIMALS, BRANCH_CHARS, DAY_LABEL, MONTHS, STEM_CHARS, TH } from "@/lib/gem-balance/copy";
import { bestDays, elementExtremes, favourElements, LUCK_SHOWN, moneyPace, monthName, months, SHORT_MONTH, spouseElement, yearGem, yearReading } from "@/lib/gem-balance/deep";
import { BODY, CAREERS, COLOURS, ELEMENT_NATURE, ELEMENT_ROLE, FAVOUR_WHY, HOURS, LOVE_TIP, LOVE_WHY, PARTNER, PERSONA, SELF_NOTE, SPOUSE_WHY, WORK_STYLE } from "@/lib/gem-balance/deep-copy";
import type { Reading } from "@/lib/gem-balance/engine";
import { EL, GEMS } from "@/lib/gem-balance/rank";
import { toBirth, type Person } from "@/lib/gem-balance/saved";
import type { Engine } from "../_components/load-engine";
import { GEM_URI } from "../_components/art";
import { makeYearCard, type YearCardData } from "../card-image";
import { SaveImage } from "../_components/ResultCard";
import { LuckYears, MonthGrid, type Drill } from "./LuckYears";
import { BTN_PLAIN, H2, H3, SMALL, SOFT, WARN } from "../_components/ui";

const ROWS = [["work", "การงาน"], ["money", "การเงิน"], ["love", "ความรัก"], ["express", "การพูดและไอเดีย"], ["learn", "เรียนรู้และคนช่วยเหลือ"], ["self", "เพื่อนและหุ้นส่วน"]] as const;

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <li className="grid gap-0.5">
      <span className="flex justify-between font-semibold"><span>{label}</span><span>{value}%</span></span>
      <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-[var(--gq-divider)]">
        <span className="block h-full rounded-full bg-[var(--gq-burgundy)]" style={{ width: `${value}%` }} />
      </span>
    </li>
  );
}

// หัวหมวดสีต่างกัน + ตราอักษรจีน ให้เลื่อนหาได้เร็ว · [สีตรา/กรอบ, พื้นแถบหัว] — ตัวอักษรบนตราเป็นสีขาว ต้องเป็นสีเข้ม
const HUE = {
  self: ["#8E1C24", "#F8E6E4"], work: ["#1F4E79", "#E3EEF8"], love: ["#A0305C", "#FBE4ED"], year: ["#8A4B08", "#FCEBD5"],
  month: ["#14635C", "#DFF1EE"], money: ["#6E5A00", "#FBF1C9"], days: ["#2F6130", "#E5F1DD"], colour: ["#5B3A8E", "#EEE6F8"],
  body: ["#3F5560", "#E6EDF0"], luck: ["#6D4233", "#F4E8E1"],
} as const;

function Section({ hue, han, title, children }: { hue: keyof typeof HUE; han: string; title: string; children: ReactNode }) {
  const [ink, tint] = HUE[hue];
  return (
    <section data-hue={hue} className="min-w-0 scroll-mt-28 overflow-hidden rounded-[18px] border-2 bg-white" style={{ borderColor: ink }}>
      <div className="flex items-center gap-3 px-4 py-3" style={{ background: tint }}>
        <span lang="zh" aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full font-quiz-serif text-xl font-semibold text-white" style={{ background: ink }}>{han}</span>
        <h2 className={H2} style={{ color: ink }}>{title}</h2>
      </div>
      <div className="grid gap-3 p-4">{children}</div>
    </section>
  );
}

export type Part = "me" | "year" | "luck" | "gemYear" | "colour" | "days";

export default function DeepScreen(props: { part: Part; engine: Engine; person: Person; r: Reading; drill?: Drill; onDrill?: (d: Drill) => void; onMonth?: (y: number, m: number) => void; onGems?: () => void }) {
  const { engine, person, r } = props;
  const sex = person.input.sex;
  const [pick, setPick] = useState(0);
  const [now] = useState(() => new Date());
  // สองตัวนี้คำนวณหลายรอบ — จอพลอยไม่ได้ใช้ จึงข้าม
  const idle = props.part === "gemYear" || props.part === "colour";
  const list = useMemo(() => (idle ? [] : months(engine, r, now, sex)), [idle, engine, r, now, sex]);
  const best = useMemo(() => (idle ? [] : bestDays(engine, r, now, sex)), [idle, engine, r, now, sex]);
  const y = yearReading(engine, r, now);
  const { year, born, zodiac } = y;
  const yearGz = y.gz;
  const gemId = yearGem(engine, r, yearGz), yGem = GEMS.find((g) => g.id === gemId)!;
  const yearCard: YearCardData = {
    year: year + 543,
    yearAnimal: ANIMALS[BRANCH_CHARS.indexOf(yearGz[1])],
    bornAnimal: ANIMALS[BRANCH_CHARS.indexOf(born)],
    verdict: y.verdict,
    bazi: y.bazi,
    clash: !!zodiac,
    gem: gemId,
  };
  const persona = PERSONA[STEM_CHARS.indexOf(r.dayMaster.stem)];
  const favour = favourElements(r);
  const spouse = spouseElement(r, sex);
  const sel = list[pick];
  const { low, high } = elementExtremes(r);
  const luck = engine.luckPillars(toBirth(person.input));
  const { part } = props;
  const low0 = r.confidence === "low" && <p className={WARN}>ผลดวงนี้มีความมั่นใจต่ำ คำอ่านด้านล่างจึงใช้เป็นแนวคร่าวๆ</p>;
  const note = <p className={SMALL}>คำอ่านและคะแนนเป็นกติกาของ GEM BALANCE ตามแนวปาจื้อ เป็นความเชื่อส่วนบุคคล ไม่มีหลักฐานทางวิทยาศาสตร์รองรับ และไม่รับประกันผลด้านการเงิน การงาน ความรัก หรือสุขภาพ โปรดใช้วิจารณญาณ</p>;

  if (part === "gemYear")
    return (
      <Section hue="year" han="年" title={`พลอยเสริมประจำปี ${year + 543}`}>
        <div className="grid justify-items-center gap-1 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={GEM_URI[gemId]} alt="" className="w-24" />
          <p className="text-xl font-semibold">{yGem.th} ({yGem.name})</p>
          <p className={SMALL}>พลอยที่เข้ากับดวงคุณในปี {year + 543} ใส่เสริมกำลังใจตามความเชื่อ</p>
        </div>
        <SaveImage
          dataKey={JSON.stringify(yearCard)}
          make={(key, serif, sans) => makeYearCard(JSON.parse(key) as YearCardData, serif, sans)}
          fileName={`gem-balance-${yearCard.year}.png`}
          alt={`ปี ${yearCard.year} ${yearCard.verdict} พลอยเสริมประจำปี ${yGem.th}`}
          frame="aspect-[9/16] max-w-[240px]"
          label="บันทึก / แชร์รูป 9:16"
        />
      </Section>
    );

  if (part === "colour")
    return (
      <Section hue="colour" han="色" title="สีและเวลามงคล">
        {favour.map((e) => <p key={e}><b>ธาตุ{TH[e]}: </b>สี{COLOURS[e]} · เวลา {HOURS[e]} น.</p>)}
      </Section>
    );

  if (part === "days")
    return (
      <div className="px-4 pb-8">
        <Section hue="days" han="吉" title="วันเด่นใน 30 วันข้างหน้า">
          {best.map((b) => (
            <p key={b.id}><b>{b.label}: </b>{b.days.map((d) => `${d.t.getDate()} ${SHORT_MONTH[d.t.getMonth()]} (${d.score}%)`).join(" · ")}</p>
          ))}
        </Section>
      </div>
    );

  if (part === "year")
    return (
      <div className="grid gap-5 p-4">
        <h1 tabIndex={-1} className="sr-only">ปี {year + 543}</h1>
        {low0}
        <Section hue="year" han="年" title={`ปี ${year + 543} (ปี${ANIMALS[BRANCH_CHARS.indexOf(yearGz[1])]}) ชงไหม`}>
          <div className="grid justify-items-center gap-1 text-center">
            <p className={SOFT}>ตามปีเกิด · คุณเกิดปี{ANIMALS[BRANCH_CHARS.indexOf(born)]}</p>
            <p className={`text-5xl font-bold leading-tight ${zodiac ? "text-[#8A4B08]" : "text-[#1F5132]"}`}>{y.verdict}</p>
            <p>{y.zodiacLine}</p>
          </div>
          <div className="grid justify-items-center gap-1 border-t border-[var(--gq-divider)] pt-3 text-center">
            <p className={SOFT}>ตามปาจื้อ (ดูจากวันเกิดด้วย)</p>
            <p className={`text-4xl font-bold leading-tight ${y.clashes ? "text-[#8A4B08]" : "text-[#1F5132]"}`}>{y.bazi}</p>
            <p>{y.baziLine}</p>
          </div>
          <p>{y.note}</p>
          <p className={SMALL}>ปาจื้อดูปีเกิดและวันเกิด ชนอย่างละ 50% (กติกาของ GEM BALANCE) จึงอาจไม่ตรงกับการดูจากปีเกิดอย่างเดียว · ไม่ชงไม่ได้แปลว่ารับประกันปีดี · ปีตามปฏิทินจีนเริ่มราววันที่ 4 ก.พ. คนเกิด ม.ค.–ก.พ. บางตำราอาจนับปีนักษัตรต่างกัน</p>
          <button type="button" className={BTN_PLAIN} onClick={props.onGems}>พลอยเสริมประจำปีของคุณ: {yGem.th} ›</button>
        </Section>

        <Section hue="month" han="月" title="12 เดือนข้างหน้า">
          <MonthGrid list={list} pick={pick} onPick={setPick} />
          <h3 className={H3}>{MONTHS[sel.m - 1]} {sel.y + 543}{sel.level !== "normal" ? ` · เดือน${DAY_LABEL[sel.level]}` : ""}</h3>
          <ul className="grid gap-2">{ROWS.map(([id, label]) => <Bar key={id} label={label} value={sel.topics[id]} />)}</ul>
          <p className={SMALL}>แต่ละเดือนของปฏิทินจีนเปลี่ยนราววันที่ 4–8</p>
        </Section>

        <Section hue="money" han="財" title="จังหวะเรื่องเงิน">
          <ul className="grid grid-cols-2 gap-x-3">
            {list.map((p) => <li key={monthName(p)} className="flex justify-between border-b border-[var(--gq-divider)] py-1"><span>{monthName(p)}</span><b>{moneyPace(p.topics.money)}</b></li>)}
          </ul>
          <p className={SMALL}>เป็นจังหวะตามความเชื่อ ไม่ใช่คำแนะนำการลงทุน ตัดสินใจเรื่องเงินจากข้อมูลจริงของคุณ</p>
        </Section>
        {note}
      </div>
    );

  if (part === "luck")
    return (
      <div className="grid gap-5 p-4">
        <h1 tabIndex={-1} className="sr-only">วัยจร 10 ปี</h1>
        {low0}
        <Section hue="luck" han="運" title="วัยจร 10 ปี">
          <p className={SMALL}>แตะช่วง 10 ปีเพื่อดูรายปี แตะปีเพื่อดูรายเดือน แล้วแตะเดือนเพื่อเปิดปฏิทิน</p>
          <LuckYears engine={engine} r={r} sex={sex} luck={luck.slice(0, LUCK_SHOWN)} now={now} drill={props.drill!} onDrill={props.onDrill!} onMonth={props.onMonth!} />
          {person.input.hh === null && <p className={SMALL}>ไม่ทราบเวลาเกิด ปีเริ่มของแต่ละช่วงอาจคลาดได้</p>}
        </Section>
        {note}
      </div>
    );

  return (
    <div className="grid gap-5 p-4">
      <h1 tabIndex={-1} className="sr-only">ตัวตนของคุณ</h1>
      {low0}
      <Section hue="self" han="人" title="คุณเป็นคนแบบไหน">
        <p>{persona.nature}</p>
        <div><h3 className={H3}>เวลาอยู่กับคนอื่น</h3><p>{persona.people}</p></div>
        <div><h3 className={H3}>ตอนเจอแรงกดดัน</h3><p>{persona.stress}</p></div>
        <div><h3 className={H3}>จุดแข็ง</h3><ul className="list-disc pl-5">{persona.good.map((t) => <li key={t}>{t}</li>)}</ul></div>
        <div><h3 className={H3}>จุดที่ควรระวัง</h3><ul className="list-disc pl-5">{persona.watch.map((t) => <li key={t}>{t}</li>)}</ul></div>
        <div><h3 className={H3}>คำแนะนำ</h3><p>{persona.tip}</p></div>
        <p className={SOFT}>{SELF_NOTE[r.strength.level]}</p>
      </Section>

      <Section hue="work" han="業" title="งานที่เข้ากับคุณ">
        <p>{WORK_STYLE[r.strength.level]}</p>
        <p className={SOFT}>ธาตุประจำตัวคุณคือธาตุ{TH[r.dayMaster.element]} · {FAVOUR_WHY[r.strength.level]}</p>
        {favour.map((e) => (
          <div key={e}>
            <h3 className={H3}>ธาตุ{TH[e]} (ในดวง {r.shares[e]}%)</h3>
            <p>{ELEMENT_NATURE[e]} · {ELEMENT_ROLE[(EL.indexOf(e) - EL.indexOf(r.dayMaster.element) + 5) % 5]}</p>
            <p><b>งานที่เข้าทาง: </b>{CAREERS[e]}</p>
          </div>
        ))}
      </Section>

      <Section hue="love" han="愛" title="ความรักและคู่">
        {spouse && sex && (
          <>
            <p><b>คู่ที่ดวงมักดึงดูด: </b>{PARTNER[spouse]}</p>
            <p className={SOFT}>{SPOUSE_WHY[sex]} ของคุณคือธาตุ{TH[spouse]} (ในดวง {r.shares[spouse]}%) · {ELEMENT_NATURE[spouse]}</p>
          </>
        )}
        <p>{LOVE_TIP[r.strength.level]}</p>
        <p className={SOFT}>{LOVE_WHY[r.strength.level]}</p>
      </Section>

      <Section hue="body" han="身" title="ร่างกายตามธาตุ">
        {low.length + high.length === 0 && <p>ธาตุในดวงกระจายค่อนข้างดี ดูแลการกิน การนอน และออกกำลังกายตามปกติ</p>}
        {[...low.map((e) => ["low", e] as const), ...high.map((e) => ["high", e] as const)].map(([k, e]) => (
          <p key={k + e}><b>ธาตุ{TH[e]}{k === "low" ? "น้อย" : "มาก"} ({r.shares[e]}%): </b>ตำราจีนโยงกับ{BODY[e].organs} ควรใส่ใจ: {BODY[e][k]}</p>
        ))}
        <p className={SMALL}>เป็นความเชื่อตามตำราจีน ไม่ใช่การตรวจหรือวินิจฉัยโรค มีอาการให้พบแพทย์ และตรวจสุขภาพตามปกติ</p>
      </Section>
      {note}
    </div>
  );
}

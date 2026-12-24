"use client";
// ดูดวงเชิงลึก · รอบแรกเปิดฟรี · รอบสอง (ร่างกายตามธาตุ, วัยจร) เห็นเฉพาะ ?beta=1
import { useMemo, useState, type ReactNode } from "react";
import { ANIMALS, BRANCH_CHARS, DAY_LABEL, MONTHS, STEM_CHARS, TH, when } from "@/lib/gem-balance/copy";
import { bestDays, elementExtremes, favourElements, moneyPace, months } from "@/lib/gem-balance/deep";
import { BODY, CAREERS, COLOURS, HOURS, LOVE_TIP, LUCK_ROLE, PARTNER, PERSONA, WORK_STYLE, YEAR_NOTE } from "@/lib/gem-balance/deep-copy";
import type { Reading } from "@/lib/gem-balance/engine";
import { EL, GEMS } from "@/lib/gem-balance/rank";
import { toBirth, type Person } from "@/lib/gem-balance/saved";
import type { Engine } from "../_components/load-engine";
import { GEM_URI } from "../_components/art";
import { BTN_GO, BTN_PLAIN, FOCUS, H1, H2, H3, SMALL, SOFT, WARN } from "../_components/ui";

const SHORT_MONTH = "ม.ค. ก.พ. มี.ค. เม.ย. พ.ค. มิ.ย. ก.ค. ส.ค. ก.ย. ต.ค. พ.ย. ธ.ค.".split(" ");
const PACE = { support: "หนุน", normal: "ทรงตัว", careful: "ค่อยๆ ไป" } as const;
const TONE = { support: "bg-[#E4F1E8] text-[#1F5132]", normal: "bg-white", careful: "bg-[#FFF1DA] text-[#6B4300]" };
const ROWS = [["work", "การงาน"], ["money", "การเงิน"], ["love", "ความรัก"], ["express", "การพูดและไอเดีย"], ["learn", "เรียนรู้และคนช่วยเหลือ"], ["self", "เรี่ยวแรงและเพื่อน"]] as const;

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
    <section className="min-w-0 overflow-hidden rounded-[18px] border-2 bg-white" style={{ borderColor: ink }}>
      <div className="flex items-center gap-3 px-4 py-3" style={{ background: tint }}>
        <span lang="zh" aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-full font-quiz-serif text-xl font-semibold text-white" style={{ background: ink }}>{han}</span>
        <h2 className={H2} style={{ color: ink }}>{title}</h2>
      </div>
      <div className="grid gap-3 p-4">{children}</div>
    </section>
  );
}

export default function DeepScreen(props: { engine: Engine; person: Person; r: Reading; onBack: () => void; onCalendar: () => void }) {
  const { engine, person, r } = props;
  const sex = person.input.sex;
  const [pick, setPick] = useState(0);
  const beta = new URLSearchParams(window.location.search).has("beta");
  const [now] = useState(() => new Date());
  const list = useMemo(() => months(engine, r, now, sex), [engine, r, now, sex]);
  const best = useMemo(() => bestDays(engine, r, now, sex), [engine, r, now, sex]);
  // ปีถัดไปเมื่อเหลือปีนี้น้อยกว่า 3 เดือน
  const year = now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0);
  const yearGz = engine.daily(null, year, 6, 15).year;
  const yr = engine.rate(r, yearGz);
  const persona = PERSONA[STEM_CHARS.indexOf(r.dayMaster.stem)];
  const favour = favourElements(r);
  const dm = EL.indexOf(r.dayMaster.element);
  const spouse = sex ? EL[(dm + (sex === "male" ? 2 : 3)) % 5] : null;
  const sel = list[pick];
  const gems = r.gems.filter((g) => g.status === "recommended" || g.status === "suitable").slice(0, 3);
  const { low, high } = elementExtremes(r);
  const luck = beta ? engine.luckPillars(toBirth(person.input)) : [];
  const palaces = (k: ("year" | "day")[]) => k.map((x) => (x === "year" ? `ปีนักษัตรเกิดของคุณ (${ANIMALS[BRANCH_CHARS.indexOf(r.pillars.year[1])]})` : "วันเกิดของคุณ (เรือนคู่)")).join("และ");
  const monthName = (p: { y: number; m: number }) => `${SHORT_MONTH[p.m - 1]} ${String(p.y + 543).slice(2)}`;

  return (
    <div className="grid gap-5 p-4 pb-10">
      <section className="grid gap-1.5">
        <h1 tabIndex={-1} className={H1}>ดูดวงเชิงลึก</h1>
        <p className={SOFT}>เกิด {when(person.input)}</p>
        {r.confidence === "low" && <p className={WARN}>ผลดวงนี้มีความมั่นใจต่ำ คำอ่านด้านล่างจึงใช้เป็นแนวคร่าวๆ</p>}
      </section>

      <Section hue="self" han="人" title="คุณเป็นคนแบบไหน">
        <p>{persona.nature}</p>
        <div><h3 className={H3}>จุดแข็ง</h3><p>{persona.good}</p></div>
        <div><h3 className={H3}>จุดที่ควรระวัง</h3><p>{persona.watch}</p></div>
      </Section>

      <Section hue="work" han="業" title="งานที่เข้ากับคุณ">
        <p>{WORK_STYLE[r.strength.level]}</p>
        {favour.map((e) => <p key={e}><b>ธาตุ{TH[e]}: </b>{CAREERS[e]}</p>)}
      </Section>

      <Section hue="love" han="愛" title="ความรักและคู่">
        {spouse && <p><b>คู่ที่ดวงมักดึงดูด: </b>{PARTNER[spouse]}</p>}
        <p>{LOVE_TIP[r.strength.level]}</p>
      </Section>

      <Section hue="year" han="年" title={`ปี ${year + 543} (ปี${ANIMALS[BRANCH_CHARS.indexOf(yearGz[1])]})`}>
        <p>{yr.clash.length ? `ปีนี้ชงกับ${palaces(yr.clash)} ${YEAR_NOTE.clash}` : yr.combine.length ? `ปีนี้สมพงษ์กับ${palaces(yr.combine)} ${YEAR_NOTE.combine}` : YEAR_NOTE[yr.level]}</p>
        <p className={SMALL}>ปีตามปฏิทินจีนเริ่มราววันที่ 4 ก.พ.</p>
      </Section>

      <Section hue="month" han="月" title="12 เดือนข้างหน้า">
        <div className="grid grid-cols-4 gap-1.5">
          {list.map((p, i) => (
            <button key={monthName(p)} type="button" aria-pressed={i === pick} onClick={() => setPick(i)} className={`grid justify-items-center rounded-xl border border-[var(--gq-border)] py-1.5 leading-tight ${TONE[p.level]} ${i === pick ? "ring-[3px] ring-inset ring-[var(--gq-burgundy)]" : ""} ${FOCUS}`}>
              <b className="text-sm font-semibold">{monthName(p)}</b>
              <span className="text-lg font-semibold">{p.score}</span>
              <span className="text-xs">{PACE[p.level]}</span>
            </button>
          ))}
        </div>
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

      <Section hue="days" han="吉" title="วันเด่นใน 30 วันข้างหน้า">
        {best.map((b) => (
          <p key={b.id}><b>{b.label}: </b>{b.days.map((d) => `${d.t.getDate()} ${SHORT_MONTH[d.t.getMonth()]} (${d.score}%)`).join(" · ")}</p>
        ))}
      </Section>

      <Section hue="colour" han="色" title="สี เวลา และพลอยที่เข้ากับคุณ">
        {favour.map((e) => <p key={e}><b>ธาตุ{TH[e]}: </b>สี{COLOURS[e]} · เวลา {HOURS[e]} น.</p>)}
        <ul className="flex flex-wrap gap-3">
          {gems.map((g) => {
            const x = GEMS.find((s) => s.id === g.id)!;
            return (
              <li key={g.id} className="grid justify-items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={GEM_URI[g.id]} alt="" className="w-16" />
                <span className="font-semibold">{x.th}</span>
              </li>
            );
          })}
        </ul>
      </Section>

      {beta && (
        <>
          <p className={WARN}>ส่วนด้านล่างเป็นรุ่นทดสอบ รอซินแสตรวจ ยังไม่เปิดให้คนทั่วไป</p>
          <Section hue="body" han="身" title="ร่างกายตามธาตุ">
            {low.length + high.length === 0 && <p>ธาตุในดวงกระจายค่อนข้างดี ดูแลการกิน การนอน และออกกำลังกายตามปกติ</p>}
            {[...low.map((e) => ["low", e] as const), ...high.map((e) => ["high", e] as const)].map(([k, e]) => (
              <p key={k + e}><b>ธาตุ{TH[e]}{k === "low" ? "น้อย" : "มาก"} ({r.shares[e]}%): </b>ตำราจีนโยงกับ{BODY[e].organs} ควรใส่ใจ: {BODY[e][k]}</p>
            ))}
            <p className={SMALL}>เป็นความเชื่อตามตำราจีน ไม่ใช่การตรวจหรือวินิจฉัยโรค มีอาการให้พบแพทย์ และตรวจสุขภาพตามปกติ</p>
          </Section>
          <Section hue="luck" han="運" title="วัยจร 10 ปี">
            {luck.slice(0, 8).map((p) => {
              const on = now.getFullYear() >= p.from && now.getFullYear() <= p.to;
              const x = engine.rate(r, p.gz);
              const role = (EL.indexOf(EL[Math.floor(STEM_CHARS.indexOf(p.gz[0]) / 2)]) - dm + 5) % 5;
              return (
                <div key={p.from} className={`rounded-[14px] border p-3 ${on ? "border-2 border-[var(--gq-burgundy)]" : "border-[var(--gq-border)]"}`}>
                  <p className="flex justify-between font-semibold"><span>พ.ศ. {p.from + 543}–{p.to + 543} <span lang="zh">{p.gz}</span></span><span>{x.score} · {PACE[x.level]}</span></p>
                  <p className={SOFT}>{LUCK_ROLE[role]}{on ? " (ช่วงปัจจุบัน)" : ""}</p>
                </div>
              );
            })}
            {person.input.hh === null && <p className={SMALL}>ไม่ทราบเวลาเกิด ปีเริ่มของแต่ละช่วงอาจคลาดได้</p>}
          </Section>
        </>
      )}

      <div className="grid gap-2.5">
        <button type="button" className={BTN_GO} onClick={props.onCalendar}>ดูปฏิทินของฉัน</button>
        <button type="button" className={BTN_PLAIN} onClick={props.onBack}>กลับไปผลดวง</button>
      </div>
      <p className={SMALL}>คำอ่านและคะแนนเป็นกติกาของ GEM BALANCE ตามแนวปาจื้อ เป็นความเชื่อส่วนบุคคล ไม่มีหลักฐานทางวิทยาศาสตร์รองรับ และไม่รับประกันผลด้านการเงิน การงาน ความรัก หรือสุขภาพ โปรดใช้วิจารณญาณ</p>
    </div>
  );
}

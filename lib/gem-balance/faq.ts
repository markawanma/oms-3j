// คำตอบ "ถามบ่อย" — ประกอบจากฟังก์ชันและข้อความเดิมของจอรายละเอียดเท่านั้น ไม่มีกติกา/คะแนนใหม่
// pure · รับ engine เป็นพารามิเตอร์ (ห้าม import engine/lunar ตรง)
import { bestGemsText, dayAdvice, DAY_BADGE, STEM_CHARS, TH, why } from "./copy";
import {
  bestDays, favourElements, LUCK_SHOWN, luckRole, mainLuck, moneyPace, monthName, months, PACE, SHORT_MONTH,
  spouseElement, viewYear, yearReading, type Period,
} from "./deep";
import { CAREERS, COLOURS, HOURS, LOVE_TIP, PARTNER, PERSONA, WORK_STYLE } from "./deep-copy";
import type { Reading } from "./engine";
import type { FaqId } from "./faq-ids";
import { GEMS, type GemId } from "./rank";
import { toBirth, type Person } from "./saved";

export type FaqCat = "day" | "work" | "love" | "self" | "gem";
export const FAQ_CATS: readonly (readonly [FaqCat, string])[] = [["day", "วันดี"], ["work", "งาน-เงิน"], ["love", "ความรัก"], ["self", "ตัวตน"], ["gem", "พลอย"]];
export const FAQ_BY_CAT: Record<FaqCat, readonly FaqId[]> = {
  day: ["day_best", "day_today", "day_months", "day_chong"],
  work: ["work_outlook", "money_outlook", "work_career"],
  love: ["love_partner", "love_outlook"],
  self: ["self_strength", "self_decade"],
  gem: ["gem_wear", "gem_liked", "gem_colour", "gem_finger", "gem_order"],
};

/** ปุ่มในคำตอบพาไปไหน */
export type FaqGo = "calendar" | "year" | "me" | "luck" | "gems" | "edit" | "ring";
/** ส่วน (data-hue) ที่ปุ่มในคำตอบต้องเลื่อนไปถึง */
export type FaqTarget = "days" | "month" | "money" | "work" | "love" | "liked" | "colour";
export interface FaqLine {
  head?: string;
  text: string;
}
export interface FaqAnswer {
  lines: FaqLine[];
  go: FaqGo;
  target?: FaqTarget;
  button: string;
  /** ความมั่นใจของดวงต่ำ และคำตอบนี้มาจากดวง */
  warn: boolean;
}

export interface FaqContext {
  engine: typeof import("./engine");
  r: Reading;
  person: Person;
  now: Date;
}

const BALANCED_NOTE = "ดวงคุณค่อนข้างสมดุล จึงเลือกจากธาตุที่ดวงมีน้อยครับ";
const gemTh = (id: GemId) => GEMS.find((g) => g.id === id)!.th;
/** ข้อที่คำตอบไม่ได้คำนวณจากดวง */
const NOT_FROM_CHART: readonly FaqId[] = ["gem_liked", "gem_finger", "gem_order"];

/** เดือนคะแนนสูงสุด 3 และต่ำสุด 2 ของเรื่องนั้น (เสมอที่ขอบ = แสดงครบ · เดือนหนึ่งอยู่ได้กลุ่มเดียว · แสดงตามลำดับเวลา) */
export function outlook(list: Period[], topic: "work" | "love"): FaqLine[] {
  const sorted = list.map((p) => p.topics[topic]).sort((a, b) => b - a);
  const top = sorted[2], low = sorted[sorted.length - 2];
  // ขอบสองกลุ่มเป็นคะแนนเดียวกัน = เดือนคะแนนนั้นไม่ใช่ทั้งสูงสุดและต่ำสุด
  const flat = top === low ? top : null;
  const show = (keep: (score: number) => boolean) =>
    list.filter((p) => keep(p.topics[topic])).map((p) => `${monthName(p)} (${p.topics[topic]}%)`).join(" · ");
  const high = show((x) => (flat === null ? x >= top : x > flat));
  const least = show((x) => (flat === null ? x <= low : x < flat));
  return [
    ...(high ? [{ head: "คะแนนสูงสุด", text: high }] : []),
    ...(least ? [{ head: "คะแนนต่ำสุด", text: least }] : []),
    ...(flat === null ? [] : [{ text: high || least ? `เดือนอื่นทรงตัวเท่ากันที่ ${flat}% ครับ` : `คะแนนทรงตัวเท่ากันทั้ง 12 เดือนที่ ${flat}% ครับ` }]),
  ];
}

type Body = Omit<FaqAnswer, "warn">;

function body(id: FaqId, { engine, r, person, now }: FaqContext): Body {
  const sex = person.input.sex;
  const year = viewYear(now);
  const next12 = () => months(engine, r, now, sex);
  const balanced: FaqLine[] = r.useful.length ? [] : [{ text: BALANCED_NOTE }];
  const toYear = { go: "year" as const, target: "month" as const, button: "ดูรายเดือนในแท็บปี" };
  const noSex = (ask: string): Body => ({ lines: [{ text: LOVE_TIP[r.strength.level] }, { text: ask }], go: "edit", button: "แก้ข้อมูลเกิด" });

  switch (id) {
    case "day_best":
      return {
        lines: bestDays(engine, r, now, sex).map((b) => ({
          head: b.label,
          text: b.days.map((d) => `${d.t.getDate()} ${SHORT_MONTH[d.t.getMonth()]} (${d.score}%)`).join(" · "),
        })),
        go: "calendar",
        target: "days",
        button: "เปิดปฏิทินของคุณ",
      };
    case "day_today": {
      const q = engine.daily(r, now.getFullYear(), now.getMonth() + 1, now.getDate());
      const a = dayAdvice(q);
      return {
        lines: [
          { head: "คะแนนพลังงานของวันนี้", text: `${q.score}/100 · ${DAY_BADGE[q.level!]}` },
          { head: "ควรทำ", text: a.ok.join(" · ") },
          { head: "ควรเลี่ยง", text: a.no.join(" · ") },
        ],
        go: "calendar",
        button: "เปิดปฏิทินวันนี้",
      };
    }
    case "day_months": {
      const list = next12();
      const of = (level: "support" | "careful") => list.filter((p) => p.level === level).map(monthName).join(" · ");
      const good = of("support"), care = of("careful");
      return {
        lines: good || care
          ? [
              { head: `เดือน${PACE.support}`, text: good || "ไม่มีเดือนที่เข้าเกณฑ์นี้ครับ" },
              { head: `เดือนที่ควร${PACE.careful}`, text: care || "ไม่มีเดือนที่เข้าเกณฑ์นี้ครับ" },
            ]
          : [{ text: `12 เดือนข้างหน้าอยู่ในระดับ${PACE.normal}ทุกเดือน ดูคะแนนรายเดือนได้ในแท็บปีครับ` }],
        ...toYear,
      };
    }
    case "day_chong": {
      const y = yearReading(engine, r, now);
      return {
        lines: [
          { head: "ตามปีเกิด", text: `${y.verdict} · ${y.zodiacLine}` },
          { head: "ตามปาจื้อ", text: `${y.bazi} · ${y.baziLine}` },
          { text: y.note },
        ],
        go: "year",
        button: `ดูรายละเอียดปี ${year + 543}`,
      };
    }
    case "work_outlook":
      return { lines: outlook(next12(), "work"), ...toYear };
    case "money_outlook": {
      const list = next12();
      const lines: FaqLine[] = [80, 50, 0]
        .map((probe) => moneyPace(probe))
        .map((pace) => ({ head: pace, text: list.filter((p) => moneyPace(p.topics.money) === pace).map(monthName).join(" · ") }))
        .filter((l) => l.text);
      return { lines: [...lines, { text: "ตามความเชื่อ ไม่ใช่คำแนะนำการลงทุน" }], ...toYear, target: "money" };
    }
    case "work_career":
      return {
        lines: [
          { text: WORK_STYLE[r.strength.level] },
          ...favourElements(r).map((e) => ({ head: `ธาตุ${TH[e]}`, text: CAREERS[e] })),
          ...balanced,
        ],
        go: "me",
        target: "work",
        button: "ดูงานที่เข้ากับคุณ",
      };
    case "love_partner": {
      const spouse = spouseElement(r, sex);
      if (!spouse) return noSex("เพิ่มเพศเพื่อดูคู่ที่ดวงมักดึงดูด");
      return {
        lines: [{ head: "คู่ที่ดวงมักดึงดูด", text: PARTNER[spouse] }, { text: LOVE_TIP[r.strength.level] }],
        go: "me",
        target: "love",
        button: "ดูความรักและคู่",
      };
    }
    case "love_outlook":
      // ไม่มีเพศ คะแนนความรักรายเดือนขาดส่วนธาตุคู่ จึงไม่แสดงตัวเลข
      return sex ? { lines: outlook(next12(), "love"), ...toYear } : noSex("เพิ่มเพศเพื่อดูความรักรายเดือนครับ");
    case "self_strength": {
      const p = PERSONA[STEM_CHARS.indexOf(r.dayMaster.stem)];
      return {
        lines: [{ head: "จุดแข็ง", text: p.good.join(" · ") }, { head: "คำแนะนำ", text: p.tip }],
        go: "me",
        button: "อ่านตัวตนของคุณ",
      };
    }
    case "self_decade": {
      const luck = engine.luckPillars(toBirth(person.input)).slice(0, LUCK_SHOWN);
      const at = now.getFullYear(), p = mainLuck(luck, at), x = engine.rate(r, p.gz);
      const when = at < p.from ? "ช่วงที่จะมาถึง" : at > p.to ? "ช่วงล่าสุดที่แสดง (ผ่านมาแล้ว)" : "ช่วงปัจจุบัน";
      return {
        lines: [
          { head: when, text: `พ.ศ. ${p.from + 543}–${p.to + 543} · ${x.score} · ${PACE[x.level]}` },
          { text: luckRole(r, p.gz) },
          ...(person.input.hh === null ? [{ text: "ไม่ทราบเวลาเกิด ปีเริ่มของแต่ละช่วงอาจคลาดได้" }] : []),
        ],
        go: "luck",
        button: "ดูวัยจร 10 ปี",
      };
    }
    case "gem_wear": {
      const top = r.gems.find((g) => g.id === r.top[0])!;
      return {
        lines: [
          { text: bestGemsText(r.top) },
          r.top.length === 6
            ? { text: "ดูเหตุผลของแต่ละเม็ดได้ในแท็บดูพลอยครับ" }
            : { head: gemTh(top.id), text: why(top, r, person.goal) },
        ],
        go: "gems",
        button: "ดูพลอยของคุณ",
      };
    }
    case "gem_liked":
      // ข้อความตายตัวที่เจ้าของเคาะ · รายละเอียดคู่สีอยู่ที่ "อยากใส่สีที่ชอบ" ในแท็บดูพลอย
      return {
        lines: [{ text: "ใส่ได้ครับ เลือกสีที่ชอบ แล้วเราบอกให้ว่าใส่เดี่ยวได้เลย หรือควรจับคู่กับพลอยเม็ดไหน" }],
        go: "gems",
        target: "liked",
        button: "ลองเลือกสีที่ชอบ",
      };
    case "gem_colour":
      return {
        lines: [...favourElements(r).map((e) => ({ head: `ธาตุ${TH[e]}`, text: `สี${COLOURS[e]} · เวลา ${HOURS[e]} น.` })), ...balanced],
        go: "gems",
        target: "colour",
        button: "ดูสีและเวลามงคล",
      };
    case "gem_finger":
      return { lines: [{ text: "ดูความหมายของแต่ละนิ้วก่อนเลือกได้ที่หน้านี้ครับ" }], go: "ring", button: "เปิดหน้าใส่แหวนนิ้วไหนดี" };
    case "gem_order":
      return {
        lines: [{ text: "เลือกพลอย แล้วเลือกแบบแหวนได้เลย ถ้าต้องการสั่งผลิต ทัก LINE ได้เลยครับ แอดมินจะแจ้งราคาและระยะเวลาให้" }],
        go: "gems",
        button: "เลือกพลอยของคุณ",
      };
  }
}

export function faqAnswer(id: FaqId, ctx: FaqContext): FaqAnswer {
  return { ...body(id, ctx), warn: ctx.r.confidence === "low" && !NOT_FROM_CHART.includes(id) };
}

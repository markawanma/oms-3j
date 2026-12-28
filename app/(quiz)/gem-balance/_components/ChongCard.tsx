import { ZODIAC_LABEL, zodiacClash } from "@/lib/gem-balance/deep";
import type { Reading } from "@/lib/gem-balance/engine";
import type { Engine } from "./load-engine";
import { BTN_PLAIN, CARD_MAIN, H2 } from "./ui";

/** คนที่มาจากหน้าปีชง: ตอบ "ปีนี้ชงไหม" บนหน้าผลเลย (คิดปีและนักษัตรแบบเดียวกับหน้าเชิงลึก) */
/** ปีที่กำลังดู (เหลือไม่ถึง 3 เดือน = ปีหน้า) และผลชงตามปีเกิด */
export function chongNow(engine: Engine, r: Reading, now = new Date()) {
  const year = now.getFullYear() + (now.getMonth() >= 9 ? 1 : 0);
  return { year, zodiac: zodiacClash(r.pillars.year[1], engine.daily(null, year, 6, 15).year[1]) };
}

export function ChongCard({ engine, r, onDeep }: { engine: Engine; r: Reading; onDeep: () => void }) {
  const { year, zodiac } = chongNow(engine, r);
  return (
    <section aria-label="ปีชงของคุณ" className={`${CARD_MAIN} mx-4 mt-4 text-center`}>
      <h2 className={H2}>ปี {year + 543} ของคุณ</h2>
      <p className={`text-4xl font-bold leading-tight ${zodiac ? "text-[#8A4B08]" : "text-[#1F5132]"}`}>{ZODIAC_LABEL[zodiac ?? "none"]}</p>
      <p>{zodiac === "direct" ? "ปีตรงข้ามกับปีเกิดของคุณ" : zodiac === "shared" ? "ไม่ได้ชงตรง แต่อยู่ในกลุ่มปีที่ชงร่วม" : "ปีเกิดของคุณไม่อยู่ในกลุ่มปีชง"}</p>
      <button type="button" className={BTN_PLAIN} onClick={onDeep}>ดูรายละเอียดและพลอยประจำปี</button>
    </section>
  );
}

import { chongNow, ZODIAC_LABEL, ZODIAC_LINE } from "@/lib/gem-balance/deep";
import type { Reading } from "@/lib/gem-balance/engine";
import type { Engine } from "./load-engine";
import { BTN_PLAIN, CARD_MAIN, H2 } from "./ui";

/** คนที่มาจากหน้าปีชง: ตอบ "ปีนี้ชงไหม" บนหน้าผลเลย (คิดปีและนักษัตรแบบเดียวกับหน้าเชิงลึก) */
export { chongNow };

export function ChongCard({ engine, r, onDeep }: { engine: Engine; r: Reading; onDeep: () => void }) {
  const { year, zodiac } = chongNow(engine, r);
  return (
    <section aria-label="ปีชงของคุณ" className={`${CARD_MAIN} mx-4 mt-4 text-center`}>
      <h2 className={H2}>ปี {year + 543} ของคุณ</h2>
      <p className={`text-4xl font-bold leading-tight ${zodiac ? "text-[#8A4B08]" : "text-[#1F5132]"}`}>{ZODIAC_LABEL[zodiac ?? "none"]}</p>
      <p>{ZODIAC_LINE[zodiac ?? "none"]}</p>
      <button type="button" className={BTN_PLAIN} onClick={onDeep}>ดูรายละเอียดและพลอยประจำปี</button>
    </section>
  );
}

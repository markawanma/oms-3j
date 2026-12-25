import type { Sex } from "@/lib/gem-balance/rank";
import { FOCUS, SMALL } from "./ui";

const OPTIONS: [Sex, string][] = [["male", "ผู้ชาย"], ["female", "ผู้หญิง"]];

/** ใช้ดูธาตุคู่ครอง (เรื่องความรัก) — ค่าอยู่ในเครื่อง ไม่ถูกส่งออก */
export function SexPick({ value, onPick }: { value?: Sex; onPick: (s: Sex) => void }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 font-semibold">เพศ</legend>
      <div className="grid grid-cols-2 gap-2">
        {OPTIONS.map(([k, t]) => (
          <label key={k} className="flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] border-[#8F857B] cursor-pointer bg-white px-3 has-[:checked]:border-[var(--gq-burgundy)]">
            <input type="radio" name="sex" className={`h-[18px] w-[18px] flex-none accent-[#A2191D] ${FOCUS}`} checked={value === k} onChange={() => onPick(k)} />
            {t}
          </label>
        ))}
      </div>
      <p className={SMALL}>ใช้ดูเรื่องความรัก เพราะตามหลักปาจื้อ ธาตุคู่ครองของชายและหญิงต่างกัน</p>
    </fieldset>
  );
}

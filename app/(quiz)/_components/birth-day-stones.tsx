import { Fragment } from "react";

// พลอยประจำวันเกิด 7 วัน — ชุดเดียวที่ใช้ทั้งหน้า /birth-gems และหน้าแบบทดสอบ /gem-quiz
// รายชื่อเจ้าของเคาะ 23 ธ.ค. 69 · สีประจำวันตามความเชื่อไทย (คนละชุดกับคะแนนแบบทดสอบใน lib/gem-quiz/config.ts)
export const DAYS = [
  { id: "sun", day: "อาทิตย์", color: "สีแดง", hex: "#c62828", stones: "โกเมน ทับทิม สปิเนลแดง ทัวร์มาลีนแดง เพทายแดง โรโดไลต์" },
  { id: "mon", day: "จันทร์", color: "สีเหลือง", hex: "#f2c500", stones: "ซิทริน บุษราคัม โทแพซเหลือง โอปอ หยกเหลือง อำพัน ไข่มุกทอง" },
  { id: "tue", day: "อังคาร", color: "สีชมพู", hex: "#e75480", stones: "ทัวร์มาลีนชมพู แซฟไฟร์ชมพู มอร์แกไนต์ โรสควอตซ์ ไข่มุกชมพู" },
  { id: "wed", day: "พุธ", color: "สีเขียว", hex: "#2e8b57", stones: "เพริดอต มรกต เขียวส่อง หยก โกเมนเขียว คริสโซเพรส" },
  { id: "thu", day: "พฤหัสบดี", color: "สีส้ม", hex: "#ef7d00", stones: "บุษราคัมส้ม สปิเนลส้ม โอปอไฟ คาร์เนเลียน หยกแดง" },
  { id: "fri", day: "ศุกร์", color: "สีฟ้า / น้ำเงิน", hex: "#3b9ae1", stones: "บลูโทแพซ ไพลิน อะความารีน เพทายฟ้า เทอร์คอยส์ ลาพิส ลาซูลี" },
  { id: "sat", day: "เสาร์", color: "สีม่วง / ดำ", hex: "#6a3d9a", stones: "อเมทิสต์ แซฟไฟร์ม่วง นิล หยกดำ ไข่มุกดำ" },
] as const;

/** พลอยเจียระไนวาดเอง: สีฐาน + เหลี่ยมสว่าง/เข้มซ้อนทับ */
export function Gem({ hex, size }: { hex: string; size: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="shrink-0">
      <path d="M17 10h30l13 17-28 29L4 27z" fill={hex} />
      <path d="M17 10l7 17H4zM47 10l13 17H40z" fill="#fff" opacity=".22" />
      <path d="M17 10h30l-7 17H24z" fill="#fff" opacity=".45" />
      <path d="M4 27h20l8 29zM60 27H40l-8 29z" fill="#000" opacity=".14" />
      <path d="M24 27h16l-8 29z" fill="#fff" opacity=".16" />
    </svg>
  );
}

/** การ์ด 7 วัน: สีขึ้นก่อน แล้วรายชื่อพลอยบรรทัดล่าง · anchors=true ใส่ id ให้ลิงก์ #sun…#sat */
export function BirthDayCards({ anchors = false }: { anchors?: boolean }) {
  return (
    <ul className="grid gap-3 text-left">
      {DAYS.map((d) => (
        <li key={d.id} id={anchors ? d.id : undefined} className="grid scroll-mt-4 gap-2 rounded-2xl border-2 border-l-[10px] p-4 target:shadow-lg" style={{ borderColor: d.hex, backgroundColor: `${d.hex}14` }}>
          <div className="flex items-center gap-3">
            <Gem hex={d.hex} size={56} />
            <h3 className="font-quiz-serif leading-snug">
              <span className="block text-[14px] text-[var(--gq-text-muted)]">วัน{d.day}</span>
              <span className="block text-[22px] font-semibold">{d.color}</span>
            </h3>
          </div>
          <p className="border-t border-black/10 pt-2 text-[15px] leading-relaxed">
            {d.stones.split(" ").map((name) => (
              <Fragment key={name}><span className="whitespace-nowrap">{name}</span>{" "}</Fragment>
            ))}
          </p>
          {d.id === "wed" && <p className="text-[14px] text-[var(--gq-text-muted)]">เกิดพุธกลางคืน บางตำราใช้สีเทาหรือดำ</p>}
        </li>
      ))}
    </ul>
  );
}

// สีประจำวันเกิดตามความเชื่อไทย → พลอยสีใกล้เคียง (ความเชื่อ ไม่ใช่คุณสมบัติของพลอย)
// ⚠️ คนละชุดกับ GEM_QUIZ_BIRTH_DAY_SCORES ใน lib/gem-quiz/config.ts (ชุดนั้นเป็นคะแนนของแบบทดสอบ)
export const DAYS = [
  { id: "sun", day: "อาทิตย์", color: "สีแดง", hex: "#c62828", gems: ["โกเมน"] },
  { id: "mon", day: "จันทร์", color: "สีเหลือง", hex: "#f2c500", gems: ["บุษราคัม"] },
  { id: "tue", day: "อังคาร", color: "สีชมพู", hex: "#e75480", gems: ["พิงก์ทัวร์มาลีน"] },
  { id: "wed", day: "พุธ", color: "สีเขียว", hex: "#2e8b57", gems: ["เพริดอต"] },
  { id: "thu", day: "พฤหัสบดี", color: "สีส้ม", hex: "#ef7d00", gems: ["ซิทริน"] },
  { id: "fri", day: "ศุกร์", color: "สีฟ้า", hex: "#3b9ae1", gems: ["บลูโทแพซ"] },
  { id: "sat", day: "เสาร์", color: "สีม่วง", hex: "#6a3d9a", gems: ["อเมทิสต์"] },
] as const;

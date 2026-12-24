// lib/oem-estimate/notify.ts — แจ้งร้านทางอีเมลเมื่อมีคำขอใหม่ (Resend · plain text)
// 🔴 เนื้อเมลมี PII ของลูกค้า: ห้าม log เนื้อเมล/ผู้รับ/response body · log เฉพาะ status
// Idempotency-Key = request id และเนื้อเมลสร้างจากแถวที่บันทึกเท่านั้น ⇒ กดซ้ำได้ payload เดิม Resend ไม่ส่งสองฉบับ
import "server-only";
import { VAT_INCLUDED_NOTE } from "./copy";
import { stripInvisibleText } from "@/lib/text/invisible";

export interface NotifyRecord {
  id: string;
  createdAt: string;
  name: string;
  phone: string | null;
  lineId: string | null;
  email: string | null;
  detail: string | null;
  items: unknown;
  totalThb: number | null;
}

export type EmailStatus = "sent" | "skipped" | "failed";

const RESEND_URL = "https://api.resend.com/emails";
const FROM = "onboarding@resend.dev";
const TIMEOUT_MS = 5000;

const thb = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? `${v.toLocaleString("th-TH")} บาท` : "ยังไม่มีราคา");

// ข้อความจากลูกค้า: ตัด bidi/ล่องหน และขึ้นต้นทุกบรรทัดด้วย "> " — ปลอมเป็นบรรทัดของระบบ (ยอดเงิน ฯลฯ) ไม่ได้
const quote = (s: string) =>
  s
    .split(/\r\n|[\r\n\u000B\u000C\u0085\u2028\u2029]/)
    .map((line) => `> ${stripInvisibleText(line)}`)
    .join("\n");

function itemLine(raw: unknown, i: number): string {
  const it = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const earring = it.kind === "ต่างหู";
  const side = earring ? "ข้าง" : "ชิ้น";
  const parts = [
    `${String(it.kind)} ${it.metal === "silver" ? "เงิน 925" : "ทองเหลือง"}`,
    `${String(it.qty)} ${earring ? "คู่" : "ชิ้น"}`,
    it.weightG === null ? "ไม่ทราบน้ำหนัก" : `${String(it.weightG)} กรัม/${side}`,
    `ขัด${String(it.polish)}`,
    it.plating ? `ชุบ${String(it.plating)}` : "ไม่ชุบ",
    it.hasGems === true ? "มีพลอยฝัง (ราคาไม่รวมพลอยและค่าฝัง)" : "ไม่มีพลอย",
  ];
  return `${i + 1}. ${parts.join(" · ")} | ประมาณ ${thb(it.estimateThb)}`;
}

export function buildNotifyText(r: NotifyRecord): { subject: string; text: string } {
  const items = Array.isArray(r.items) ? r.items : [];
  return {
    subject: `คำขอประเมินราคางานสั่งผลิต: ${r.name}`,
    text: [
      `รหัสคำขอ: ${r.id}`,
      `เวลา: ${r.createdAt}`,
      `ชื่อ: ${r.name}`,
      `โทร: ${r.phone ?? "-"}`,
      `LINE: ${r.lineId ?? "-"}`,
      `อีเมล: ${r.email ?? "-"}`,
      "",
      "รายละเอียด:",
      quote(r.detail ?? "-"),
      "",
      "แบบที่ขอ:",
      ...items.map(itemLine),
      "",
      `ราคาประมาณรวมที่ระบบคิดตอนส่ง: ${thb(r.totalThb)}`,
      ...(items.some((it) => typeof (it as { estimateThb?: unknown } | null)?.estimateThb === "number") ? [`ราคาข้างต้น${VAT_INCLUDED_NOTE}`] : []),
    ].join("\n"),
  };
}

export async function notifyNewRequest(record: NotifyRecord): Promise<EmailStatus> {
  const key = process.env.RESEND_API_KEY?.trim();
  const to = process.env.OEM_REQUEST_NOTIFY_TO?.trim();
  if (!key || !to) return "skipped";
  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": record.id },
      body: JSON.stringify({ from: FROM, to: [to], ...buildNotifyText(record) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return "sent";
    console.error("oem-estimate notify failed", { status: res.status });
    return "failed";
  } catch {
    console.error("oem-estimate notify failed", { status: "network" });
    return "failed";
  }
}

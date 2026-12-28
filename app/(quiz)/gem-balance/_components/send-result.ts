// ส่งผลแบบไม่ระบุตัวตน (fire-and-forget) — ห้ามใส่ข้อมูลเกิด/จังหวัด/ชื่อใน body · ล้มเหลว = เงียบ
import { ENGINE_VERSION, type Climate, type Element, type Goal, type Level } from "@/lib/gem-balance/rank";
import { SRC_VALUES, type Src } from "@/lib/gem-balance/validate";
import type { Click } from "@/lib/gem-balance/click";
import type { FaqId } from "@/lib/gem-balance/faq-ids";

export const SENT_KEY = "gb:sent";

function currentSrc(): Src {
  const src = new URLSearchParams(window.location.search).get("src");
  return (SRC_VALUES as readonly (string | null)[]).includes(src) ? (src as Src) : "direct";
}

/** นับการกดปุ่ม (ไม่ระบุตัวตน) — ไม่รอผล ไม่ขวางการเปิดลิงก์ */
export function sendClick(token: string, hp: string, c: Omit<Click, "src">): void {
  sendEvent(token, hp, { kind: "click", ...c });
}

/** นับการเปิดคำตอบ "ถามบ่อย" — ส่งแค่รหัสคำถามกับช่องทาง */
export function sendFaq(token: string, hp: string, question: FaqId): void {
  sendEvent(token, hp, { kind: "faq", question });
}

function sendEvent(token: string, hp: string, event: object): void {
  try {
    void fetch("/api/gem-balance/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ token, hp, ...event, src: currentSrc() }),
    }).catch(() => {});
  } catch {}
}

export function wasSent(): boolean {
  try {
    return window.localStorage.getItem(SENT_KEY) !== null;
  } catch {
    return false;
  }
}

export function sendResult(
  token: string,
  hp: string,
  r: { goal: Goal; dm: Element; level: Level; climate: Climate; repeat: boolean },
  onSaved: () => void,
): void {
  try {
    void fetch("/api/gem-balance/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true, // ลูกค้ากดปุ่มแหวนออกจากหน้าทันทีได้
      body: JSON.stringify({
        token,
        hp,
        engineVersion: ENGINE_VERSION,
        goal: r.goal,
        dm: r.dm,
        level: r.level,
        climate: r.climate,
        src: currentSrc(),
        repeat: r.repeat,
      }),
    }).then(
      (res) => {
        // ไม่ใช้ res.ok: path ที่ถูก redirect ไปหน้าอื่นตอบ 200 ได้
        if (res.status !== 204) return;
        onSaved();
        try {
          window.localStorage.setItem(SENT_KEY, "1");
        } catch {}
      },
      () => {},
    );
  } catch {}
}

// ส่งผลแบบไม่ระบุตัวตน (fire-and-forget) — ห้ามใส่ข้อมูลเกิด/จังหวัด/ชื่อใน body · ล้มเหลว = เงียบ
import { ENGINE_VERSION, type Climate, type Element, type Goal, type Level } from "@/lib/gem-balance/rank";
import { SRC_VALUES } from "@/lib/gem-balance/validate";

export const SENT_KEY = "gb:sent";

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
    const src = new URLSearchParams(window.location.search).get("src");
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
        src: (SRC_VALUES as readonly (string | null)[]).includes(src) ? src : "direct",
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

// สถิติ GEM BALANCE (แบบเต็ม) — แสดงผลอย่างเดียว ตัวเลขรวมมาจาก analytics.gem_balance_stats
// ตัวกรองวันที่/ทำซ้ำใช้ฟอร์มเดียวกับ GemQuizStats ด้านบน · ห้ามรวมตัวเลขสองแบบเข้าด้วยกัน
import { Badge } from "@/components/ui/Badge";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { GOAL_NAME } from "@/lib/gem-balance/copy";
import { FAQ_QUESTION, type FaqId } from "@/lib/gem-balance/faq-ids";
import { GEMS } from "@/lib/gem-balance/rank";
import type { GemBalanceStats as Stats } from "@/lib/actions/gem-balance-stats";

const ELEMENT: Record<string, string> = { wood: "ไม้", fire: "ไฟ", earth: "ดิน", metal: "ทอง", water: "น้ำ" };
const LEVEL: Record<string, string> = { strong: "แข็ง", balanced: "สมดุล", weak: "อ่อน" };
const SRC: Record<string, string> = { card: "การ์ด", share: "แชร์", live: "ไลฟ์", direct: "เข้าตรง" };
const TARGET: Record<string, string> = { line: "ทัก LINE", ring: "เลือกแบบแหวน" };
const STATUS_TH: Record<string, string> = { recommended: "แนะนำ", suitable: "เหมาะ", caution: "ใส่คู่ได้", not_recommended: "ใส่คู่ได้" };
const gemName = (code: string) => GEMS.find((g) => g.id === code)?.th ?? code;
const goalName = (code: string) => (GOAL_NAME as Record<string, string>)[code] ?? code;

function Table({ title, note, head, body }: { title: string; note?: string; head: string[]; body: (string | number)[][] | null }) {
  return (
    <section className="space-y-2 rounded-lg border border-zinc-200 bg-white p-3.5">
      <h3 className="text-sm font-bold text-zinc-800">{title}</h3>
      {note && <p className="text-xs text-zinc-400">{note}</p>}
      {body === null ? (
        <p role="alert" className="text-sm text-red-700">โหลดไม่สำเร็จ ลองใหม่อีกครั้ง</p>
      ) : body.length === 0 ? (
        <p className="text-sm text-zinc-400">ยังไม่มีข้อมูล</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-zinc-500">
                {head.map((h) => (
                  <th key={h} className="py-1 pr-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, i) => (
                <tr key={i} className="border-t border-zinc-100">
                  {row.map((cell, j) => (
                    <td key={j} className="py-1.5 pr-3 tabular-nums text-zinc-700">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function GemBalanceStats({ stats }: { stats: Stats }) {
  const n = stats.respondents;
  const withPct = (count: number) => `${count} (${n > 0 ? Math.round((count / n) * 100) : 0}%)`;
  return (
    <section className="space-y-4" aria-labelledby="gb-stats-title">
      <div>
        <h2 id="gb-stats-title" className="text-lg font-bold text-zinc-900">GEM BALANCE (แบบเต็ม)</h2>
        <p className="text-sm text-zinc-500">
          แยกจากแบบเร็วด้านบน ใช้ช่วงวันที่เดียวกัน · การกระจายส่วนหนึ่งมาจากกติกาการคำนวณ และ &quot;เหมาะ&quot; ไม่เท่ากับ &quot;อยากซื้อ&quot;
        </p>
      </div>
      {n === 0 ? (
        <EmptyState title="ยังไม่มีผลแบบเต็มในช่วงที่เลือก" description="ลองขยายช่วงวันที่ด้านบน" />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <StatCard label="จำนวนผลแบบเต็ม" value={n} tone="brand" />
            {n < 30 && <Badge tone="amber">ข้อมูลยังน้อย</Badge>}
          </div>
          <Table
            title="ลูกค้าเหมาะกับพลอยอะไร"
            note={`อันดับต้น (รวมเสมอ) — รวมกันเกิน 100% ได้ · เท่ากันทุกชนิด ${withPct(stats.allTied)} ไม่นับเข้าพลอยใด`}
            head={["พลอย", "จำนวน"]}
            body={stats.gems.map((r) => [gemName(r.code), withPct(r.count)])}
          />
          <Table title="อันดับต้นธาตุเดียว" head={["ธาตุ", "จำนวน"]} body={stats.elements.map((r) => [ELEMENT[r.code] ?? r.code, withPct(r.count)])} />
          <Table title="เรื่องที่อยากเสริม" head={["เรื่อง", "จำนวน"]} body={stats.goals.map((r) => [goalName(r.code), withPct(r.count)])} />
          <Table
            title="เรื่อง x พลอยอันดับต้นของเรื่องนั้น"
            note={[stats.goalAllTied.length ? `เท่ากันทุกชนิด (ไม่นับในตาราง): ${stats.goalAllTied.map((r) => `${goalName(r.code)} ${r.count}`).join(" · ")}` : "", "ความรัก: ระบบไม่เก็บเพศ จึงนับตามพลอยที่เข้ากับดวง"].filter(Boolean).join(" · ")}
            head={["เรื่อง", "พลอย", "จำนวน"]}
            body={stats.goalGems.map((r) => [goalName(r.goal), gemName(r.code), r.count])}
          />
          <Table title="ธาตุประจำตัว x ระดับ" head={["ธาตุ", "ระดับ", "จำนวน"]} body={stats.dmLevels.map((r) => [ELEMENT[r.dm] ?? r.dm, LEVEL[r.level] ?? r.level, r.count])} />
          <Table title="ช่องทางที่เข้ามา" head={["ช่องทาง", "จำนวน"]} body={stats.bySrc.map((r) => [SRC[r.code] ?? r.code, withPct(r.count)])} />
          <Table title="รายวัน" head={["วันที่", "จำนวน"]} body={stats.daily.map((r) => [r.code, r.count])} />
        </>
      )}
      <Table
        title="กดปุ่มบนหน้าผลดวง"
        note="จำนวนครั้งที่กด ไม่ใช่จำนวนคน · สถานะคือพลอยเม็ดนั้นเทียบกับดวงของคนที่กด"
        head={["ปุ่ม", "พลอย", "สถานะ", "ครั้ง"]}
        body={stats.clicks && stats.clicks.map((r) => [TARGET[r.target] ?? r.target, gemName(r.gem), STATUS_TH[r.status] ?? r.status, r.count])}
      />
      <Table
        title="คำถามที่ลูกค้าเปิดใน “ถามบ่อย”"
        note="จำนวนครั้งที่เปิดคำตอบ ไม่ใช่จำนวนคน · ข้อเดิมในรอบเดียวกันนับครั้งเดียว"
        head={["คำถาม", "ครั้ง"]}
        body={stats.faq && stats.faq.map((r) => [FAQ_QUESTION[r.code as FaqId] ?? r.code, r.count])}
      />
    </section>
  );
}

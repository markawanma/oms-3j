import { AlertTriangle } from "lucide-react";
import type { SilverPriceFreshness } from "@/lib/actions/silver-price-history";
import type { ActionResult } from "@/lib/types";
import { MISSED_ROUNDS_LIMIT } from "@/lib/catalog/silver-price-staleness";
import { formatBangkokTime } from "@/lib/format";

/** อ่านไม่ได้/ไม่มีสิทธิ์ = ไม่แสดงอะไร (ห้ามบอกว่าราคาค้างทั้งที่ไม่รู้) */
export function SilverPriceStaleBanner({ freshness }: { freshness: ActionResult<SilverPriceFreshness> }) {
  if (!freshness.ok) return null;
  const { lastUpdate, missed } = freshness.data;
  if (lastUpdate !== null && missed <= MISSED_ROUNDS_LIMIT) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        {lastUpdate === null
          ? "ยังไม่มีราคาเงินในระบบ"
          : `ราคาเงินไม่อัปเดตมา ${missed} รอบแล้ว · ล่าสุด ${formatBangkokTime(lastUpdate)}`}
        {" — ตรวจว่าเครื่องที่ตั้งเวลาดึงราคาเปิดอยู่และต่อเน็ต ถ้าเครื่องปกติ ให้ดู logs\\silver-price.log"}
      </p>
    </div>
  );
}

// OemRequestItems — แบบที่ลูกค้ากรอกในคำขอ + ราคาที่ลูกค้าเห็น (อ่านจากแถวที่บันทึก ไม่คิดใหม่)
import { requestItemHasGems, type OemRequestItem } from "@/lib/oem-estimate/admin-types";
import { formatTHB } from "@/lib/format";

export function requestItemText(item: OemRequestItem): string {
  const earring = item.kind === "ต่างหู";
  const side = earring ? "ข้าง" : "ชิ้น";
  return [
    `${item.kind} ${item.metal === "silver" ? "เงิน 925" : "ทองเหลือง"}`,
    `${item.qty.toLocaleString("th-TH")} ${earring ? "คู่" : "ชิ้น"}`,
    item.weightG === null ? "ไม่ทราบน้ำหนัก" : `${item.weightG} กรัม/${side}`,
    `ขัด${item.polish}`,
    item.plating ? `ชุบ${item.plating}` : "ไม่ชุบ",
    requestItemHasGems(item) ? "มีพลอยฝัง" : "ไม่มีพลอย",
  ].join(" · ");
}

export function OemRequestItems({ items }: { items: OemRequestItem[] }) {
  return (
    <ol className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800">
          <p>
            {i + 1}. {requestItemText(item)}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            ราคาที่ระบบคิดตอนส่ง: {item.estimateThb === null ? "ไม่ได้แสดงราคา" : formatTHB(item.estimateThb)}
            {item.estimateThb !== null && requestItemHasGems(item) && " (ยังไม่รวมพลอยและค่าฝัง)"}
          </p>
        </li>
      ))}
    </ol>
  );
}

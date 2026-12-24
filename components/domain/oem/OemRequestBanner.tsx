// OemRequestBanner — แถบบนหน้าคิดราคาเมื่อเปิดจากคำขอหน้าเว็บ
import Link from "next/link";
import { requestItemHasGems, type OemRequestDetail } from "@/lib/oem-estimate/admin-types";
import { formatTHB } from "@/lib/format";
import { webUnitPrice } from "@/lib/oem/requestPrefill";
import { OemRequestItems } from "./OemRequestItems";

export function OemRequestBanner({ request }: { request: OemRequestDetail }) {
  const prefilled = request.items.filter((i) => webUnitPrice(i) !== null).length;
  return (
    <section aria-label="คำขอจากหน้าเว็บ" className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3.5">
      <p className="text-sm font-bold text-zinc-900">
        จากคำขอหน้าเว็บของ {request.name}{" "}
        <Link href={`/oem/requests?status=${request.status}&id=${request.id}`} className="font-medium text-primary-700 underline underline-offset-2">
          ดูคำขอและรูป
        </Link>
      </p>
      <p className="text-sm text-zinc-700">
        ยอดรวมที่ลูกค้าเห็น: {request.shownTotal === null ? "ไม่ได้แสดงยอดรวม" : formatTHB(request.shownTotal)} · เติมราคาต่อชิ้นจากหน้าเว็บ {prefilled}/{request.items.length} รายการ
      </p>
      {prefilled > 0 && (
        <p className="text-sm font-medium text-amber-900">
          ราคาเว็บรวมค่าแบบแล้ว รายการที่เติมราคาจึงไม่ติ๊ก &quot;แบบใหม่&quot; — ถ้าลบราคาที่เติมไว้หรือเปลี่ยนไปคิดจากสูตร ให้ติ๊ก &quot;แบบใหม่&quot; กลับ
        </p>
      )}
      <OemRequestItems items={request.items} />
      {request.detail && <p className="whitespace-pre-wrap break-words text-sm text-zinc-700">รายละเอียด: {request.detail}</p>}
      <p className="text-xs text-zinc-500">
        ตรวจยอดรวมเทียบกับที่ลูกค้าเห็นก่อนออกใบ (ต้นทุนเป็นของวันนี้)
        {request.items.some(requestItemHasGems) && " · มีแบบที่มีพลอย: ราคาเว็บยังไม่รวมพลอยและค่าฝัง จึงไม่เติมราคาต่อชิ้น ต้องเลือกขนาด/จำนวนพลอยเอง"}
        {request.items.some((i) => i.weightG === null) && " · มีแบบที่ลูกค้าไม่ทราบน้ำหนัก ต้องกรอกน้ำหนักเอง"}
      </p>
    </section>
  );
}

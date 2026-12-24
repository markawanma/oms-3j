// lib/oem-estimate/purge.ts — ลบคำขอจากหน้าเว็บจริง (รูปใน bucket + แถว) · มติเจ้าของ: เก็บ 180 วัน
// ลบรูปก่อนแถว: ถ้าลบรูปไม่สำเร็จ แถวยังอยู่ให้ลองใหม่ (กลับกัน = รูปกำพร้าที่ไม่มีใครรู้ว่าต้องลบ)
// ไม่มี cron: เรียกตอนมี submit ใหม่และตอนพนักงานเปิดหน้าคำขอ · อายุและเงื่อนไข "ยังไม่ผูกใบ" ตัดสินที่ DB (0204)
import "server-only";
import { readErrorCode } from "@/lib/supabase/postgrest-error";
import { getServiceClient } from "@/lib/supabase/server";

export const PHOTO_BUCKET = "oem-request-photos";
const PURGE_BATCH = 20;

// ลบตาม path ที่เป็นไปได้ทั้งหมด (ไม่พึ่งคอลัมน์ photos) — เก็บกวาดไฟล์ที่อัปโหลดแล้วแต่บันทึก path ไม่ทันด้วย
const photoPaths = (shopId: string, id: string) => [1, 2, 3].map((n) => `${shopId}/${id}/${n}.jpg`);

/** ลำดับ: จองแถวใน DB (แถวที่จองผูกใบไม่ได้) → ลบรูป → ลบแถว · id = null คือแถวหมดอายุ
 * คืนจำนวนแถวที่ลบ · โยน error เมื่อ Storage/DB ล้ม (แถวยังอยู่ ลองใหม่ได้) */
export async function deleteOemRequests(shopId: string, id: string | null): Promise<number> {
  const client = getServiceClient();
  const claim = await client.schema("analytics").rpc("oem_web_request_claim", { p_shop_id: shopId, p_id: id, p_limit: PURGE_BATCH });
  if (claim.error) throw claim.error;
  const ids = Array.isArray(claim.data) ? claim.data.filter((v): v is string => typeof v === "string") : [];
  if (ids.length === 0) return 0;
  const removed = await client.storage.from(PHOTO_BUCKET).remove(ids.flatMap((i) => photoPaths(shopId, i)));
  if (removed.error) throw removed.error;
  const { data, error } = await client
    .schema("analytics")
    .rpc("oem_web_request_delete", { p_shop_id: shopId, p_ids: ids, p_expired_only: id === null });
  if (error) throw error;
  return typeof data === "number" ? data : 0;
}

/** ห้ามโยน: งานเก็บกวาดต้องไม่ทำให้ submit หรือหน้าหลังบ้านพัง */
export async function purgeExpiredOemRequests(shopId: string): Promise<void> {
  try {
    await deleteOemRequests(shopId, null);
  } catch (err) {
    console.error("oem-estimate purge failed", { code: readErrorCode(err) ?? "(none)" });
  }
}

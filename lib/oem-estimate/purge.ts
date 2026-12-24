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

/** คืนจำนวนแถวที่ลบ · โยน error เมื่อ Storage/DB ล้ม · expiredOnly = DB ลบเฉพาะที่หมดอายุและไม่มีใบ */
export async function deleteOemRequests(shopId: string, ids: string[], expiredOnly: boolean): Promise<number> {
  if (ids.length === 0) return 0;
  const client = getServiceClient();
  const removed = await client.storage.from(PHOTO_BUCKET).remove(ids.flatMap((id) => photoPaths(shopId, id)));
  if (removed.error) throw removed.error;
  const { data, error } = await client
    .schema("analytics")
    .rpc("oem_web_request_delete", { p_shop_id: shopId, p_ids: ids, p_expired_only: expiredOnly });
  if (error) throw error;
  return typeof data === "number" ? data : 0;
}

/** ห้ามโยน: งานเก็บกวาดต้องไม่ทำให้ submit หรือหน้าหลังบ้านพัง */
export async function purgeExpiredOemRequests(shopId: string): Promise<void> {
  try {
    const { data, error } = await getServiceClient()
      .schema("analytics")
      .rpc("oem_web_request_expired", { p_shop_id: shopId, p_limit: PURGE_BATCH });
    if (error) throw error;
    const ids = Array.isArray(data) ? data.filter((v): v is string => typeof v === "string") : [];
    await deleteOemRequests(shopId, ids, true);
  } catch (err) {
    console.error("oem-estimate purge failed", { code: readErrorCode(err) ?? "(none)" });
  }
}

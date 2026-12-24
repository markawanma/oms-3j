// ด่าน owner/admin ตัวเดียวของ server action — แต่ละไฟล์ส่งข้อความปฏิเสธของตัวเอง
// ห้ามใส่ "use server" ในไฟล์นี้ (จะกลายเป็น endpoint ที่ client เรียกได้)
import { isOwnerOrAdmin } from "@/lib/auth/owner-admin";
import { getEffectiveRole } from "@/lib/auth/role";

export async function denyNonOwnerAdmin(error: string): Promise<{ ok: false; error: string } | null> {
  return isOwnerOrAdmin(await getEffectiveRole()) ? null : { ok: false, error };
}

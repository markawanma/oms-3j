// lib/oem-estimate/server.ts — เรียก RPC 0204 + เก็บรูป + แจ้งร้าน (server-only)
// ราคาทั้งหมดคิดใน DB · ที่นี่ประกอบคำตอบทีละ field ห้าม spread ผลจาก DB (กันต้นทุน/เหตุผลภายในหลุดถึงลูกค้า — oem-quote-invariants ข้อ 1)
// กราฟนี้เป็นของสาธารณะ: ห้าม import lib/actions หรือไฟล์ "use server"
import "server-only";
import { getDevShopId } from "@/lib/dev/context";
import { readErrorCode } from "@/lib/supabase/postgrest-error";
import { getServiceClient } from "@/lib/supabase/server";
import { notifyNewRequest } from "./notify";
import { PHOTO_BUCKET } from "./purge";
import type { Contact, EstimateItem, PriceResponse, SubmitResponse } from "./schema";

export type Outcome<T> = { kind: "ok"; body: T } | { kind: "rate_limited" } | { kind: "invalid" } | { kind: "error"; code: string };

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const money = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
const text = (v: unknown): string | null => (typeof v === "string" ? v : null);

async function rpc(name: string, args: Raw): Promise<{ data: unknown; code: string | null }> {
  try {
    const { data, error } = await getServiceClient().schema("analytics").rpc(name, args);
    if (error) return { data: null, code: readErrorCode(error) ?? "(none)" };
    return { data, code: null };
  } catch (err) {
    return { data: null, code: readErrorCode(err) ?? "(none)" };
  }
}

function failureOf(data: unknown): Exclude<Outcome<never>, { kind: "ok" }> {
  if (isObj(data) && data.status === "rate_limited") return { kind: "rate_limited" };
  if (isObj(data) && data.status === "invalid") return { kind: "invalid" };
  return { kind: "error", code: "shape" };
}

export async function estimatePrice(ipHash: string | null, items: EstimateItem[]): Promise<Outcome<PriceResponse>> {
  const { data, code } = await rpc("oem_web_estimate", { p_shop_id: getDevShopId(), p_ip_hash: ipHash, p_items: items });
  if (code) return { kind: "error", code };
  if (!isObj(data) || data.status !== "ok") return failureOf(data);
  if (!Array.isArray(data.items) || data.items.length !== items.length) return { kind: "error", code: "shape" };
  const out = data.items.map((i) => ({ estimateThb: isObj(i) ? money(i.estimate_thb) : null }));
  // มีแบบใดไม่ได้ราคา = ไม่มียอดรวม
  const totalThb = out.every((i) => i.estimateThb !== null) ? money(data.total_thb) : null;
  return { kind: "ok", body: { items: out, totalThb } };
}

/** โควตารูปต่อวัน (ต่อ IP และทั้งร้าน) (ตัดสินที่ DB) · เช็คไม่ได้ = ไม่เก็บรูป คำขอยังสำเร็จ */
async function photoQuota(shopId: string, ipHash: string | null, want: number): Promise<number> {
  const { data, code } = await rpc("oem_web_photo_take", { p_shop_id: shopId, p_ip_hash: ipHash, p_want: want });
  if (code) console.error("oem-estimate photo quota failed", { code });
  return typeof data === "number" && data > 0 ? Math.min(data, want) : 0;
}

/** อัปโหลดทีละรูป · รูปที่ล้มถูกข้าม (คำขอบันทึกแล้ว ห้ามทำให้ลูกค้าเห็นว่าส่งไม่สำเร็จ) */
async function uploadPhotos(shopId: string, requestId: string, photos: Uint8Array[]): Promise<string[]> {
  const saved: string[] = [];
  for (let i = 0; i < photos.length; i++) {
    const path = `${shopId}/${requestId}/${i + 1}.jpg`;
    try {
      const { error } = await getServiceClient().storage.from(PHOTO_BUCKET).upload(path, photos[i], { contentType: "image/jpeg", upsert: true });
      if (error) throw error;
      saved.push(path);
    } catch {
      console.error("oem-estimate photo upload failed", { index: i + 1 });
    }
  }
  return saved;
}

async function mark(shopId: string, id: string, emailStatus: string | null, photos: string[] | null): Promise<void> {
  const { code } = await rpc("oem_web_request_mark", { p_shop_id: shopId, p_id: id, p_email_status: emailStatus, p_photos: photos });
  if (code) console.error("oem-estimate mark failed", { code });
}

export async function submitRequest(input: {
  clientKey: string;
  ipHash: string | null;
  contact: Contact;
  items: EstimateItem[];
  photos: Uint8Array[];
}): Promise<Outcome<SubmitResponse>> {
  const shopId = getDevShopId();
  const { data, code } = await rpc("oem_web_request_submit", {
    p_shop_id: shopId,
    p_client_key: input.clientKey,
    p_ip_hash: input.ipHash,
    p_contact: input.contact,
    p_items: input.items,
  });
  if (code) return { kind: "error", code };
  if (!isObj(data) || data.status !== "ok") return failureOf(data);
  const id = text(data.id);
  const record = isObj(data.record) ? data.record : null;
  if (!id || !record) return { kind: "error", code: "shape" };
  const totalThb = money(data.total_thb);

  // กดซ้ำหลังอัปโหลดรอบแรกล้ม: ยังไม่มีรูปเลย = ลองใหม่ได้ · มีแล้วไม่ทับ
  let photosSaved = typeof data.photo_count === "number" ? data.photo_count : 0;
  if (photosSaved === 0 && input.photos.length > 0) {
    const allowed = await photoQuota(shopId, input.ipHash, input.photos.length);
    const saved = await uploadPhotos(shopId, id, input.photos.slice(0, allowed));
    if (saved.length > 0) await mark(shopId, id, null, saved);
    photosSaved = saved.length;
  }

  if (data.email_status === "pending") {
    const status = await notifyNewRequest({
      id,
      createdAt: text(record.created_at) ?? "",
      name: text(record.name) ?? "",
      phone: text(record.phone),
      lineId: text(record.line_id),
      email: text(record.email),
      detail: text(record.detail),
      items: record.items,
      totalThb,
    });
    await mark(shopId, id, status, null);
  }

  return { kind: "ok", body: { ok: true, totalThb, photosSaved } };
}

"use server";

// lib/actions/oem-requests.ts — หลังบ้านของคำขอประเมินราคาจากหน้าเว็บ (0204)
// service role ข้าม RLS ⇒ requireOwnerAdmin() บรรทัดแรกของทุก action + กรอง shop_id เองทุกจุด
// ข้อมูลมี PII: log เฉพาะ error code ห้าม log error/แถวทั้งก้อน
// ห้ามแปลงหน่วย/คิดราคาที่นี่: ต่างหูคู่→ชิ้นเรียก analytics.oem_web_calc_input · ราคาที่ลูกค้าเห็นอ่านจากแถวที่บันทึก

import { revalidatePath } from "next/cache";
import { denyNonOwnerAdmin } from "@/lib/auth/owner-admin-guard";
import { getSessionUser } from "@/lib/auth/session";
import { getDevShopId } from "@/lib/dev/context";
import { PHOTO_BUCKET, deleteOemRequests } from "@/lib/oem-estimate/purge";
import { isUuid } from "@/lib/jobs/input";
import { getServiceClient } from "@/lib/supabase/server";
import { readErrorCode } from "@/lib/supabase/postgrest-error";
import type { OemPriceCalcInput } from "@/lib/oem/types";
import type { ActionResult } from "@/lib/types";
import {
  OEM_REQUEST_LIST_LIMIT,
  OEM_REQUEST_STATUSES,
  OEM_WEB_TIERS_MAX,
  requestItemHasGems,
  type OemRequestDetail,
  type OemRequestItem,
  type OemRequestPrefill,
  type OemRequestStatus,
  type OemRequestSummary,
  type OemWebSetting,
  type OemWebTier,
} from "@/lib/oem-estimate/admin-types";

const requireOwnerAdmin = () => denyNonOwnerAdmin("เฉพาะเจ้าของร้าน/แอดมินเท่านั้นที่ดูคำขอและตั้งราคาหน้าเว็บได้");

const SCHEMA = "analytics";
const PHOTO_URL_TTL_S = 15 * 60;
const LIST_COLUMNS = "id, created_at, name, phone, line_id, status, email_status, shown_total, quote_id, purge_claimed_at, items";
const DETAIL_COLUMNS = `${LIST_COLUMNS}, email, detail, price_note, photos`;

type Raw = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const num = (v: unknown): number | null => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

function logFailure(label: string, err: unknown): void {
  console.error(`${label} failed`, { code: readErrorCode(err) ?? "(none)" });
}

async function actorId(): Promise<string | null> {
  try {
    return (await getSessionUser())?.id ?? null;
  } catch {
    return null;
  }
}

function toSummary(r: Raw): OemRequestSummary {
  return {
    id: String(r.id),
    createdAt: String(r.created_at),
    name: String(r.name),
    phone: str(r.phone),
    lineId: str(r.line_id),
    status: r.status as OemRequestSummary["status"],
    emailStatus: r.email_status as OemRequestSummary["emailStatus"],
    shownTotal: num(r.shown_total),
    quoteId: str(r.quote_id),
    deleting: r.purge_claimed_at != null,
    itemCount: Array.isArray(r.items) ? r.items.length : 0,
    hasGems: Array.isArray(r.items) && (r.items as OemRequestItem[]).some(requestItemHasGems),
  };
}

async function readRequest(shopId: string, id: string): Promise<Raw | null> {
  const { data, error } = await getServiceClient().schema(SCHEMA).from("oem_web_request").select(DETAIL_COLUMNS).eq("shop_id", shopId).eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as Raw | null) ?? null;
}

async function signPhotos(shopId: string, id: string, photos: unknown): Promise<(string | null)[]> {
  const prefix = `${shopId}/${id}/`;
  const paths = Array.isArray(photos) ? photos.filter((p): p is string => typeof p === "string" && p.startsWith(prefix)) : [];
  if (paths.length === 0) return [];
  const { data, error } = await getServiceClient().storage.from(PHOTO_BUCKET).createSignedUrls(paths, PHOTO_URL_TTL_S);
  if (error) {
    logFailure("oemRequest sign photos", error);
    return paths.map(() => null);
  }
  return paths.map((path) => data?.find((d) => d.path === path)?.signedUrl || null);
}

function toDetail(r: Raw, photoUrls: (string | null)[]): OemRequestDetail {
  return {
    ...toSummary(r),
    email: str(r.email),
    detail: str(r.detail),
    items: (Array.isArray(r.items) ? r.items : []) as OemRequestItem[],
    priceNote: str(r.price_note),
    photoUrls,
  };
}

async function readWebSetting(shopId: string): Promise<OemWebSetting> {
  const { data, error } = await getServiceClient()
    .schema(SCHEMA)
    .from("oem_setting")
    .select("web_price_tiers, web_price_enabled")
    .eq("shop_id", shopId)
    .maybeSingle();
  if (error) throw error;
  const row = (data as Raw | null) ?? null;
  const tiers = Array.isArray(row?.web_price_tiers) ? (row.web_price_tiers as Raw[]) : [];
  return {
    tiers: tiers.map((t) => ({ minQty: Number(t.minQty), makingThbPerGram: Number(t.makingThbPerGram) })),
    webPriceEnabled: row?.web_price_enabled === true,
  };
}

export async function listOemRequests(status: OemRequestStatus): Promise<ActionResult<{ rows: OemRequestSummary[]; truncated: boolean }>> {
  const gateErr = await requireOwnerAdmin();
  if (gateErr) return gateErr;
  if (!OEM_REQUEST_STATUSES.includes(status)) return { ok: false, error: "สถานะไม่ถูกต้อง" };
  try {
    const { data, error } = await getServiceClient()
      .schema(SCHEMA)
      .from("oem_web_request")
      .select(LIST_COLUMNS)
      .eq("shop_id", getDevShopId())
      .eq("status", status)
      .order("created_at", { ascending: false })
      .limit(OEM_REQUEST_LIST_LIMIT + 1);
    if (error) throw error;
    const rows = ((data ?? []) as Raw[]).map(toSummary);
    return { ok: true, data: { rows: rows.slice(0, OEM_REQUEST_LIST_LIMIT), truncated: rows.length > OEM_REQUEST_LIST_LIMIT } };
  } catch (err) {
    logFailure("listOemRequests", err);
    return { ok: false, error: "โหลดรายการคำขอไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}

export async function getOemRequest(id: string): Promise<ActionResult<OemRequestDetail>> {
  const gateErr = await requireOwnerAdmin();
  if (gateErr) return gateErr;
  if (!isUuid(id)) return { ok: false, error: "ไม่พบคำขอนี้" };
  try {
    const shopId = getDevShopId();
    const row = await readRequest(shopId, id);
    if (!row) return { ok: false, error: "ไม่พบคำขอนี้" };
    return { ok: true, data: toDetail(row, await signPhotos(shopId, id, row.photos)) };
  } catch (err) {
    logFailure("getOemRequest", err);
    return { ok: false, error: "โหลดรายละเอียดคำขอไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}

async function updateRequest(id: string, status: OemRequestStatus | null, quoteId: string | null): Promise<ActionResult> {
  try {
    const { error } = await getServiceClient().schema(SCHEMA).rpc("oem_web_request_update", {
      p_shop_id: getDevShopId(),
      p_id: id,
      p_status: status,
      p_quote_id: quoteId,
      p_actor_id: await actorId(),
    });
    if (error) throw error;
    revalidatePath("/oem/requests");
    return { ok: true, data: undefined };
  } catch (err) {
    logFailure("oem_web_request_update", err);
    return { ok: false, error: "บันทึกคำขอไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}

export async function setOemRequestStatus(id: string, status: OemRequestStatus): Promise<ActionResult> {
  const gateErr = await requireOwnerAdmin();
  if (gateErr) return gateErr;
  if (!isUuid(id) || !OEM_REQUEST_STATUSES.includes(status)) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  return updateRequest(id, status, null);
}

export async function linkOemRequestQuote(id: string, quoteId: string): Promise<ActionResult> {
  const gateErr = await requireOwnerAdmin();
  if (gateErr) return gateErr;
  if (!isUuid(id) || !isUuid(quoteId)) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  return updateRequest(id, null, quoteId);
}

/** ลบรายตัวเมื่อเจ้าของข้อมูลขอ — ลบได้แม้ผูกใบแล้ว (ใบเสนอราคาเองไม่ถูกแตะ) */
export async function deleteOemRequest(id: string): Promise<ActionResult> {
  const gateErr = await requireOwnerAdmin();
  if (gateErr) return gateErr;
  if (!isUuid(id)) return { ok: false, error: "ไม่พบคำขอนี้" };
  try {
    if ((await deleteOemRequests(getDevShopId(), id)) === 0) return { ok: false, error: "ไม่พบคำขอนี้" };
    revalidatePath("/oem/requests");
    return { ok: true, data: undefined };
  } catch (err) {
    logFailure("deleteOemRequest", err);
    return { ok: false, error: "ลบคำขอไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}

export async function getOemRequestPrefill(id: string): Promise<ActionResult<OemRequestPrefill>> {
  const gateErr = await requireOwnerAdmin();
  if (gateErr) return gateErr;
  if (!isUuid(id)) return { ok: false, error: "ไม่พบคำขอนี้" };
  try {
    const shopId = getDevShopId();
    const row = await readRequest(shopId, id);
    if (!row) return { ok: false, error: "ไม่พบคำขอนี้" };
    const request = toDetail(row, []);
    const inputs = await Promise.all(
      request.items.map(async (item) => {
        const { data, error } = await getServiceClient().schema(SCHEMA).rpc("oem_web_calc_input", { p_item: item });
        if (error) throw error;
        const d = data as Raw;
        return {
          metal: d.metal,
          itemKind: d.item_kind,
          qty: Number(d.qty),
          weightG: num(d.weight_g),
          polishTier: d.polish_tier,
          platingType: str(d.plating_type),
          gemTier: str(d.gem_tier),
          gemCount: Number(d.gem_count),
        } as OemPriceCalcInput;
      })
    );
    return { ok: true, data: { request, inputs } };
  } catch (err) {
    logFailure("getOemRequestPrefill", err);
    return { ok: false, error: "เปิดคำขอในหน้าคิดราคาไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}

// แยกจาก getOemSetting() โดยตั้งใจ: คอลัมน์ web_* มาจาก 0204 — ถ้ายังไม่ apply ต้องพังเฉพาะส่วนนี้ ไม่ลาก /oem/rates กับ /oem/quote
export async function getOemWebSetting(): Promise<ActionResult<OemWebSetting>> {
  const gateErr = await requireOwnerAdmin();
  if (gateErr) return gateErr;
  try {
    return { ok: true, data: await readWebSetting(getDevShopId()) };
  } catch (err) {
    logFailure("getOemWebSetting", err);
    return { ok: false, error: "โหลดการตั้งค่าราคาหน้าเว็บไม่สำเร็จ" };
  }
}

function validTiers(tiers: unknown): tiers is OemWebTier[] {
  if (!Array.isArray(tiers) || tiers.length < 1 || tiers.length > OEM_WEB_TIERS_MAX) return false;
  return tiers.every((t: OemWebTier, i) => {
    const ok = Number.isInteger(t?.minQty) && t.minQty > 0 && Number.isFinite(t.makingThbPerGram) && t.makingThbPerGram > 0;
    return ok && (i === 0 || t.minQty > (tiers[i - 1] as OemWebTier).minQty);
  });
}

export async function saveOemWebSetting(input: OemWebSetting): Promise<ActionResult> {
  const gateErr = await requireOwnerAdmin();
  if (gateErr) return gateErr;
  if (typeof input?.webPriceEnabled !== "boolean" || !validTiers(input.tiers)) {
    return { ok: false, error: "ขั้นค่ากำเหน็จไม่ถูกต้อง: ต้องมี 1-5 ขั้น จำนวนชิ้นเป็นจำนวนเต็มเรียงจากน้อยไปมากไม่ซ้ำ และค่ากำเหน็จมากกว่า 0" };
  }
  try {
    const { error } = await getServiceClient().schema(SCHEMA).rpc("oem_setting_set_web", {
      p_shop_id: getDevShopId(),
      p_tiers: input.tiers.map((t) => ({ minQty: t.minQty, makingThbPerGram: t.makingThbPerGram })),
      p_enabled: input.webPriceEnabled,
      p_actor_id: await actorId(),
    });
    if (error) throw error;
    revalidatePath("/oem/rates");
    return { ok: true, data: undefined };
  } catch (err) {
    logFailure("saveOemWebSetting", err);
    return { ok: false, error: "บันทึกการตั้งค่าราคาหน้าเว็บไม่สำเร็จ ลองใหม่อีกครั้ง" };
  }
}

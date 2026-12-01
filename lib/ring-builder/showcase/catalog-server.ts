// lib/ring-builder/showcase/catalog-server.ts — อ่าน rb_showcase_public (INVOKER · service_role · select อย่างเดียว) → ShowcaseCatalog (D2 P2 · design §4.1)
// ทางข้อมูล: page.tsx (server · host tools.) → getShowcaseCatalog() → unstable_cache 60 วิ (tag rb-showcase) → RPC + timeout 2 วิ → mapShowcaseCatalog → props
// 🔴 ห้ามใช้ "use cache" (ต้อง Next 16 และ 16.0–16.4.0 มี RCE — memory next-security-upgrade) · ใช้ unstable_cache ของ 15.5
// 🔴 ฟังก์ชันที่ห่อด้วย cache ต้อง "throw" เมื่อล้ม ไม่ใช่ return โหมด safe — ไม่งั้น unstable_cache จะจำโหมด safe ค้าง 60 วินาทีหลัง DB ฟื้น (H18)
//    ผู้เรียกชั้นนอก (getShowcaseCatalog) จับ throw แล้วคืน safeCatalog() โดยไม่เข้า cache
// 🔴 client ที่ใช้ไม่มี session ผู้ใช้ · ไม่แตะ cookie (tools. ห้าม Set-Cookie) · ห้าม import next/headers / lib/actions/** / ไฟล์ "use server" ในไฟล์นี้ (boundary.test.ts)
// 🔴 log เฉพาะ code (memory supabase-error-logging-trap: ห้าม log error ทั้งก้อน — มี PII) · ไม่ log ค่า payload
import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { getDevShopId } from "@/lib/dev/context";
import { getServiceClient } from "@/lib/supabase/server";
import { readErrorCode } from "@/lib/supabase/postgrest-error";
import { mapShowcaseCatalog, safeCatalog, type ShowcaseCatalog } from "./catalog";

/** tag ของ cache — P3 (หลังบ้านบันทึกสำเร็จ) เรียก revalidateShowcaseCatalog() เพื่อให้ราคาใหม่ถึงลูกค้าทันที · ไม่เรียก = เพดาน ≤ REVALIDATE_SECONDS */
export const SHOWCASE_CACHE_TAG = "rb-showcase";
export const SHOWCASE_REVALIDATE_SECONDS = 60;
export const SHOWCASE_FETCH_TIMEOUT_MS = 2000;

/** error ที่เรารู้ที่มา — code เป็นข้อความคงที่ (ปลอดภัยที่จะ log) */
export class ShowcaseCatalogError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = "ShowcaseCatalogError";
    this.code = code;
  }
}

/** ดึงสดจาก DB · ล้มทุกแบบ (RPC error · timeout · payload ผิดรูป · ไม่มีแบบเลย) = throw (ห้าม return safe — ดูหัวไฟล์) */
export async function fetchShowcaseCatalogLive(shopId: string, timeoutMs: number = SHOWCASE_FETCH_TIMEOUT_MS): Promise<ShowcaseCatalog> {
  const ac = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ac.abort();
      reject(new ShowcaseCatalogError("timeout"));
    }, timeoutMs);
  });
  try {
    const call = (async (): Promise<ShowcaseCatalog> => {
      const { data, error } = await getServiceClient().schema("analytics").rpc("rb_showcase_public", { p_shop_id: shopId, p_at: null }).abortSignal(ac.signal);
      if (error) throw new ShowcaseCatalogError(`rpc:${readErrorCode(error) ?? "none"}`);
      const mapped = mapShowcaseCatalog(data);
      if (!mapped) throw new ShowcaseCatalogError("invalid_payload");
      return mapped;
    })();
    call.catch(() => undefined); // timeout ชนะก่อน → ไม่ให้เกิด unhandled rejection จากฝั่ง call
    return await Promise.race([call, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// key = ["rb-showcase", ...args] — shopId เป็น argument จึงเข้า key เอง (ร้านละ entry) · revalidate 60 วิ · tag ให้ P3 ล้างทันที
const cachedLive = unstable_cache((shopId: string) => fetchShowcaseCatalogLive(shopId), ["rb-showcase"], {
  revalidate: SHOWCASE_REVALIDATE_SECONDS,
  tags: [SHOWCASE_CACHE_TAG],
});

/**
 * ใช้ที่ page.tsx (server) · ไม่รับ shop จาก client · ไม่ throw
 * ล้ม (ไม่มี env/DEV_SHOP_ID · DB ช้า >2 วิ · RPC error · payload ผิด) = safeCatalog() — หน้าใช้ได้แต่ไม่มีราคา/จำนวนวัน · ไม่ถูก cache (ครั้งถัดไปลองใหม่)
 */
export async function getShowcaseCatalog(): Promise<ShowcaseCatalog> {
  try {
    return await cachedLive(getDevShopId());
  } catch (err) {
    console.error("ring-showcase catalog failed", { code: err instanceof ShowcaseCatalogError ? err.code : (readErrorCode(err) ?? "(none)") });
    return safeCatalog();
  }
}

/** สำหรับ P3: เรียกหลังหลังบ้านบันทึกสำเร็จ — request ถัดไปของหน้าลูกค้าได้ค่าใหม่ (data cache ระดับ deployment ใช้ร่วม app./tools.) */
export function revalidateShowcaseCatalog(): void {
  revalidateTag(SHOWCASE_CACHE_TAG);
}

// app/api/oem-estimate/submit/route.ts — ส่งคำขอ (สาธารณะ · exempt แบบ exact) · multipart: clientKey, hp, payload (JSON), photos (<= 3)
// ด่าน: same-origin → body <= 4 MB → multipart → honeypot → schema strict → รูป (magic bytes + ตัด metadata) → RPC บันทึก → รูป/อีเมล
import { after, type NextRequest, type NextResponse } from "next/server";
import { getDevShopId } from "@/lib/dev/context";
import { JOB_PHOTO_DIM_SLACK_PX, MAX_BYTES } from "@/lib/images/constants";
import { cleanJpegForStorage, extractJpegDimensions, looksLikeJpeg } from "@/lib/images/server";
import { purgeExpiredOemRequests } from "@/lib/oem-estimate/purge";
import { failure, isSameOrigin, readBodyLimited, requestIpHash, respond } from "@/lib/oem-estimate/http";
import { MAX_PHOTOS, PHOTO_MAX_PX, SUBMIT_MAX_BODY_BYTES, parseClientKey, parseSubmitPayload, type SubmitResponse } from "@/lib/oem-estimate/schema";
import { submitRequest } from "@/lib/oem-estimate/server";

export const maxDuration = 60;
// มือถือเน็ตช้าส่ง 4 MB
const BODY_TIMEOUT_MS = 30_000;

// เก็บกวาดคำขอหมดอายุหลังตอบลูกค้าแล้ว — ต้องไม่ทำให้การส่งคำขอช้าหรือพัง
function schedulePurge(): void {
  try {
    after(() => purgeExpiredOemRequests(getDevShopId()));
  } catch {
    console.error("oem-estimate purge not scheduled");
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isSameOrigin(request)) return failure("forbidden");
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) return failure("bad_body");
  const read = await readBodyLimited(request, SUBMIT_MAX_BODY_BYTES, BODY_TIMEOUT_MS);
  if (!read.ok) return failure(read.reason);

  let form: FormData;
  try {
    form = await new Response(read.bytes, { headers: { "content-type": type } }).formData();
  } catch {
    return failure("bad_body");
  }

  // honeypot: บอทได้คำตอบหน้าตาสำเร็จ แต่ไม่แตะ DB
  if (form.get("hp")) return respond<SubmitResponse>({ ok: true, totalThb: null, photosSaved: 0 });

  const clientKey = parseClientKey(form.get("clientKey"));
  const rawPayload = form.get("payload");
  if (!clientKey || typeof rawPayload !== "string") return failure("invalid");
  let json: unknown;
  try {
    json = JSON.parse(rawPayload);
  } catch {
    return failure("invalid");
  }
  const parsed = parseSubmitPayload(json);
  if (!parsed) return failure("invalid");

  const files = form.getAll("photos");
  if (files.length > MAX_PHOTOS) return failure("invalid_photo");
  const photos: Uint8Array[] = [];
  for (const file of files) {
    if (typeof file === "string") return failure("invalid_photo");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!looksLikeJpeg(bytes)) return failure("invalid_photo");
    const clean = cleanJpegForStorage(bytes, MAX_BYTES);
    if (!clean.ok) return failure(clean.reason === "too_large" ? "photo_too_large" : "invalid_photo");
    // ไฟล์เล็กแต่ประกาศมิติมหาศาล = ระเบิดหน่วยความจำของคนเปิดดู
    const dims = extractJpegDimensions(clean.bytes);
    if (!dims || Math.max(dims.width, dims.height) > PHOTO_MAX_PX + JOB_PHOTO_DIM_SLACK_PX) return failure("invalid_photo");
    photos.push(clean.bytes);
  }

  try {
    const outcome = await submitRequest({ clientKey, ipHash: requestIpHash(request), contact: parsed.contact, items: parsed.items, photos });
    if (outcome.kind === "ok") {
      schedulePurge();
      return respond(outcome.body);
    }
    if (outcome.kind !== "error") return failure(outcome.kind);
    console.error("oem-estimate submit failed", { code: outcome.code });
  } catch {
    console.error("oem-estimate submit failed", { code: "unexpected" });
  }
  return failure("server");
}

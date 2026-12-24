// lib/oem-estimate/http.ts — ด่านร่วมของ 2 route สาธารณะ (exempt จาก middleware ⇒ route ต้องตรวจเองทั้งหมด)
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { clientIpFromHeaders, ipHashOrNull } from "@/lib/jobs/hash";
import type { Failure, FailureReason } from "./schema";

const NO_STORE = { "Cache-Control": "no-store" } as const;
/** หน้าต่าง rate limit ของ job_rate_limit_hit */
const WINDOW_S = 600;

const STATUS: Record<FailureReason, number> = {
  forbidden: 403,
  too_large: 413,
  timeout: 408,
  bad_body: 400,
  invalid: 400,
  invalid_photo: 400,
  photo_too_large: 413,
  rate_limited: 429,
  server: 500,
};

export function respond<T>(body: T, status = 200, headers: Record<string, string> = {}): NextResponse {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export function failure(reason: FailureReason): NextResponse {
  const headers: Record<string, string> =
    reason === "rate_limited" ? { "Retry-After": String(WINDOW_S - (Math.floor(Date.now() / 1000) % WINDOW_S)) } : {};
  return respond<Failure>({ ok: false, reason }, STATUS[reason], headers);
}

/** Origin (ถ้ามี) ต้อง host เท่ากับ request · ไม่มี Origin ต้องเป็น Sec-Fetch-Site: same-origin · ไม่มีทั้งสอง = ปฏิเสธ */
export function isSameOrigin(request: NextRequest): boolean {
  const host = request.headers.get("host");
  if (!host) return false;
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export function requestIpHash(request: NextRequest): string | null {
  return ipHashOrNull(clientIpFromHeaders((n) => request.headers.get(n)));
}

export type BodyRead = { ok: true; bytes: Uint8Array<ArrayBuffer> } | { ok: false; reason: "too_large" | "timeout" | "bad_body" };

/** อ่าน body แบบจำกัดทั้งขนาด (ทั้ง header และ stream จริง) และเวลา */
export async function readBodyLimited(request: NextRequest, maxBytes: number, timeoutMs: number): Promise<BodyRead> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) return { ok: false, reason: "too_large" };
  const stream = request.body;
  if (!stream) return { ok: true, bytes: new Uint8Array(0) };
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), timeoutMs);
  });
  try {
    for (;;) {
      const next = await Promise.race([reader.read(), deadline]);
      if (next === "timeout") {
        void reader.cancel().catch(() => {});
        return { ok: false, reason: "timeout" };
      }
      if (next.done) break;
      total += next.value.byteLength;
      if (total > maxBytes) {
        void reader.cancel().catch(() => {});
        return { ok: false, reason: "too_large" };
      }
      chunks.push(next.value);
    }
  } catch {
    return { ok: false, reason: "bad_body" };
  } finally {
    clearTimeout(timer);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  return { ok: true, bytes };
}

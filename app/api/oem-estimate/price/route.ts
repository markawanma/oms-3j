// app/api/oem-estimate/price/route.ts — ประเมินราคา (สาธารณะ · exempt แบบ exact) · ไม่บันทึกคำขอ
// ด่าน: same-origin → body <= 8 KB → JSON → schema strict → RPC (rate limit + คิดราคาใน DB) · error ข้อความกลาง log เฉพาะ code
import type { NextRequest, NextResponse } from "next/server";
import { failure, isSameOrigin, readBodyLimited, requestIpHash, respond } from "@/lib/oem-estimate/http";
import { PRICE_MAX_BODY_BYTES, parsePriceBody } from "@/lib/oem-estimate/schema";
import { estimatePrice } from "@/lib/oem-estimate/server";

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isSameOrigin(request)) return failure("forbidden");
  const read = await readBodyLimited(request, PRICE_MAX_BODY_BYTES, 5000);
  if (!read.ok) return failure(read.reason);

  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(read.bytes));
  } catch {
    return failure("bad_body");
  }
  const items = parsePriceBody(json);
  if (!items) return failure("invalid");

  try {
    const outcome = await estimatePrice(requestIpHash(request), items);
    if (outcome.kind === "ok") return respond(outcome.body);
    if (outcome.kind !== "error") return failure(outcome.kind);
    console.error("oem-estimate price failed", { code: outcome.code });
  } catch {
    console.error("oem-estimate price failed", { code: "unexpected" });
  }
  return failure("server");
}

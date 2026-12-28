// ทางเขียนข้อมูลเดียวของ GEM BALANCE — Route Handler (ห้าม Server Action: หน้าเป็น exempt path ของ auth gate)
// ด่านชุดเดียวกับ app/api/gem-quiz/submit: same-origin · ขนาด body · honeypot · form token · whitelist · RPC ตรวจซ้ำ
// รับแค่รหัสหยาบ — พลอยอันดับต้นคำนวณที่นี่ ไม่รับจาก client · ไม่อ่าน IP/User-Agent/cookie
// 🔴 import rank.ts เท่านั้น ห้าม import engine.ts (ดึง lunar-javascript)
import { NextResponse, type NextRequest } from "next/server";
import { verifyFormToken } from "@/lib/gem-quiz/form-token";
import { EL, ENGINE_VERSION, rankBalanceGems } from "@/lib/gem-balance/rank";
import { validateSubmission } from "@/lib/gem-balance/validate";
import { validateClick } from "@/lib/gem-balance/click";
import { validateFaq } from "@/lib/gem-balance/faq-ids";
import { getDevShopId } from "@/lib/dev/context";
import { getServiceClient } from "@/lib/supabase/server";
import { readErrorCode } from "@/lib/supabase/postgrest-error";

const MAX_BODY_BYTES = 1024;

const empty = (status: 204 | 429) => new NextResponse(null, { status });
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

function isSameOrigin(request: NextRequest): boolean {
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

/** เหตุการณ์นับ (กดปุ่ม / เปิดคำถาม) */
async function saveEvent(fn: "gem_balance_click" | "gem_balance_faq_open", args: Record<string, string>): Promise<NextResponse> {
  try {
    const { error } = await getServiceClient().schema("analytics").rpc(fn, { p_shop_id: getDevShopId(), ...args });
    if (error) throw error;
  } catch (err) {
    const code = readErrorCode(err);
    if (code === "P0001") return empty(429);
    if (code === "22023") return fail("ข้อมูลไม่ถูกต้อง", 400);
    console.error(`${fn} failed`, { code: code ?? "(none)" });
    return fail("บันทึกไม่สำเร็จ", 500);
  }
  return empty(204);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return fail("body ใหญ่เกินไป", 413);
  if (!isSameOrigin(request)) return fail("origin ไม่ถูกต้อง", 403);

  let body: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf-8") > MAX_BODY_BYTES) return fail("body ใหญ่เกินไป", 413);
    body = JSON.parse(raw);
  } catch {
    return fail("body ไม่ใช่ JSON ที่ถูกต้อง", 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return fail("body ต้องเป็น JSON object", 400);
  const b = body as Record<string, unknown>;

  if (b.hp !== undefined && b.hp !== null && b.hp !== "") return empty(204); // honeypot: ทิ้งเงียบ

  const token = verifyFormToken(typeof b.token === "string" ? b.token : null);
  if (!token.ok) {
    if (token.reason === "secret_unset") return fail("ระบบยังไม่พร้อมใช้งาน", 503);
    if (token.reason === "too_fast") return empty(204);
    return fail("token ไม่ถูกต้องหรือหมดอายุ", 400);
  }

  // นับการกดปุ่ม: ด่านเดียวกันทั้งหมด แต่ลงคนละตาราง ไม่ปนยอดผู้ทำ
  if (b.kind === "click") {
    const click = validateClick(b);
    return click
      ? saveEvent("gem_balance_click", { p_target: click.target, p_gem: click.gem, p_status: click.status, p_src: click.src })
      : fail("ข้อมูลไม่ถูกต้อง", 400);
  }
  if (b.kind === "faq") {
    const faq = validateFaq(b);
    return faq ? saveEvent("gem_balance_faq_open", { p_question: faq.question, p_src: faq.src }) : fail("ข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = validateSubmission(b);
  if (!parsed.ok) return parsed.kind === "version_mismatch" ? fail("มีเวอร์ชันใหม่ กรุณาโหลดหน้าใหม่", 409) : fail("ข้อมูลไม่ถูกต้อง", 400);
  const { goal, dm, level, climate, src, repeat } = parsed.data;
  const dmIndex = EL.indexOf(dm);

  try {
    const { error } = await getServiceClient().schema("analytics").rpc("gem_balance_submit", {
      p_shop_id: getDevShopId(),
      p_engine_version: ENGINE_VERSION,
      p_goal: goal,
      p_dm: dm,
      p_level: level,
      p_natal_top: rankBalanceGems(dmIndex, level, climate, "balance").top,
      p_goal_top: rankBalanceGems(dmIndex, level, climate, goal).top,
      p_src: src,
      p_is_repeat: repeat,
    });
    if (error) throw error;
  } catch (err) {
    const code = readErrorCode(err);
    if (code === "P0001") return empty(429);
    if (code === "22023") return fail("ข้อมูลไม่ถูกต้อง", 400);
    console.error("gem-balance submit failed", { code: code ?? "(none)" }); // ห้าม log error ทั้งก้อน
    return fail("บันทึกไม่สำเร็จ", 500);
  }
  return empty(204);
}

"use server";

// สถิติ GEM BALANCE (แบบเต็ม) สำหรับ /marketing/gem-quiz — pattern เดียวกับ gem-quiz-stats.ts
// 🔴 RPC ปล่อย service_role ผ่านเสมอ ด่าน owner/admin ที่มีผลจริงคือในไฟล์นี้
import { getServiceClient } from "@/lib/supabase/server";
import { getDevShopId } from "@/lib/dev/context";
import { getEffectiveRole } from "@/lib/auth/role";
import { isOwnerOrAdmin } from "@/lib/auth/owner-admin";
import type { ActionResult } from "@/lib/types";
import { readErrorCode } from "@/lib/supabase/postgrest-error";

export interface CodeCount {
  code: string;
  count: number;
}

export interface GemBalanceStats {
  respondents: number;
  allTied: number;
  gems: CodeCount[];
  elements: CodeCount[];
  goals: CodeCount[];
  goalGems: { goal: string; code: string; count: number }[];
  goalAllTied: CodeCount[];
  dmLevels: { dm: string; level: string; count: number }[];
  bySrc: CodeCount[];
  daily: CodeCount[];
  /** null = โหลดไม่สำเร็จ (ไม่ใช่ "ไม่มีข้อมูล") */
  clicks: { target: string; gem: string; status: string; count: number }[] | null;
  /** เปิดคำตอบ "ถามบ่อย" (code = รหัสคำถาม) · null = โหลดไม่สำเร็จ */
  faq: CodeCount[] | null;
}

/** คืน null เมื่อ shape ไม่ตรงสัญญา */
function rows<K extends string>(v: unknown, keys: readonly K[]): (Record<K, string> & { count: number })[] | null {
  const ok =
    Array.isArray(v) &&
    v.every((r) => typeof r === "object" && r !== null && typeof r.count === "number" && keys.every((k) => typeof r[k] === "string"));
  return ok ? (v as (Record<K, string> & { count: number })[]) : null;
}

function parse(raw: unknown): Omit<GemBalanceStats, "clicks" | "faq"> | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const gems = rows(r.gems, ["code"]);
  const elements = rows(r.elements, ["code"]);
  const goals = rows(r.goals, ["code"]);
  const goalGems = rows(r.goal_gems, ["goal", "code"]);
  const goalAllTied = rows(r.goal_all_tied, ["code"]);
  const dmLevels = rows(r.dm_levels, ["dm", "level"]);
  const bySrc = rows(r.by_src, ["code"]);
  const daily = rows(r.daily, ["code"]);
  if (typeof r.respondents !== "number" || typeof r.all_tied !== "number") return null;
  if (!gems || !elements || !goals || !goalGems || !goalAllTied || !dmLevels || !bySrc || !daily) return null;
  return { respondents: r.respondents, allTied: r.all_tied, gems, elements, goals, goalGems, goalAllTied, dmLevels, bySrc, daily };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FAILED = "โหลดสถิติแบบเต็มไม่สำเร็จ ลองใหม่อีกครั้ง";

/** ยอดเปิดคำถามเป็นของเสริม: RPC ยังไม่มี (0206 ยังไม่ apply) หรือล้ม = null ไม่ทำให้สถิติหลักหายไปด้วย */
async function faqCounts(from: string, to: string): Promise<CodeCount[] | null> {
  try {
    const { data, error } = await getServiceClient().schema("analytics").rpc("gem_balance_faq_stats", { p_shop_id: getDevShopId(), p_from: from, p_to: to });
    if (error) throw error;
    return rows(data, ["code"]);
  } catch (err) {
    console.error("gem_balance_faq_stats failed", { code: readErrorCode(err) ?? "(none)" });
    return null;
  }
}

export async function getGemBalanceStats(input: { from: string; to: string; includeRepeat: boolean }): Promise<ActionResult<GemBalanceStats>> {
  if (!isOwnerOrAdmin(await getEffectiveRole())) {
    return { ok: false, error: "เฉพาะเจ้าของร้าน/แอดมินเท่านั้นที่ดูสถิติแบบทดสอบพลอยได้" };
  }
  const { from, to, includeRepeat } = input ?? {};
  if (typeof from !== "string" || typeof to !== "string" || !DATE_RE.test(from) || !DATE_RE.test(to) || from > to || typeof includeRepeat !== "boolean") {
    return { ok: false, error: "ช่วงวันที่ไม่ถูกต้อง" };
  }
  try {
    const { data, error } = await getServiceClient().schema("analytics").rpc("gem_balance_stats", {
      p_shop_id: getDevShopId(),
      p_from: from,
      p_to: to,
      p_include_repeat: includeRepeat,
    });
    if (error) throw error;
    const parsed = parse(data);
    if (!parsed) console.error("getGemBalanceStats: RPC คืน shape ที่ไม่ตรงสัญญา");
    if (!parsed) return { ok: false, error: FAILED };
    // ยอดกดปุ่มเป็นของเสริม: โหลดไม่ได้ = null ไม่ทำให้สถิติหลักหายไปด้วย
    const clicks = await getServiceClient().schema("analytics").rpc("gem_balance_click_stats", { p_shop_id: getDevShopId(), p_from: from, p_to: to });
    if (clicks.error) console.error("gem_balance_click_stats failed", { code: readErrorCode(clicks.error) ?? "(none)" });
    return { ok: true, data: { ...parsed, clicks: clicks.error ? null : rows(clicks.data, ["target", "gem", "status"]), faq: await faqCounts(from, to) } };
  } catch (err) {
    console.error("getGemBalanceStats failed", { code: readErrorCode(err) ?? "(none)" });
    return { ok: false, error: FAILED };
  }
}

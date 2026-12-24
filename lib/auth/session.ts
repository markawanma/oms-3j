// lib/auth/session.ts — A2-lite (owner-approval auth gate). See
// docs/3j-jewelry/analytics/phase-auth-pii-hardening-design.md and the
// owner decision log, 16 ก.ย. 69.
//
// server-only: reads the REAL Supabase Auth session (getUserClient()) and
// the REAL shop_member row (service client). Deliberately separate from
// lib/dev/context.ts (DEV_ROLE/DEV_SHOP_ID) — that seam is UNCHANGED by this
// phase. Every existing page/action still reads DEV_ROLE/DEV_SHOP_ID; the
// functions here are only consumed by middleware.ts (the login/register/
// pending gate) and lib/actions/members.ts (the owner-only approval
// actions) — a deliberately small, auditable surface for the one place role
// actually has to be enforced for real in this phase.
//
// ⚠️ Update 3 พ.ย. 69: the "DEV_ROLE page keeps working" statement above holds
// for local dev only. On a REAL deployment (VERCEL_ENV set and != development,
// or NODE_ENV=production) lib/auth/role.ts ignores DEV_ROLE — with no session
// everyone is 'staff', including the owner if Supabase Auth is down.
import "server-only";
import { cache } from "react";
import { createHash, createHmac } from "node:crypto";
import { getServiceClient, getUserClient } from "@/lib/supabase/server";
import { getDevShopId } from "@/lib/dev/context";

export type ShopRole = "owner" | "admin" | "staff";

export interface SessionUser {
  id: string;
  email: string | null;
}

export interface SessionMembership {
  shopId: string;
  role: ShopRole;
}

export interface OwnerSession {
  userId: string;
  shopId: string;
}

/** Current Supabase Auth user for this request, or null if unauthenticated
 * or the session cookie is missing/invalid. Never throws on "no session" —
 * that is the expected, common case (every anonymous page load). */
// cache(): one auth round trip per render — layout, role gate and action guards all ask.
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await getUserClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
});

/**
 * shop_member row for a user, via the service client — same
 * bypasses-RLS-but-filters-explicitly pattern as every lib/actions/*.ts read
 * (see lib/supabase/server.ts's header). This app is single-shop (design
 * §A.5 / scripts/provision-member.mjs resolves "the" shop as the oldest
 * row), so a user has at most one membership row FOR THIS SHOP; `.maybeSingle()`
 * reflects that — if it ever throws PGRST116 (>1 row), that is a real
 * data-integrity bug worth surfacing, not something to silently .limit(1)
 * away.
 *
 * Security review 2026-09-17 (M1): `.eq("shop_id", getDevShopId())` — a user
 * with a shop_member row for a DIFFERENT shop (future multi-shop data, a
 * stale row, anything) must never be treated as a member of THIS shop just
 * because their user_id happens to match. Belt-and-suspenders alongside
 * getServiceClient() bypassing RLS: without this filter, that other shop's
 * role would flow straight into getEffectiveRole().
 */
export const getMembership = cache(async (userId: string): Promise<SessionMembership | null> => {
  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from("shop_member")
    .select("shop_id, role")
    .eq("user_id", userId)
    .eq("shop_id", getDevShopId())
    .maybeSingle();
  if (error || !data) return null;
  return { shopId: data.shop_id as string, role: data.role as ShopRole };
});

/**
 * Throws unless the current request has a real Supabase Auth session AND
 * that user is `owner` of a shop. Every export in lib/actions/members.ts
 * must call this FIRST, before touching any data — it is the only thing
 * standing between a pending/staff user and: the full list of every
 * unapproved signup email in the system (listPendingUsers), and the power
 * to grant/revoke shop access (approveMember/removeMember). A pending user
 * has a valid Supabase Auth session (that's how they got past middleware to
 * /pending at all) but no shop_member row, so getMembership() returning
 * null for them is load-bearing, not an edge case.
 */
export async function requireOwnerSession(): Promise<OwnerSession> {
  const user = await getSessionUser();
  if (!user) throw new Error("ไม่ได้เข้าสู่ระบบ");

  const membership = await getMembership(user.id);
  if (!membership || membership.role !== "owner") {
    throw new Error("ต้องเป็นเจ้าของร้านเท่านั้น");
  }

  return { userId: user.id, shopId: membership.shopId };
}

/**
 * Second layer of defense for every MUTATION in lib/actions/catalog.ts
 * (security review 2026-09-16, C1). C1(a) already stops /stock/hero from
 * pulling those actions into its bundle in the first place — this is the
 * belt-and-suspenders check so a future page/route that legitimately does
 * import catalog.ts (or any other server action file that starts calling
 * this) can't reach a write with no session, even if it forgets to check
 * getDevRole() itself.
 *
 * AUTH_GATE !== "on" -> no-op (matches every other A1 page/action: this
 * phase does not change behavior for the current dev/DEV_ROLE flow at all).
 * (3 พ.ย. 69: on a real deployment turning the gate off no longer restores
 * DEV_ROLE authority — see lib/auth/role.ts (e); the no-session caller is
 * 'staff' there, so this lever cannot hand out owner rights any more.)
 * AUTH_GATE === "on" -> throws unless there's a real Supabase Auth session.
 * Deliberately does NOT check shop_member here (unlike requireOwnerSession)
 * — role/membership stays whatever lib/dev/context.ts's requireOwnerAdmin()
 * already gates in that file; this only closes the "no session at all"
 * gap, same fail-closed shape as middleware.ts.
 */
export async function requireSessionIfGateOn(): Promise<void> {
  if (process.env.AUTH_GATE !== "on") return;
  const user = await getSessionUser();
  if (!user) throw new Error("ไม่ได้เข้าสู่ระบบ");
}

type MemberAccess = "ok" | "no-session" | "not-member";

/**
 * Resolved once per request (React.cache — same lifetime as getEffectiveRole)
 * so a page that renders several guarded actions pays for getUser + the
 * shop_member lookup once, not per action. Returns a status instead of
 * throwing so a failed check is never cached as a rejected promise and the
 * caller picks its own failure shape. Every failure mode (no cookie, Supabase
 * Auth env missing, shop_member lookup error) collapses to "denied" — this is
 * a gate, so "couldn't confirm" must never read as "is a member". The error
 * object is deliberately NOT logged (supabase-error-logging-trap).
 */
const resolveMemberAccess = cache(async (): Promise<MemberAccess> => {
  let user: SessionUser | null;
  try {
    user = await getSessionUser();
  } catch {
    return "no-session";
  }
  if (!user) return "no-session";
  try {
    // getMembership is pinned to getDevShopId() and treats a missing row as
    // null — a pending signup (valid session, no shop_member row) lands here.
    return (await getMembership(user.id)) ? "ok" : "not-member";
  } catch {
    return "not-member";
  }
});

/**
 * Second auth layer INSIDE server actions (security fix 25 ต.ค. 69,
 * extension-gate bypass). middleware.ts is the first layer, but it is a path
 * matcher: any future matcher/exemption mistake leaves every action that has
 * no guard of its own callable by an outsider (who resolves to role `staff`,
 * lib/auth/role.ts noSessionRole()). Call this as the FIRST statement of
 * every exported action that has no requireOwnerAdmin / requireWriteAccess /
 * guard() / token check of its own.
 *
 * Stronger than requireSessionIfGateOn on purpose: /register lets anyone
 * create a Supabase session, so "has a session" is not "is approved". This
 * additionally requires a shop_member row for THIS shop (approved by an
 * owner — approveMember inserts it; pending users never have one).
 *
 * AUTH_GATE !== "on" -> no-op (dev / rollback lever unchanged).
 * Throws Error(...) — ActionResult-style callers use denyIfNotMember() in
 * lib/auth/action-guard.ts instead; raw-data/throw-style callers use this.
 */
export async function requireMemberIfGateOn(): Promise<void> {
  if (process.env.AUTH_GATE !== "on") return;
  const access = await resolveMemberAccess();
  if (access === "no-session") throw new Error("ไม่ได้เข้าสู่ระบบ");
  if (access === "not-member") throw new Error("บัญชียังไม่ได้รับอนุมัติ");
}

/**
 * SIGNUP_CODE_SECRET if set; otherwise sha256(SUPABASE_SERVICE_ROLE_KEY) as
 * a fallback so this still works in an environment that never set the
 * dedicated secret (dev/preview). Never returns the raw service-role key
 * itself as the HMAC key — only its hash — so a leaked verify code can't be
 * worked backwards toward the service key. server-only module, never
 * imported client-side (see file header).
 */
function signupCodeSecret(): string {
  const explicit = process.env.SIGNUP_CODE_SECRET;
  if (explicit) return explicit;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return createHash("sha256").update(serviceKey).digest("hex");
}

/**
 * 6-char uppercase code the owner reads back from the pending user
 * out-of-band (e.g. asked over LINE/phone: "โค้ดยืนยันของคุณคืออะไร") before
 * approving them.
 *
 * Security review 2026-09-16 (M4): this USED to be `userId.slice(-6)` — a
 * literal substring of the id, so anyone who ever saw a user's id (e.g. in
 * a URL, a log line, or Supabase Auth's dashboard) could derive their
 * "verify code" without ever talking to them, defeating the whole point of
 * an out-of-band check. Now HMAC-SHA256(userId, secret) truncated to 6 hex
 * chars — deterministic per userId (same input always reproduces the same
 * code, so the owner and the pending user always see the same 6 characters)
 * but not derivable from the id alone without the server-side secret.
 * lib/actions/members.ts's PendingUser type no longer ships this value to
 * the owner's browser either (M4) — approveMember() recomputes it
 * server-side from userId, so reading it off the /settings/members screen
 * is no longer possible; the owner must actually get it from the pending
 * user.
 */
export function verifyCodeFor(userId: string): string {
  const digest = createHmac("sha256", signupCodeSecret()).update(userId).digest("hex");
  return digest.slice(0, 6).toUpperCase();
}

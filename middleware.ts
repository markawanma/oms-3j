// middleware.ts — A2-lite (owner-approval auth gate), on top of Phase A1.
// See docs/3j-jewelry/analytics/phase-auth-pii-hardening-design.md §A.1/§A.3
// and the owner decision log, 16 ก.ย. 69.
//
// GATE controlled by AUTH_GATE env var:
//   - AUTH_GATE !== "on"  -> IDENTICAL to A1: refresh the session cookie if
//     one exists, never redirect, never block anything. Every DEV_ROLE/
//     DEV_SHOP_ID page keeps working exactly as before. This is the
//     documented rollback lever — flip AUTH_GATE back off (or unset it), no
//     redeploy-of-code needed, just an env var change.
//     ⚠️ On a REAL deployment (VERCEL_ENV set and != development, or
//     NODE_ENV=production) DEV_ROLE is ignored by lib/auth/role.ts (3 พ.ย. 69),
//     so with the gate off every request without a session is 'staff' — owner
//     included if Supabase Auth is down. This lever no longer hands back
//     owner rights; it only stops redirecting.
//   - AUTH_GATE === "on" -> hard-gate every page below:
//       (a) no session          -> 302 /login?next=<sanitized original path>
//       (b) session, no member  -> 302 /pending
//       (c) session + member    -> pass through
//     plus the reverse redirects so an already-authenticated user can't sit
//     on /login, /register, or /pending: session+member on any of those
//     three -> /dashboard; session-no-member on /login or /register -> the
//     canonical waiting room, /pending.
//
// Applies equally to GET (page loads) and POST (Next.js Server Actions post
// to the same route) — this file does not branch on method, so an
// unauthenticated POST to a gated route is redirected before the Server
// Action's code ever runs, exactly like a GET would be. That's what makes
// "server action POST ไม่มี session → redirect เหมือนกัน (ห้ามรัน)" true
// without any extra code: the action lives behind the same route match.
//
// Membership check below builds its OWN inline Supabase client with the
// service-role key, rather than importing getServiceClient() from
// lib/supabase/server.ts — that file is marked "server-only" (throws if
// pulled into a non-Node runtime) and this file runs on the Edge runtime.
// The inline client here uses plain @supabase/supabase-js (fetch-based, no
// Node APIs), same as scripts/provision-member.mjs's admin client, just
// constructed per-request instead of module-cached (Edge middleware
// instances are not guaranteed to persist a module-level singleton across
// requests the way a long-lived Node server would).
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { sanitizeNextParam } from "@/lib/auth/sanitize-next";
import { TOOLS_ORIGIN, isToolsHost, isToolsPassthroughPath } from "@/lib/site/hosts";

const AUTH_ENTRY_PATHS = new Set(["/login", "/register", "/pending"]);

function isApiPath(pathname: string): boolean {
  return pathname.startsWith("/api/");
}

/** Copies every cookie set on `source` (the refreshed-session response from
 * supabase.auth.getUser()'s setAll callback below) onto `target` before it
 * goes out. Security review 2026-09-16 (M3): NextResponse.redirect()/
 * NextResponse.json() build a brand-new response object — any Set-Cookie
 * Supabase just queued on `response` (a refreshed/rotated session token) is
 * NOT carried over automatically. Skipping this drops the refreshed cookie
 * on every redirect this file issues, silently shortening (or breaking)
 * the user's session on exactly the requests where middleware had to do
 * the most work. */
function withCookiesFrom(source: NextResponse, target: NextResponse): NextResponse {
  source.cookies.getAll().forEach((c) => target.cookies.set(c));
  return target;
}

/** api/* callers get a JSON 401 instead of a redirect they can't follow
 * usefully (no browser navigation to honor a 302 with). Today the only
 * route under /api/ that reaches this file at all is /api/webhooks/* — and
 * that's excluded by config.matcher below (marketplace callers, signature
 * auth, no browser session to begin with) — so this branch is currently
 * unreachable in practice. Keeping it as an explicit, tested branch rather
 * than deleting it: any FUTURE /api/* route the web app calls with fetch()
 * needs this behavior on day one, not as a follow-up bug once someone
 * notices the browser silently "failed" to follow a JSON redirect.
 */
function denyOrRedirect(request: NextRequest, target: URL, source: NextResponse): NextResponse {
  if (isApiPath(request.nextUrl.pathname)) {
    return withCookiesFrom(source, NextResponse.json({ error: "unauthorized" }, { status: 401 }));
  }
  return withCookiesFrom(source, NextResponse.redirect(target));
}

/** ชั้น (2) ของ host tools. (design-tools-hub §1 · security M1): ครอบ "ทุก path" บน tools. (matcher แบบ has-host ใน config ด้านล่าง — ไม่ขึ้นกับว่า path นั้น exempt บน app. หรือไม่)
 * "/" -> rewrite hub (/tools) · path ใน allowlist (3 หน้าลูกค้า + endpoint + asset) -> next() · นอกนั้น -> 307 "/" (ไม่พึ่ง redirects() ของ next.config ชั้นเดียว)
 * 🔴 ตัดสิทธิ์อย่างเดียว: return ก่อนอ่าน env/สร้าง Supabase client/แตะ cookie → ไม่มี Set-Cookie · ไม่ขึ้นกับ AUTH_GATE · ปลอม Host นี้ = เห็นน้อยลง
 * header next-action บน tools. -> ไม่ปล่อยถึง handler (ทุก path: "/" ตอบ 405 · อื่นๆ 307 "/") · non-GET/HEAD บน "/" = 405 · redirect เป็น absolute TOOLS_ORIGIN (ไม่เชื่อ Host ที่ส่งมา) */
function toolsHostResponse(request: NextRequest): NextResponse {
  const method = request.method.toUpperCase();
  const pathname = request.nextUrl.pathname;
  const hasAction = request.headers.has("next-action");
  if (pathname === "/") {
    if (hasAction || (method !== "GET" && method !== "HEAD")) {
      return new NextResponse(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    return NextResponse.rewrite(new URL("/tools", request.url));
  }
  if (!hasAction && isToolsPassthroughPath(pathname)) return NextResponse.next();
  return NextResponse.redirect(new URL("/", TOOLS_ORIGIN), 307);
}

export async function middleware(request: NextRequest) {
  if (isToolsHost(request.headers.get("host"))) return toolsHostResponse(request);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const gateOn = process.env.AUTH_GATE === "on";

  // Anon key isn't provisioned in every environment yet — skip refresh (and,
  // by extension, the entire gate below) rather than throw on every
  // request. A missing anon key is a deliberate fail-OPEN for "auth isn't
  // configured at all" (matches A1) ONLY while AUTH_GATE is off — that's
  // the pre-A2-lite behavior every dev/preview environment relies on today.
  //
  // Security review 2026-09-16 (H1): once someone has explicitly turned
  // AUTH_GATE=on, a missing url/anonKey must NOT silently fall through to
  // "every page open to everyone" — that combination means "operator
  // intended a hard gate but the deploy is broken," and serving every
  // gated page unauthenticated in that state is worse than a visible
  // outage. Fail closed with 503 instead; fixing the env vars is the only
  // way out (same as any other genuine misconfiguration).
  if (!url || !anonKey) {
    if (!gateOn) return NextResponse.next();
    // No dedicated error page to redirect to here (that would need the same
    // Supabase client this branch exists because we don't have) — a flat
    // JSON 503 for both page and API requests is the honest answer.
    return NextResponse.json({ error: "auth misconfigured" }, { status: 503 });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!gateOn) {
    // A1 behavior, unchanged: refresh only, never branch on the result.
    return response;
  }

  const pathname = request.nextUrl.pathname;
  const isAuthEntry = AUTH_ENTRY_PATHS.has(pathname);

  // (a) No session.
  if (!user) {
    if (isAuthEntry) return response; // /login, /register, /pending must be reachable to start the flow
    const next = sanitizeNextParam(pathname + request.nextUrl.search);
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", next);
    return denyOrRedirect(request, loginUrl, response);
  }

  // Has a session — resolve membership with a fresh, per-request
  // service-role client (see file header for why this isn't
  // getServiceClient()).
  const serviceUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  let hasMembership = false;
  if (serviceUrl && serviceKey) {
    const admin = createClient(serviceUrl, serviceKey, { auth: { persistSession: false } });
    const { count, error } = await admin
      .from("shop_member")
      .select("user_id", { count: "exact", head: true })
      .eq("user_id", user.id);
    // Fail CLOSED on error (network hiccup, misconfigured key, etc.) —
    // never treat "couldn't confirm membership" as "is a member". Worst
    // case an owner sees /pending for a moment on a flaky request; the
    // alternative (fail open) would let an unapproved session through.
    hasMembership = !error && (count ?? 0) > 0;
  }
  // else: service key missing while AUTH_GATE=on — same fail-closed
  // reasoning; hasMembership stays false, so this falls into the
  // no-membership branch below (-> /pending, or a redirect loop away from
  // real pages). A misconfigured service key with the gate on is a config
  // error worth being loud about in ops, not silently bypassing the gate.

  // (c) session + member.
  if (hasMembership) {
    if (isAuthEntry) return withCookiesFrom(response, NextResponse.redirect(new URL("/dashboard", request.url)));
    return response;
  }

  // (b) session, no member.
  if (pathname === "/pending") return response;
  return denyOrRedirect(request, new URL("/pending", request.url), response);
}

export const config = {
  // Exempt (per design §A.3 + owner decision §E.1, extended for A2-lite):
  // /shop (public storefront, anon key + shop_catalog view already its own
  // security boundary), /api/webhooks/* (marketplace callers, no browser
  // session, auth = webhook signature), /stock/hero (public wall-display
  // screen, no money/PII), /gem-quiz + /api/gem-quiz/submit — exact paths
  // only, NOT their subtrees (security audit M3, 4 ต.ค. 69: a future route
  // added under /api/gem-quiz/ must earn its own exemption explicitly; see
  // lib/auth/exempt-path.ts) — public gem quiz via
  // QR on the thank-you card — docs/3j-jewelry/analytics/design-gem-quiz.md
  // §1.2/§8: no customer identity is ever collected here, auth = a signed
  // form token + honeypot + a DB-side circuit breaker checked inside
  // app/api/gem-quiz/submit/route.ts and lib/gem-quiz/**, NOT a session —
  // lib/gem-quiz/** and app/(quiz)/** must never import a "use server" file,
  // see that design doc's §1.2 for why an exempt page importing one would
  // bypass this very gate), /ring-size (public ring-size measuring tool —
  // exact page only, same anchoring as gem-quiz: /ring-sizes,
  // /ring-size-admin, /ring-size/x stay gated — see
  // lib/auth/exempt-path.test.ts) + /api/ring-size/event (25 ต.ค. 69:
  // anonymous usage stats for that tool — design-ring-size-analytics §2/§5;
  // EXACT endpoint only, never the /api/ring-size subtree: /api/ring-size,
  // /api/ring-size/event/x, /api/ring-size/events, /api/ring-size-x stay
  // gated; no identity collected, auth = same-origin + 1 KB cap + allowlist +
  // DB circuit breaker inside app/api/ring-size/event/route.ts), plus Next
  // internals + static assets.
  //
  // "login" was excluded here in A1 (gate never branched, so there was
  // nothing for middleware to do on the login page). A2-lite needs the gate
  // to run there too — to redirect an already-authenticated user OFF
  // /login — so it's no longer in this list. /register and /pending were
  // never excluded (they didn't exist in A1); they fall through to the
  // catch-all below same as every other page, which is what lets rule (b)
  // and the reverse "already authenticated" redirects apply to them. (These
  // three ARE anchored already: AUTH_ENTRY_PATHS.has(pathname) above is an
  // exact Set lookup, not a prefix/regex match, so there is no
  // "/loginx"-style bypass to guard against for them — see
  // lib/auth/exempt-path.ts's header for why the FIVE below need the
  // explicit anchor instead.)
  //
  // /gem-balance + /api/gem-balance/submit (23 ธ.ค. 69): หน้า GEM BALANCE สาธารณะ + รับผลแบบไม่ระบุตัวตน — exact path เท่านั้น (ดู exempt-path.ts)
  //
  // /oem-estimate + /api/oem-estimate/price|submit (24 ธ.ค. 69): หน้า public ประเมินราคางานสั่งผลิต — exact path เท่านั้น (ดู exempt-path.ts)
  //
  // Security review 2026-09-16 (H3): each alternative below is anchored
  // with `(?:/|$)` — a bare prefix like `shop` would ALSO match
  // "/shopee-import" (Next's negative-lookahead matcher only requires the
  // alternative to match a PREFIX of the remaining path, not the whole
  // segment), silently exempting a route that was never meant to bypass the
  // gate. `(?:/|$)` forces the match to end exactly at "shop" or continue
  // with a "/" — i.e. only "/shop" and "/shop/...". Keep this regex and
  // lib/auth/exempt-path.ts's isExemptPath() in sync by hand — Next.js's
  // `matcher` must be a statically-analyzable literal (no imported
  // constant/template literal allowed), so the two can't share one source
  // of truth; lib/auth/exempt-path.test.ts is what actually proves they
  // agree.
  //
  // 🔴 Static-asset alternatives — security fix 25 ต.ค. 69 (extension-gate
  // bypass). They USED to be one alternative, `.*\.(?:svg|png|...)$`, which
  // matched at ANY depth: `/orders/x.png`, `/live/x.png` ... skipped
  // middleware entirely, so the dynamic route (`live/[id]`, `orders/[id]` ...)
  // rendered with id="x.png" for an anonymous caller, its page chunk exposed
  // Server Action IDs, and a POST with `Next-Action` to that same URL ALSO
  // skipped the gate — every action without its own in-function guard ran for
  // an outsider (who resolves to role `staff`, lib/auth/role.ts). Confirmed on
  // production with GET: /orders/x.png -> 200, /live/x -> 307 /login.
  // Now only files that really exist under public/ are exempt:
  //   [^/]+\.ext$           ROOT-level only (3j-logo.png/.svg, favicon.ico) —
  //                         no "/" allowed, so nothing under a route matches
  //   gem-quiz/[^/]+\.ext$  exactly one level (gem-quiz/og.png, the public
  //                         quiz's Open Graph image) — /gem-quiz/deep/x.png
  //                         stays gated
  //   ring-size/[^/]+\.ext$ same, for the public /ring-size page's own
  //                         assets (ring-size/3j-mark.png) — added 27 ต.ค. 69
  //                         when merging over the ring-size release
  // Safe only while NO route lives at the root with a dynamic segment (no
  // app/[slug]) — otherwise `/x.png` would reach it. A new folder under
  // public/ must be added HERE and in lib/auth/exempt-path.ts on purpose;
  // exempt-path.test.ts compiles this literal with Next's own matcher
  // compiler and fails on drift.
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|api/webhooks(?:/|$)|api/gem-quiz/submit/?$|api/gem-balance/submit/?$|api/ring-size/event/?$|api/ring-builder/quote/?$|api/oem-estimate/price/?$|api/oem-estimate/submit/?$|shop(?:/|$)|gem-quiz/?$|ring-size/?$|ring-builder/?$|gem-balance/?$|pee-chong/?$|birth-gems/?$|ring-finger/?$|silver-history/?$|oem-estimate/?$|tools/?$|stock/hero(?:/|$)|w/[A-Za-z0-9_-]+/?$|w/s/[A-Za-z0-9_-]+/?$|[^/]+\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$|gem-quiz/[^/]+\\.(?:svg|png|jpg|jpeg|webp)$|ring-size/[^/]+\\.(?:svg|png|jpg|jpeg|webp)$).*)",
    // security M1 (18 พ.ย. 69): บน host tools. middleware ต้องรัน "ทุก path" — path ที่ exempt ข้างบน (/shop /stock/hero /w/* /api/webhooks) จะไม่ผ่านชั้น (2)
    // ถ้าไม่มีรายการนี้ และจะเหลือชั้น (1) ใน next.config.mjs ชั้นเดียว · มีผลเฉพาะ Host = tools. (matchHas: lowercase + ตัด :port · "." ท้ายต้องมี \\.? เอง)
    // → app./preview/localhost ไม่เปลี่ยนพฤติกรรม · literal host ต้องตรง TOOLS_HOST (lib/site/tools-host.test.ts) · string ตัวแรกคือ matcher ฝั่ง app. (test อื่นอ่านเฉพาะตัวนั้น)
    { source: "/:path*", has: [{ type: "host", value: "tools\\.3jthailand\\.com\\.?" }] },
  ],
};

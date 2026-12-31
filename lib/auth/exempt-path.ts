// lib/auth/exempt-path.ts — A2-lite (security review 2026-09-16, H3).
//
// middleware.ts's `config.matcher` is what ACTUALLY decides which routes
// bypass the auth gate — Next.js skips running the middleware function
// entirely for any path that fails to match that pattern. This file is a
// pure, unit-testable mirror of that same anchoring logic, kept ONLY so
// exempt-path.test.ts can prove the anchoring is correct without spinning
// up the Edge middleware runtime.
//
// ⚠️ Next.js requires `matcher` to be a statically-analyzable literal (no
// imported constant, no template literal built from a shared module) — so
// this can NOT be imported into middleware.ts and used to build the actual
// matcher. The two regexes are hand-kept in sync; if you change one, change
// the other, then run this file's test.
//
// Deliberately does NOT cover /login, /register, /pending — those are
// exempted differently, via `AUTH_ENTRY_PATHS.has(pathname)` (an exact Set
// lookup in middleware.ts), which has no prefix-match failure mode to
// anchor against in the first place.
//
// gem-quiz/?$ + api/gem-quiz/submit/?$ added for the public gem quiz (QR on
// the thank-you card — docs/3j-jewelry/analytics/design-gem-quiz.md §8):
// same anchoring reasoning as shop/stock/hero above, same R-10 look-alike
// risk (/gem-quizzes, /gem-quiz-admin, /api/gem-quiz-x must stay gated — see
// exempt-path.test.ts). Security audit M3 (4 ต.ค. 69): deliberately exempts
// ONLY the exact page and exact submit endpoint, not the whole subtree —
// `api/gem-quiz(?:/|$)` would have silently made any FUTURE route under
// /api/gem-quiz/ (e.g. a stats/export endpoint) public with no test catching
// it. A new route under this prefix must earn its own exemption explicitly.
//
// ring-size/?$ เพิ่ม 24 ต.ค. 69 (หน้าเครื่องมือวัดไซส์แหวนสาธารณะ — ตัวหน้าไม่มี DB/ข้อมูลส่วนตัว · การส่งสถิติไม่ระบุตัวตนอยู่ที่ endpoint แยกด้านล่าง): exact path เท่านั้น แบบเดียวกับ gem-quiz
// (/ring-sizes · /ring-size-admin · /ring-size/x · /api/ring-size-x ต้องยังถูก gate — ดู exempt-path.test.ts) · ต้องแก้คู่กับ middleware.ts matcher
//
// api/ring-size/event/?$ เพิ่ม 25 ต.ค. 69 (เก็บสถิติ /ring-size แบบไม่ระบุตัวตน — design-ring-size-analytics §2/§5 · F8):
// 🔴 exact endpoint เท่านั้น แบบเดียวกับ api/gem-quiz/submit — ห้ามเป็น `api/ring-size(?:/|$)` (จะเปิดทั้ง subtree ให้ route ในอนาคต
// เช่น stats/export โดยไม่มีใครรู้) · ต้องไม่หลุด: /api/ring-size · /api/ring-size/ · /api/ring-size/event/x · /api/ring-size/events ·
// /api/ring-size/event-x · /api/ring-sizes/event · /api/ring-size-x · ตัวพิมพ์ใหญ่ · traversal (ดู exempt-path.test.ts) · ต้องแก้คู่กับ middleware.ts matcher
//
// ring-builder/?$ + api/ring-builder/quote/?$ เพิ่ม 10 พ.ย. 69 (หน้า "ออกแบบแหวนแถวเอง" สาธารณะ + endpoint ออกราคา/รหัส — design-ring-builder §2/§4/§16):
// 🔴 exact path เท่านั้น เหมือน gem-quiz/ring-size — ห้ามเป็น `ring-builder(?:/|$)` / `api/ring-builder(?:/|$)` · ต้องไม่หลุด: /ring-builders · /ring-builder-admin · /ring-builder/x ·
// /api/ring-builder · /api/ring-builder/x · /api/ring-builder/quote/x · /api/ring-builder/quotes · /api/ring-builders/quote · ตัวพิมพ์ใหญ่ · traversal (ดู exempt-path.test.ts)
// ไม่เพิ่ม asset rule ของ public/ring-builder/ (รูปการ์ดอยู่ Supabase Storage) · ต้องแก้คู่กับ middleware.ts matcher
//
// w/<token> เพิ่ม 12 ต.ค. 69 (ระบบใบงาน J1 — หน้าช่างสแกน QR ไม่ login · design-job-tracking.md §5.5):
// 🔴 เป็น "prefix /w/" แบบแคบที่สุด — ยอมเฉพาะ "หนึ่งเซกเมนต์ต่อท้าย /w/" ที่เป็นอักขระ base64url ล้วน [A-Za-z0-9_-]+ แล้วจบ
// (ไม่มี /w/ ล้วน · ไม่มีเซกเมนต์ซ้อน · ไม่มี ".." / "%2e" / "." — traversal อย่าง /w/../oem ไม่ผ่านรูปแบบนี้ จึงยังถูก gate)
// token จริง 43 ตัว · ความยาว/รูปแบบที่ผิดไปตกที่หน้าช่างซึ่งแสดง "ลิงก์ใช้ไม่ได้" โดยไม่แตะข้อมูลใด
// ไม่ใช้ `{n,m}` ใน matcher เพราะ Next แปลง matcher ด้วย path-to-regexp (ปีกกาในกลุ่ม regex เสี่ยงตีความผิด) — ตรวจความยาวที่หน้าแทน
//
// w/s/<token> เพิ่ม 20 ต.ค. 69 (W1 — ผู้จัดการเปิดใบจากมือถือด้วย QR ร้าน + PIN · design-job-lots-shopfloor.md §7.1):
// 🔴 แคบเท่าเดิม: ยอมเฉพาะ "w/s/ + หนึ่งเซกเมนต์ base64url ล้วน + จบ" — ไม่มี /w/s/ ล้วน · ไม่มีเซกเมนต์ซ้อน (/w/s/<token>/x) · ไม่มี ".." / "%2e" / "." · `s` ต้องเป็นตัวเดียวเป๊ะ (ไม่ใช่ /w/sx/<token>)
// (หมายเหตุ: /w/s เองตรงกับ alternative เดิม w/<token> เพราะ "s" เป็นอักขระ base64url — หน้าช่างแสดง "ลิงก์ใช้ไม่ได้" ตามเดิม ไม่แตะข้อมูลใด)
// ต้องแก้คู่กับ middleware.ts matcher แล้วรัน exempt-path.worker.test.ts
//
// 🔴 static asset (แก้ 25 ต.ค. 69 — ช่อง extension-gate bypass): เดิมเป็น `.*\.(?:svg|png|jpg|...)$` ยอมนามสกุล "ที่ความลึกใดก็ได้"
// → /orders/x.png · /live/x.png ฯลฯ หลุด middleware ทั้งที่เป็น dynamic route จริง (id="x.png") → หน้า render ให้คนนอก, chunk เผย Server Action ID,
// และ POST Next-Action ไป URL เดียวกันก็ข้าม gate → action ที่ไม่มี guard ในตัวรันได้ (คนนอกถูกนับเป็น role staff)
// ตอนนี้ยอมเฉพาะไฟล์ที่มีจริงใน public/: (1) ไฟล์ระดับ root เท่านั้น `[^/]+\.ext$` (ห้ามมี "/") (2) `gem-quiz/[^/]+\.ext$` ลึกหนึ่งชั้นพอดี (og.png) (3) `ring-size/[^/]+\.ext$` แบบเดียวกัน (3j-mark.png ของหน้า /ring-size — เพิ่ม 27 ต.ค. 69 ตอน merge ทับงาน ring-size)
// ปลอดภัยตราบที่ไม่มี route ระดับ root ที่เป็น dynamic segment (ไม่มี app/[slug]) · เพิ่มโฟลเดอร์ใหม่ใต้ public/ = ต้องเพิ่มที่นี่ + middleware.ts โดยตั้งใจ
// tools/?$ เพิ่ม 18 พ.ย. 69 (hub หน้ารวมเครื่องมือลูกค้า — static ไม่มี DB/env · design-tools-hub §2): exact เท่านั้น — /toolsx · /tools/x · /tools-admin · /TOOLS ต้องยัง gate
// (lib/auth/exempt-path.tools.test.ts) · ต้องแก้คู่กับ middleware.ts matcher · บน host tools. ถูกส่งไป "/" ด้วย redirects() ใน next.config.mjs (ไม่ขึ้นกับไฟล์นี้)
// gem-balance/?$ เพิ่ม 23 ธ.ค. 69 (หน้า GEM BALANCE สาธารณะ) + api/gem-balance/submit/?$ (รับผลแบบไม่ระบุตัวตน ด่านอยู่ใน route): exact เท่านั้น — /gem-balances · /gem-balance/x · /api/gem-balance · /api/gem-balance/submit/x ต้องยัง gate
// pee-chong/?$ เพิ่ม 27 ธ.ค. 69 (หน้าความรู้ปีชง static ไม่มี DB): exact เท่านั้น
// oem-estimate/?$ + api/oem-estimate/price|submit/?$ เพิ่ม 24 ธ.ค. 69 (ประเมินราคางานสั่งผลิต · 0204): exact เท่านั้น — /oem (หลังบ้าน) · /oem-estimates · /oem-estimate/x ·
// /api/oem-estimate · /api/oem-estimate/price/x ต้องยัง gate (exempt-path.oem-estimate.test.ts) · ต้องแก้คู่กับ middleware.ts matcher
const EXEMPT_PATTERN =
  /^(?:_next\/static|_next\/image|favicon\.ico|api\/webhooks(?:\/|$)|api\/gem-quiz\/submit\/?$|api\/gem-balance\/submit\/?$|api\/ring-size\/event\/?$|api\/ring-builder\/quote\/?$|api\/oem-estimate\/price\/?$|api\/oem-estimate\/submit\/?$|shop(?:\/|$)|gem-quiz\/?$|ring-size\/?$|ring-builder\/?$|gem-balance\/?$|pee-chong\/?$|birth-gems\/?$|ring-finger\/?$|silver-history\/?$|oem-estimate\/?$|tools\/?$|stock\/hero(?:\/|$)|w\/[A-Za-z0-9_-]+\/?$|w\/s\/[A-Za-z0-9_-]+\/?$|[^/]+\.(?:svg|png|jpg|jpeg|gif|webp|ico)$|gem-quiz\/[^/]+\.(?:svg|png|jpg|jpeg|webp)$|ring-size\/[^/]+\.(?:svg|png|jpg|jpeg|webp)$)/;

/** true if `pathname` bypasses the auth gate entirely (middleware.ts never
 * runs for it) — mirrors config.matcher's negative-lookahead exactly. */
export function isExemptPath(pathname: string): boolean {
  const rest = pathname.startsWith("/") ? pathname.slice(1) : pathname;
  return EXEMPT_PATTERN.test(rest);
}

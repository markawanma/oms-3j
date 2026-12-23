# Design: GEM BALANCE (แบบเต็ม) เข้าระบบจริง — 23 ธ.ค. 69

สเปค UI/สูตร: `docs/3j-jewelry/analytics/gem-balance-prototype/` · สถานะ: รอ approve · ยังไม่มีโค้ด/migration

## 1. Overview

```
tools.3jthailand.com/gem-balance  (server page force-dynamic: ออก form token)
  -> client: engine + lunar-javascript (dynamic import) คำนวณใน browser
       |-- ผล/การ์ด/ปฏิทิน (ไม่ต้องรอ network)
       |-- ปุ่มแหวน -> /ring-builder?c=<อักษร>&d=own&r=solitaire
       '-- fire-and-forget POST /api/gem-balance/submit (รหัสหยาบ 4 ค่า)
             -> server คำนวณ top เอง (rank.ts) -> RPC gem_balance_submit
/marketing/gem-quiz -> ส่วน "แบบเต็ม" -> RPC gem_balance_stats
```

- Route `/gem-balance` (exempt แบบ exact) · `/gem-quiz` เดิมคือ "แบบเร็ว" ไม่แก้สูตร
- ผลอยู่ใน client state · ไม่มีวันเกิด/เวลา/จังหวัดใน URL · `localStorage` เฉพาะเมื่อติ๊ก "จำข้อมูล" (เหมือนต้นแบบ) · ไม่ใช้ `sessionStorage` เก็บข้อมูลเกิด (จะเกินที่ลูกค้ายินยอม) ผลคือคนไม่ติ๊กกด back จากหน้าแหวนอาจต้องกรอกใหม่: ปุ่มแหวนจึงเปิดแท็บเดียวกันตามปกติ และให้ ux-ui ตัดสินว่าจะเสนอ "จำข้อมูล" ซ้ำก่อนออกไหม
- ใช้ layout `(quiz)` (กว้าง 560px, mobile-first, ฟอนต์ self-host, light only)

## 2. ไฟล์

### สร้างใหม่
| path | หน้าที่ |
|---|---|
| `lib/gem-balance/rank.ts` | pure, ไม่ import lunar: `GEMS`, `GOAL`, `POLARITY`, `rankBalanceGems(dm, level, climate, goal)` = ส่วนจัดอันดับของ `analyse()` ตัดออกมาตรงตัว · ใช้ทั้ง client และ route |
| `lib/gem-balance/engine.ts` | port `engine.js` (pillars/strength/shares/read/daily) เรียก rank.ts · `CONFIG` freeze · + `lunar-javascript.d.ts` |
| `lib/gem-balance/copy.ts` | ข้อความจาก `app.js` (why, goalNote, profile, notes) |
| `lib/gem-balance/provinces.ts` | 77 จังหวัด (ดูความเสี่ยง license) |
| `lib/gem-balance/validate.ts` | whitelist body |
| `app/(quiz)/gem-balance/page.tsx` | metadata (noindex), `force-dynamic`, `issueFormToken()` |
| `app/(quiz)/gem-balance/GemBalanceClient.tsx`, `_screens/{Start,Form,Result,Calendar}.tsx`, `_components/GemArt.tsx`, `card-image.ts` | UI ครบ state: error ฟอร์ม, loading engine, โหลด chunk ไม่สำเร็จ (ปุ่มลองใหม่) |
| `app/api/gem-balance/submit/route.ts` | ด่านชุดเดียวกับ `gem-quiz/submit` |
| `supabase/migrations/0202_gem_balance.sql` + `scripts/verify/verify-0202.sql` | ตรวจเลขว่างอีกครั้งก่อนเขียน |
| `lib/actions/gem-balance-stats.ts`, `components/domain/marketing/GemBalanceStats.tsx` | หลังบ้าน |

### แก้
`lib/auth/exempt-path.ts` · `middleware.ts` (matcher) · `lib/site/hosts.ts` · `next.config.mjs` (allowlist, app->tools redirect, frame headers) · `lib/tools-hub/config.ts` (การ์ดที่ 4) · `app/(dashboard)/marketing/gem-quiz/page.tsx` · `package.json` (`lunar-javascript` pin `1.7.9`) · test drift/exempt/headers/no-server-action · READING-LISTS

### ใช้ซ้ำ
`lib/gem-quiz/form-token.ts` (secret เดิม ไม่เพิ่ม env) · `lib/ring-builder/save-image/deliver.ts` (share/download การ์ด) · `buildShowcaseUrl` · `lib/supabase/postgrest-error.ts` · pattern stats action/page เดิม · logo `public/3j-logo.png`

ตัดออกจาก bundle (ไม่ใช่ซ่อน): "สำหรับผู้ตรวจดวง" ทั้งก้อน (toggle เวลาสุริยะ/23:00, textarea, คัดลอก), หัว "ตัวทดลอง", `window.claude.*` · ต้นแบบใน docs ยังใช้ตรวจดวงต่อได้

## 3. ข้อมูลที่เก็บ + API

### Request (ไม่เกิน 1KB)
```ts
POST /api/gem-balance/submit
{ token, hp, engineVersion: "gb-0.5", goal, dm: "wood|fire|earth|metal|water",
  level: "strong|balanced|weak", climate: "fire|water|null", src: "card|share|live|direct", repeat: boolean }
// 204 สำเร็จ/เงียบ · 400 · 403 · 409 version · 413 · 429 · 503
```
ไม่มี field พลอยจาก client: server คำนวณ `natal_top = rank(goal="balance")` และ `goal_top = rank(goal)`

### Schema (0202)
```
analytics.gem_balance_result
  id, shop_id FK, created_at timestamptz,
  engine_version text, goal text (7), dm_element text (5), strength_level text (3),
  natal_top text[] (1..6, subset ของ 6 รหัส, ไม่มี null), goal_top text[] (เหมือนกัน),
  src text (4), is_repeat boolean
```
- RLS เปิด + select policy ตาม `shop_member` · `revoke all ... from public, anon, authenticated, service_role` แล้ว `grant select to service_role` (บทเรียน 0155/0156)
- `gem_balance_submit(p_shop_id, p_engine_version, p_goal, p_dm, p_level, p_natal_top text[], p_goal_top text[], p_src, p_is_repeat)` security definer, pin search_path, ตรวจ whitelist/ซ้ำในอาเรย์, cap 100 แถว/10 นาที (P0001), grant execute เฉพาะ service_role
- `gem_balance_stats(p_shop_id, p_from, p_to, p_include_repeat) returns jsonb`: `crm_require_owner_admin`, วันไทย, ช่วง <= 366 วัน
- ไม่มีวันเกิด เวลา จังหวัด ชื่อ IP UA cookie id · `climate` ถูกส่งไป server และไม่เก็บเป็นคอลัมน์ แต่ `natal_top` + ธาตุ + ระดับ ย้อนบอกฤดูได้ในหลายกรณี

### ข้อความแจ้งลูกค้า (ร่าง [ต้องยืนยัน])
> วันเกิด เวลาเกิด และจังหวัดที่เกิด ใช้คำนวณในเครื่องของคุณ ไม่ส่งมาที่ 3J Jewelry เราบันทึกเฉพาะผลแบบไม่ระบุตัวตน ได้แก่ พลอยอันดับต้น เรื่องที่อยากเสริม ธาตุประจำตัว ระดับแข็ง/อ่อน ช่องทางที่เข้ามา เวอร์ชันการคำนวณ เป็นการทำซ้ำหรือไม่ และเวลาที่ทำ เพื่อปรับปรุงสินค้าและการตลาด ระบบใช้ฤดูเกิดอย่างหยาบ (หนาว/ร้อน/อื่นๆ) ประกอบการคำนวณผลที่บันทึก โดยไม่เก็บแยกไว้ แต่อาจอนุมานได้บางส่วนจากผล

ต้องแก้คำแจ้งและ deploy การส่งข้อมูลพร้อมกัน ห้ามส่งก่อนแก้คำ

### เมื่อไหร่ส่ง (กันนับซ้ำ)
- ส่ง 1 ครั้งเมื่อกด "ดูผลของฉัน" เท่านั้น · สลับเรื่อง/แตะพลอย/ดูผลเดิม/ปฏิทิน/back ไม่ส่ง
- ลำดับตัดสิน `repeat`: มาจากปุ่ม "ทำของอีกคน" = `false` เสมอ · นอกนั้นถ้ามี `localStorage gb:sent` (รวมกรณีแก้ข้อมูลเกิด) = `true` · ไม่มี = `false`

## 4. เคสห้ามผ่าน

| # | เคส | ตกที่ด่าน |
|---|---|---|
| X1 | ข้าม origin | route: same-origin 403 |
| X2 | body > 1KB / ไม่ใช่ JSON object | route 413/400 |
| X3 | honeypot มีค่า | route 204 ไม่เขียน |
| X4 | token ปลอม/หมดอายุ · เร็วกว่า 4 วิ · ไม่มี secret | route 400 · 204 · 503 |
| X5 | goal/dm/level/climate/src นอก whitelist (รวม `__proto__`, array, null ผิดที่) | validate.ts 400 (+ RPC 22023 ยกเว้น climate ที่ไม่เก็บ) |
| X6 | client ส่งพลอย/top มาเอง หรือ field เกิน (วันเกิด ฯลฯ) | route สร้าง parameter ทีละ field ไม่ spread · ค่าเกินถูกทิ้ง ไม่ถึง DB/log |
| X7 | engine version เก่า | 409 |
| X8 | อาเรย์ว่าง / >6 / ซ้ำ / null / รหัสแปลก (เรียก RPC ตรง) | RPC + CHECK |
| X9 | ยิงถี่ | RPC cap 429 |
| X10 | anon/authenticated อ่านตารางหรือเรียก RPC | grant + RLS · รัน `check-analytics-grants.sql` |
| X11 | staff ดูสถิติ | action role check + `crm_require_owner_admin` |
| X12 | path อื่นใต้ `/gem-balance/x`, `/api/gem-balance/x` หลุด gate | matcher exact + coverage test |
| X13 | "use server" ใน graph ของ `(quiz)` | no-server-action test (เพิ่ม path ใหม่) |

ข้อจำกัดที่ยอมรับ: ผู้โจมตีที่ดึง token จริงส่ง input ที่ถูกรูปแบบซ้ำได้ใน 2 ชม. จน cap เต็ม (และคนจริงช่วงนั้นไม่ถูกนับ) · server พิสูจน์ไม่ได้ว่าผลมาจากวันเกิดจริง เพราะตั้งใจไม่รับวันเกิด

## 5. เคสต้องไม่พัง

- Golden test: engine.ts เทียบ `engine.js` เดิม หลายร้อย input: ทุก goal, ไม่ทราบเวลา, ราว 23:00, ราววันเปลี่ยนเดือนสุริยคติ, ปี 1925, จังหวัดสุดตะวันออก/ตก, `daily()` · และเคสที่เจ้าของทดสอบ 5-6 เคส (ขอค่าจากเจ้าของ ถ้าไม่ได้จดไว้)
- `repeat` ตามลำดับในข้อ 3 (รวมเคส มี `gb:sent` + "ทำของอีกคน" = false)
- `rankBalanceGems` ครบ 5x3x3x7 = 315 แบบ ตรงกับต้นแบบ
- ผลยังแสดงเมื่อ API ตอบ error/offline/secret ไม่ตั้ง
- `localStorage` ถูกปิด (LINE/private) ยังใช้ได้
- `/gem-quiz` ได้อันดับเดิม, สถิติเดิมไม่ขยับ, เหลือ 5 พลอย
- ลิงก์ `/ring-builder` เดิม (`t/i/q/g/c/d/r`) ได้ผลเดิม · golden showcase เดิมผ่าน · ข้อยกเว้นที่ตั้งใจข้อเดียว: `c` อักษรเดียว (เดิมได้ null) จะเติมทุกเม็ด ต้องแก้ test ที่ล็อกพฤติกรรมเดิม
- `app.` redirect และ allowlist บน `tools.` เดิมไม่เปลี่ยน

## 6. สถิติหลังบ้าน

ส่วนใหม่ใน `/marketing/gem-quiz` แยกจากเกมเร็ว (เรื่องที่ถามและสูตรต่างกัน ห้ามรวมตัวเลข) ค่าเริ่มต้นไม่นับ repeat

- **ตัวหลัก "ลูกค้าเหมาะกับพลอยอะไร" ใช้ `natal_top`** ไม่ขึ้นกับเรื่องที่เลือก จึงไม่เพี้ยนจากการสลับเรื่อง
- ต่อพลอย: "อันดับต้น (รวมเสมอ)" = จำนวนคน (รวมกันเกิน 100% ได้ บอกใต้ตาราง)
- ต่อธาตุ: "อันดับต้นธาตุเดียว" (โกเมน+อเมทิสต์รวมเป็นธาตุไฟ) · ห้ามทำคอลัมน์ "ชนิดเดียว" รายพลอยจาก `natal_top` เพราะ `balance` ไม่มี polarity สองชนิดนี้จึงได้ 0 ตลอด · แยกโกเมน/อเมทิสต์ให้ดูจาก `goal_top`
- ดวงที่ไม่มีฤดูช่วยจะเสมอข้ามหลายธาตุเป็นปกติ
- คนที่เสมอครบ 6 ชนิด แยกเป็นกลุ่ม "เท่ากันทุกชนิด" ไม่นับเข้าพลอยใด
- ห้ามเก็บ/นับแค่ `top[0]`: โกเมนกับอเมทิสต์เป็นธาตุไฟ เสมอกันเสมอเมื่อ goal = balance
- เพิ่มเติม: จำนวนต่อเรื่อง, เรื่อง x `goal_top`, ธาตุ x ระดับ, src, รายวัน · เตือนเมื่อ n < 30
- อ่านผลอย่างระวัง: การกระจายส่วนหนึ่งมาจากกติกาเอง และ "เหมาะ" ไม่เท่ากับ "อยากซื้อ" · ฟอร์มติ๊ก "สมดุลโดยรวม" ไว้ก่อน สถิติเรื่องจะเอียง

## 7. โทแพซขาวใน ring-builder

หน้าแหวนสาธารณะคือ showcase: พลอยเป็น config ในโค้ด, ราคาผูกกับ **แบบ** ไม่ใช่พลอย, สั่งผ่านข้อความ LINE ไม่มี order/constraint ใน DB จึง **ไม่ต้องมี migration** (`rb_stone` ของ 0196 เป็นอีกระบบ ค้นแล้วไม่พบหน้าใน `app/` `components/` ที่เรียก quote API จึงไม่แตะ)

ห้ามเพิ่มใน `GEM_QUIZ_STONES` (จะกระทบอันดับเกมเร็ว, GemPicker, oracle test, RPC) ให้เพิ่ม `RING_EXTRA_STONES` แยก แล้ว:

| จุด | แก้ |
|---|---|
| `showcase/quiz-link.ts` | `SlotCode` รับ `white_topaz`, อักษร `w`, `slotLetter`, `parseOwnParam`, `parseOwnSlotsParam` · `t`/`g` คงเดิม · `c` อักษรเดียว = เติมทุกเม็ดของแบบที่มีผล รวมแบบไขว้ (บน=ล่าง ผ่าน `params.own`) กันกรณีปิด solitaire แล้วพลอยหาย |
| `showcase/sets.ts` | `describeOwn`/`describeOwnSlots` ตอนนี้ถือว่าอะไรไม่ผ่าน `isStoneCode` = CZ: ต้องแยกโทแพซ ไม่งั้นลูกค้าเห็นเป็น CZ · ไม่มีคู่พลอยใน `GEM_QUIZ_PAIRS` |
| `showcase/own-slots.ts`, `line-message.ts` | ชื่อในสรุป/ข้อความ LINE (lookup เดิมได้ undefined) |
| `viewer/gem-colors.ts` | สีโทแพซขาว (บนจอแทบแยกจาก CZ ไม่ออก ต้องมีชื่อกำกับ) |
| `OwnGemPicker.tsx` (7 ตัวเลือก), `RingShowcaseClient.tsx` (`topCode/bottomCode`), `RingStage`/`RingViewer` types | UI |

ต้องให้เจ้าของยืนยัน (ห้ามแต่ง):
- [ต้องยืนยัน] ราคาเท่าพลอยอื่นในแต่ละแบบหรือไม่ · มีทุกแบบ/ทุกขนาดเม็ดหรือไม่ · ระยะ pre-order
- [ต้องยืนยัน] คำอธิบาย/keywords ของโทแพซขาว · สีบน 3D · รูปถ่ายจริง
- [ต้องยืนยัน] เรียก "พลอยแท้ธรรมชาติ" ได้หรือไม่ และการปรับปรุงคุณภาพที่ต้องแจ้ง (รวมบลูโทแพซ)

## 8. Trade-offs

| เลือก | ไม่เลือก | เหตุผล |
|---|---|---|
| `/gem-balance` | `/gem-quiz/full` | sub-route ถูก gate เป็นกติกา |
| server คำนวณ top | รับ top จาก client | ปลอมผลที่ขัดกันเองไม่ได้ · ต้องรับ `climate` เพิ่มจากข้อเสนอ Tech Lead (ไม่เก็บ) |
| ตารางใหม่ | ใช้ `gem_quiz_response` | recommended จำกัด 1-2, คนละพลอย/เรื่อง สถิติจะปน |
| 1 แถว/การกดดูผล | ส่งทุกครั้งที่สลับเรื่อง | ไม่นับซ้ำ · แลกกับไม่รู้ว่าลูกค้าสลับไปดูเรื่องอะไร |
| คำนวณใน browser | คำนวณที่ server | วันเกิดไม่ออกจากเครื่อง · แลกกับ chunk lunar (~500KB unpacked) โหลดแบบ lazy |
| port เป็น TS | โหลด `engine.js` ตรง | ใช้ร่วม server/type ได้ · golden test คุมสูตร |
| ไม่เพิ่ม: event นับคลิกปุ่มแหวน, chart library, dark mode, ตัวกรอง src | | ยังไม่มีคนขอ (dark mode ต่างจากต้นแบบ) |

## 9. Phase

0. เจ้าของตอบข้อ 11 + ตัดสิน license จังหวัด
1. โทแพซขาวใน ring-builder (ต้องมาก่อน ไม่งั้นปุ่มแหวนจากผลโทแพซพัง)
2. rank/engine + golden test
3. หน้า `/gem-balance` (แบบเต็ม, ผล, การ์ด, ปุ่มแหวน) ux-ui ดูก่อน frontend · ยังไม่ส่งข้อมูล ยังไม่ลง hub
4. ปฏิทิน (อยู่ในต้นแบบ แยกได้ถ้าอยากขึ้นเร็ว)
5. 0202 + API + คำแจ้งลูกค้า · security + QA ก่อน apply/merge · apply ก่อน deploy route
6. สถิติหลังบ้าน -> การ์ด hub + ลิงก์จากเกมเร็ว

## 10. ความเสี่ยง

- **License จังหวัด (บล็อก production ไม่บล็อก dev):** `provinces.js` ระบุที่มา npm `country-state-city` ซึ่ง registry แจ้ง **GPL-3.0** ให้หาพิกัดจากแหล่ง license เปิดแล้วรัน golden ใหม่ (ลองจิจูดเปลี่ยนอาจเปลี่ยนผลใกล้รอยต่อยาม) หรือเจ้าของรับความเสี่ยงอย่างรู้ตัว
- `lunar-javascript@1.7.9`: MIT (ตรวจจาก `npm view`, ยังไม่ได้ install ใน worktree) · เก็บ license notice · ไม่เห็น type ในข้อมูล registry ต้องเขียน `.d.ts`
- หน้าเปิดใน `tools.` ทั้งที่ host นี้มีหลาย allowlist: ลืมจุดเดียว = เด้ง hub หรือ login
- cap 100/10 นาที อาจตัดคนจริงช่วงโปรโมตในไลฟ์ ตัวเลขช่วงนั้นจะต่ำกว่าจริง
- เอกสารนี้ยังไม่ได้เพิ่มใน READING-LISTS/INDEX และโฟลเดอร์ต้นแบบยัง untracked
- หน้า static จะฝัง token ตอน build แล้วบันทึกหายเงียบ: ต้อง `force-dynamic` · เปิดแท็บเกิน 2 ชม. ไม่ถูกนับ (ยอมรับ)
- การ์ด canvas: `next/font/local` ไม่ใช้ชื่อฟอนต์ตรงๆ ต้องอ่านจาก CSS variable · ทดสอบ LINE in-app browser บนเครื่องจริง
- layout 560px ต่างจากต้นแบบ 1040px และ media query อิง viewport: ต้องใช้แบบคอลัมน์เดียว ปฏิทิน 7 ช่องต้องเช็คที่ 375px
- ข้อความดวง/การเงิน: ต้องผ่านด่านแบรนด์และความเสี่ยงก่อนขึ้นสาธารณะ
- DB เดียว: verify ด้วย do-block + rollback ไม่ยิง API ทดสอบทิ้งแถวไว้

## 11. คำถามถึงเจ้าของ

1. ข้อ [ต้องยืนยัน] ของโทแพซขาว (ข้อ 7)
2. ถ้อยคำแจ้งการเก็บข้อมูล (ข้อ 3)
3. เก็บ "ช่องทางที่เข้ามา" (card/share/live/direct) ด้วยไหม (เพิ่มจากรายการของ Tech Lead · เสนอให้เก็บ)
4. การ์ดที่ 4 ใน hub: ชื่อ ลำดับ ข้อความ (มติเดิมมี 3 ใบ) และข้อความการ์ดเกมเดิมเปลี่ยนเป็น "แบบเร็ว" ไหม

## เพิ่ม 23 ธ.ค. 69: เรื่องความรัก + เพศ

- ฟอร์มถามเพศทุกคน (บังคับ) · เรื่อง "ความรัก" = ธาตุคู่ครอง: ชาย = ธาตุทรัพย์ · หญิง = ธาตุงาน (เจ้าของเลือก)
- เพศใช้คำนวณในเครื่องเท่านั้น (อยู่ใน localStorage เมื่อติ๊กจำข้อมูล) ไม่ส่งและไม่เก็บ · สถิติหลังบ้านของ love จึงนับตามพลอยที่เข้ากับดวง
- ต้นแบบไม่มีกติกานี้ golden test จึงไม่ครอบ love

- 23 ธ.ค. 69 คะแนนรายวันของดวงสมดุล (ไม่มีธาตุช่วย): ให้น้ำหนักธาตุตามความน้อยในดวง (น้อยสุด=1 มากสุด=0) แทนค่ากลางคงที่ · ป้ายวันไม่เปลี่ยน · ดวงอื่นไม่เปลี่ยน · เป็นกติกาที่เจ้าของเลือกเพิ่มเอง ไม่มีในต้นแบบ

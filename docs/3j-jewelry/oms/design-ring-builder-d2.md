# Technical design: D2 หลังบ้านหน้าแบบแหวน `/ring-builder` — ตั้งราคา · ไซซ์ · แบบที่ขึ้นหน้า · ลำดับ

> Yoda (architect) · 1 ธ.ค. 69 · เอกสารนี้เป็น design อย่างเดียว ยังไม่มีโค้ด/migration
> คำสั่งเจ้าของ 1 ธ.ค. 69 (ต่อจาก 12 พ.ย. "หลังบ้านต้องตั้งค่าได้ + เลือกแบบที่ขึ้นหน้านี้"): เจ้าของตั้ง **ราคา · ไซซ์ · เลือกแบบที่ขึ้นหน้า (และลำดับ)** เองได้ ไม่ต้องรอแก้โค้ด/deploy
> **ทับ** `docs/3j-jewelry/oms/design-ring-showcase-demo.md` §2 ส่วน "สิ่งที่ D2 ต้องเปลี่ยนใน schema" (แผนเดิม = แก้ `rb_design` + `rb_design_slot`) — เหตุผลอยู่ §1
> อ่านคู่: `docs/3j-jewelry/oms/design-ring-showcase-multi.md` §15 (ราคาต่อแบบ · Z3-ใหม่/Z11–Z17) · `docs/3j-jewelry/oms/design-ring-builder.md` §3 (ตาราง rb_*) · `supabase/migrations/0196_ring_builder.sql` · skill `3j-migration-traps` · `oem-quote-invariants` ข้อ 1–2
> ข้อเท็จจริงจาก DB สด (dry-run 1 ธ.ค. 69): `public.shop` = 1 แถว · `rb_design` = 3 แถว (ของ builder แถว ไม่เกี่ยวกับหน้านี้) · migration ล่าสุดบน prod = 0196 · `authenticated` ไม่มี usage บนสคีมา `analytics`

## 0. ขอบเขต

| ทำใน D2 | ไม่ทำ (เหตุผล) |
|---|---|
| ต่อแบบ: เปิด/ปิด · ลำดับ · ค่าเริ่มต้น (แบบที่เปิดเมื่อลิงก์ไม่มี `r`) · ชื่อเต็ม/ชื่อสั้น · ราคาเหมา (THB) · ไซซ์ min–max · lead วัน | สร้างรูปทรงใหม่จากหลังบ้าน — geometry = โค้ด (builder) เท่านั้น · แบบใหม่ = PR โค้ด + migration เพิ่มแถว (§2.5) |
| ประวัติราคา + audit log ทุกการแก้ | อัปรูปจริงต่อแบบ (ยัง static import ใน `_assets`) → P4 ถ้าคุ้ม (§7) |
| หน้าลูกค้าอ่านค่าจาก DB + cache + โหมดปลอดภัยเมื่อ DB ล่ม | ตัวอย่างแบบที่ปิดก่อนเปิดขาย (preview token) → P4 · รหัส HMAC ยืนยันราคาใน LINE → ไม่อยู่ใน D2 |
| ข้อความหน้าจอ (copy) ยังอยู่ `config.ts` | แก้ copy จากหลังบ้าน — ไม่ได้สั่ง (YAGNI) |

## 1. ตัดสินใจหลัก: ตารางแยก `rb_showcase_*` ไม่ใช้ `rb_design` เดิม

**เลือก: ตารางแยก 3 ตัว** (§2) ใช้ helper ของ 0196 ซ้ำ (`rb_text_ok` · `rb_size_range` · `rb_require_office` · `rb_append_only` · `rb_deny_truncate`) โดยไม่แก้ 0196

เหตุผลที่ไม่ขยาย `rb_design` (ผ่อน `rb_design_count_ck` 3–7 → 1–7 + flag ราคาเหมา):
1. **`rb_design` คือคนละสินค้า** — แหวนแถวที่ลูกค้าออกแบบเอง: ราคา = ตัวเรือน + ราคาพลอยต่อเม็ดตามทรง×ขนาด (`rb_stone_offer`/`rb_offer_price` ≥ 1 บาท) · `design_no` ถูกเข้ารหัสลงบิตของรหัส HMAC · `rb_quote`/`rb_code_check`/`rb_admin_catalog` (coverage "no_offer") ถือ invariant เหล่านี้ทั้งหมด → ผ่อน constraint = แก้ทุก RPC ของ 0196 + เปิดช่องให้แบบราคาเหมาไหลเข้า `rb_quote` ที่คิดค่าพลอยต่อเม็ด
2. showcase **ไม่มี** ทรง/ขนาดเม็ด (มม.) ใน DB — ค่าพวกนั้นอยู่ `viewer/*-presets.ts` และห้ามถึงลูกค้า (Z7) แต่ `rb_design` บังคับ `shape_id`/`stone_major_mm100` not null → ต้องกรอกค่าปลอม = ข้อมูลโกหก
3. ล็อกหลัง publish ของ `rb_design` (แก้จำนวนเม็ด/ทรงไม่ได้ → ทำสำเนา) ไม่มีความหมายกับ showcase ที่ key ผูกกับ builder ในโค้ด

ข้อแลก: มี "ตารางแบบแหวน" สองชุดในสคีมาเดียว (สับสนชื่อ) → ตั้งชื่อนำหน้า `rb_showcase_` ทุกตัว + คอมเมนต์หัวตาราง · ถ้าวันหน้า builder แถวเปิดขายจริงและอยากรวมเป็นหน้าเดียว ค่อยออกแบบ view รวม (ไม่ใช่ตอนนี้)

## 2. Data model — migration เลขถัดไปที่ว่างตอน apply (คาด `0197_ring_showcase_admin.sql`) · ไฟล์ LF · ห้ามแก้ 0196

สคีมา `analytics` · RLS เปิดไม่มี policy · ตาราง grant select ให้ service_role อย่างเดียว · ฟังก์ชัน revoke จาก public/anon/authenticated ครบสามชื่อ แล้ว grant execute ให้ service_role (traps ข้อ 2/18)

### 2.1 `analytics.rb_showcase_design` — ค่าขายต่อแบบ (1 แถว/แบบ/ร้าน)
| คอลัมน์ | ชนิด | กฎ |
|---|---|---|
| `shop_id` | uuid FK `public.shop` | PK (`shop_id`,`design_key`) |
| `design_key` | text | regex `^[a-z][a-z0-9]{0,15}$` · = `ShowcaseDesignId` ในโค้ด (`bypass2` … `solitaire`) · แก้ไม่ได้ (trigger) |
| `name` / `short_name` | text | `rb_text_ok(name,1,40)` · `rb_text_ok(short_name,1,20)` |
| `size_min` / `size_max` | smallint | อยู่ใน `rb_size_range()` (45–68) · `size_min <= size_max` |
| `lead_days` | smallint | 1–120 |
| `is_enabled` | boolean | |
| `is_default` | boolean | CHECK (not is_default or is_enabled) + unique index `(shop_id) where is_default` |
| `sort` | integer | 0–10000 · เรียง `sort, design_key` |
| `updated_at` / `updated_by` | | ตั้งใน RPC เฉพาะแถวที่ค่าเปลี่ยนจริง (traps ข้อ 19) |

- ไม่มีคอลัมน์ราคา (ราคาอยู่ 2.2 แบบ insert-only)
- trigger: ห้าม DELETE/TRUNCATE (ปิดแทน) · ห้ามแก้ `shop_id`/`design_key`
- **constraint trigger deferrable initially deferred** (กำแพงสุดท้ายเผื่อมีคนเขียนตรงด้วย postgres): ต่อร้านต้องเปิดอยู่ ≥ 1 แถว และ default = 1 แถวพอดี · RPC ตรวจก่อนอยู่แล้ว ตัวนี้กันทางอ้อม

### 2.2 `analytics.rb_showcase_price` — ประวัติราคา (insert-only)
`shop_id` · `design_key` (FK → 2.1) · `effective_from timestamptz` · `price_thb integer` CHECK 100–100000 · `created_by` · `created_at` · PK (`shop_id`,`design_key`,`effective_from`) · trigger `rb_append_only` (UPDATE/DELETE ล้ม) + `rb_deny_truncate`

🔴 **`effective_from = clock_timestamp()` เต็มความละเอียด ห้ามบวก 1 วินาทีแบบ 0196** — หลังบันทึก action เรียก `revalidateTag` ทันที ถ้าราคาใหม่มีผลอีก 1 วินาที การอ่านที่เกิดในวินาทีนั้นจะได้ราคาเก่าแล้วค้างใน cache 60 วินาที · ห้าม `now()` (traps ข้อ 22: ทรานแซกชันค้าง = ราคาย้อนอดีต)

### 2.3 `analytics.rb_showcase_audit` — ใครแก้อะไรเมื่อไร (append-only)
`id bigint generated always as identity` · `shop_id` · `actor uuid` · `action` ∈ (`seed`,`save`) · `before jsonb` · `after jsonb` (เฉพาะแบบ/ช่องที่เปลี่ยน) · `created_at` · trigger `rb_append_only` + `rb_deny_truncate`
- **`id` ล่าสุดของร้าน = `config_version`** ใช้กันบันทึกทับกัน (§3.3) — ไม่ต้องมีตาราง state เพิ่ม

### 2.4 seed (ในไฟล์ migration เดียวกัน) — ค่าปัจจุบันเป๊ะ
- ต้องมี `public.shop` 1 แถวพอดี ไม่งั้น raise (ไม่ hardcode shop id)
- 8 แถวจาก `designs.ts`/`config.ts` ณ commit ที่ทำ: ราคา **solitaire 790 · อีก 7 แบบ 890** · ไซซ์ bypass2 55–58 · อีก 7 แบบ 50–60 · lead 21 ทุกแบบ · เปิดทุกแบบ · default = `bypass2` · sort = ลำดับการ์ดวันนี้ (solitaire 10 · bypass2 20 · trinity 30 · channel4 40 · scroll6 50 · channel6 60 · bar7 70 · small7 80) · ชื่อ = ชื่อชั่วคราวเดิม (TODO_OWNER_DESIGN_NAME → เจ้าของแก้เองในหลังบ้านได้แล้ว)
- ราคา seed ใช้ `clock_timestamp()` · audit 1 แถว `seed`
- idempotent: on conflict do nothing + ราคา insert เฉพาะแบบที่ยังไม่มีราคาเลย

### 2.5 เพิ่มแบบที่ 9 ในอนาคต
PR โค้ด (builder + `SHOWCASE_DESIGN_IDS`) + migration เล็ก insert แถวแบบปิด + ราคา → เจ้าของเปิดเองในหลังบ้าน · deploy อะไรก่อนก็ได้: แถวใน DB ที่โค้ดไม่รู้จัก = ไม่แสดง (§4.2) · แบบในโค้ดที่ไม่มีแถว = ไม่แสดง

## 3. RPC (เขียนผ่าน RPC เท่านั้น · ตรวจค่าใน DB)

### 3.1 `rb_showcase_public(p_shop_id uuid, p_at timestamptz default null) returns jsonb` — SECURITY INVOKER (แบบ `rb_public_catalog`)
คืน `{ as_of, config_version, default_key, designs: [{ key, name, short_name, price_thb, size_min, size_max, lead_days }] }` เรียง `sort, design_key`
- เฉพาะแบบที่เปิด **และ** มีราคา ณ `coalesce(p_at, clock_timestamp())` · แบบที่ปิด **ไม่มีชื่อ/ราคาอยู่ใน payload เลย** (กันหลุดทาง RSC payload)
- allowlist key — ไม่มี sort/updated_by/is_enabled/ประวัติราคา

### 3.2 `rb_showcase_admin(p_shop_id, p_actor) returns jsonb` — DEFINER · `rb_require_office` บรรทัดแรก
ทุกแถว (รวมที่ปิด) + ราคาปัจจุบัน + ประวัติราคาล่าสุด 10 รายการ/แบบ + audit 30 รายการล่าสุด + `config_version`

### 3.3 `rb_showcase_save(p_shop_id, p_actor, p_expected_version bigint, p_items jsonb, p_confirm_big_change boolean default false) returns jsonb` — DEFINER
บันทึก **ทั้งชุดในทรานแซกชันเดียว** (จอเป็นตาราง 8 แถว กดบันทึกครั้งเดียว) ลำดับด่าน:
1. `rb_require_office` (ก่อนตรวจ input — คนนอกไม่ได้ข้อความตรวจ)
2. ล็อกทุกแถวของร้าน (for update) → audit id ล่าสุด ≠ `p_expected_version` = hint `stale_version`
3. `p_items` ต้องเป็น array · key ครบทุกแถวที่มี ไม่ขาด/ไม่เกิน/ไม่ซ้ำ (whole-set) — key ไม่รู้จัก = 22023 `unknown_key`
4. ต่อช่อง: `jsonb_typeof` ตรงชนิด (number/string/boolean) **ก่อน cast** · ตัวเลขต้องเป็นจำนวนเต็ม (`v = trunc(v)`) และตกเมื่อ `not (v between ...)` (กัน NaN/Infinity/ทศนิยม/สตริง "890" — traps ข้อ 4) · ข้อความผ่าน `rb_text_ok`
5. ระดับชุด: เปิด ≥ 1 · default = 1 พอดีและเปิดอยู่
6. ราคาใหม่เกิน 2 เท่า หรือต่ำกว่าครึ่งของราคาปัจจุบัน และไม่ได้ส่ง `p_confirm_big_change` = 22023 `big_change_unconfirmed` (กันพิมพ์เกิน/ขาดศูนย์)
7. update เฉพาะแถวที่ค่าเปลี่ยน · insert ราคาเฉพาะแบบที่ราคาเปลี่ยน · audit 1 แถว (before/after เฉพาะส่วนที่เปลี่ยน) · ไม่มีอะไรเปลี่ยน = ไม่เขียน คืน changed=false
8. คืน payload เดียวกับ 3.2 (version ใหม่)

ไม่มี RPC แยก toggle/set price — ข้อแลก: payload ใหญ่ขึ้นนิด แต่ไม่มีสถานะกลางทาง (เช่น ปิดแบบ default ก่อนเลือก default ใหม่) และ invariant ระดับชุดตรวจที่เดียว

## 4. หน้าลูกค้าอ่านค่า — cache · fallback · ราคาแหล่งเดียว

### 4.1 ทางข้อมูล
1. `app/(quiz)/ring-builder/page.tsx` (server · host tools.) เรียก `getShowcaseCatalog()` ใน `lib/ring-builder/showcase/catalog-server.ts` (server-only)
2. ห่อด้วย `unstable_cache` key `rb-showcase` + shopId · revalidate 60 วินาที · tag `rb-showcase`
3. ข้างใน: service client เรียก `rb_showcase_public` + abort signal 2 วินาที
4. `mapShowcaseCatalog(raw)` ประกอบทีละ field แล้วตัดเหลือเฉพาะ key ที่อยู่ใน `SHOWCASE_DESIGN_IDS`
5. ได้ `ShowcaseCatalog { mode: live | safe, designs, defaultId, asOf }` → props → `RingShowcaseClient` (React context)

- **เวลาที่ราคาใหม่ถึงลูกค้า**: action หลังบันทึกสำเร็จเรียก `revalidateTag('rb-showcase')` → request ถัดไปได้ค่าใหม่ (data cache อยู่ระดับ deployment ใช้ร่วม app./tools.) · ถ้า tag ไม่ทำงาน เพดาน **≤ 60 วินาที** · ลูกค้าที่เปิดหน้าค้างไว้เห็นราคาเดิมจนรีโหลด (§11 Q5)
- tools. ไม่ Set-Cookie: `getServiceClient()` ไม่แตะ cookie · catalog-server ห้าม import cookies / `lib/actions/**` (เพิ่มใน `lib/ring-builder/boundary.test.ts`)
- 🔴 **ห้ามใช้ `"use cache"`** — ต้อง Next 16 และ 16.0–16.4.0 มี RCE (memory `next-security-upgrade`) · ใช้ `unstable_cache` ของ 15.5
- 🔴 fetch ที่ล้มต้อง **throw** ไม่ใช่ return ค่า safe — ไม่งั้นโหมดปลอดภัยถูก cache ค้าง 60 วินาทีหลัง DB ฟื้น

### 4.2 mapper (fail closed ทีละแถว)
ต่อแถว: key อยู่ใน whitelist โค้ด · ชื่อ string 1–40 / 1–20 · ราคา integer 100–100000 · ไซซ์ integer ใน 45–68 และ min ≤ max · lead 1–120 · ผิดข้อใด = ทิ้งแถว · เหลือ 0 แบบ = ถือว่าล้ม → safe · `default_key` ไม่อยู่ในรายการที่เหลือ = ใช้แถวแรกตาม sort

### 4.3 โหมดปลอดภัย (DB ช้าเกิน 2 วิ / ล่ม / payload ผิดรูป)
- แสดงแบบจากโค้ด (ชื่อ/ไซซ์/ลำดับเดิมใน `designs.ts` · default = `DEFAULT_DESIGN_ID`) ใช้ 3D/พลอย/ไซซ์ได้ครบ
- **ไม่มีตัวเลขราคาและจำนวนวันที่ไหนเลย** — หัวหน้า/การ์ด/สรุป: "แอดมินแจ้งราคาทาง LINE" (copy → Padmé) · LINE: "ราคา: รอแอดมินยืนยัน" · รูปที่บันทึก: ไม่มีบรรทัดราคาและ "ราคา ณ วันที่"
- ไม่ใช้ราคาในโค้ดเป็น fallback เพราะหลังเจ้าของแก้ราคา ค่าในโค้ดคือ "ราคาผิด" ทันที → ลบ `SHOWCASE_PRICE_THB_BY_DESIGN` และ `SHOWCASE_LEAD_DAYS` ออกจากโค้ด (ค่าย้ายไป seed)
- ข้อแลก: ช่วง DB ล่ม แบบที่เจ้าของปิดไว้อาจโผล่ (ไม่มีราคา แอดมินปฏิเสธได้ใน LINE) — §11 Q1

### 4.4 ราคาแหล่งเดียวในหน้า (oem-quote-invariants ข้อ 2)
- `catalog.priceThb(id): number | null` เป็นทางเดียว — หัวหน้า · การ์ดแบบ · สรุป · aria · ข้อความ LINE · รูปที่บันทึก อ่านจาก catalog object ตัวเดียวที่ server ส่งมา · client ไม่คำนวณ/ไม่รับราคาจาก URL (`?price=` ไม่มีผลเหมือนเดิม)
- `formatPriceThb(catalog, id)` คืน null ในโหมด safe → คอมโพเนนต์ต้อง branch (type บังคับ)
- `buildShowcaseLineMessage` · `detail-rows.ts` · `save-image/compose.ts` รับ catalog เป็นพารามิเตอร์ (pure เหมือนเดิม)

### 4.5 URL `r`
- `readShowcaseParams(searchParams, catalog)`: `r` ที่ไม่อยู่ในแบบที่เปิด (ปิด/ไม่รู้จัก/ผิดรูป) = ถือว่าไม่มี `r` → default ของ catalog + ข้อความแจ้งบรรทัดเดียว "แบบในลิงก์ปิดรับชั่วคราว" (copy → Padmé) · `c` parse กับแบบที่ได้จริง (ไม่ตรงจำนวนเม็ด = ยังไม่เลือก — พฤติกรรมเดิม)
- 🔴 **`buildShowcaseUrl` ต้องใส่ `r` เสมอ** (เดิมละ `r` เมื่อเป็นไขว้) — ไม่งั้นพอเจ้าของเปลี่ยน default ลิงก์ที่ลูกค้าแชร์หลัง D2 จะเปิดเป็นแบบอื่น · ลิงก์เก่าที่ไม่มี `r` (รวม CTA จาก quiz) จะเปิด default ใหม่ — ตั้งใจ (§11 Q4)
- hub (`lib/tools-hub/config.ts`) ไม่อ่าน DB → เอาจำนวนวัน (`leadTimeLabel()`) และจำนวนแบบออกจากข้อความ · `pageDescription` ไม่มีจำนวนแบบ (ค่าในโค้ดจะไม่ตรงหลังเจ้าของปิดแบบ)

## 5. หลังบ้าน (ux-ui ออกแบบต่อ — ขอบเขต ไม่ใช่ wireframe)

ที่อยู่: แท็บใหม่ "หน้าแบบของ 3J" ใน `/catalog/ring-builder` (page gate owner/admin เดิม) · server action ใหม่ใน `lib/actions/ring-builder.ts` ผ่าน `adminRpc` เดิม (ใส่ `p_shop_id`/`p_actor` ที่ server) → สำเร็จแล้ว `revalidateTag('rb-showcase')` + `revalidatePath('/catalog/ring-builder')`

ต้องมี:
- ตาราง 8 แถว: เปิด/ปิด · ค่าเริ่มต้น (radio · แถวที่ปิดเลือกไม่ได้) · เลื่อนขึ้น/ลง (ปุ่ม ไม่ต้องลาก) · ชื่อเต็ม/ชื่อสั้น · ราคา (บาท จำนวนเต็ม) · ไซซ์ต่ำสุด/สูงสุด (เลือกใน 45–68) · lead วัน
- ปุ่มบันทึกเดียว → กล่องยืนยันสรุปสิ่งที่เปลี่ยน (เช่น "ราคา ไขว้ 2 เม็ด 890 → 950 บาท") · เปลี่ยนเกิน 2 เท่า/ลดเกินครึ่ง ต้องติ๊กยืนยันเพิ่ม
- แถบเตือนก่อนบันทึก: ปิดทุกแบบ / ไม่มี default / ราคาว่าง — **pre-check เท่านั้น ด่านจริงอยู่ DB**
- ประวัติ: ใครแก้อะไรเมื่อไร (audit) + ประวัติราคาต่อแบบ (ใช้ตอบลูกค้าที่ส่ง LINE มาด้วยราคาเก่า)
- ลิงก์ "ดูหน้าจริง" ต่อแบบที่เปิด (`https://tools.3jthailand.com/ring-builder?r=<key>`)
- แถวที่อยู่ใน DB แต่ไม่มี builder ในโค้ดเวอร์ชันนี้: แสดงเทา "ยังไม่มีในเวอร์ชันนี้" เปิดไม่ได้ (action ปฏิเสธ)
- error จาก hint (`stale_version` → "มีคนแก้ไปก่อน กดโหลดใหม่") ผ่าน `adminErrorMessage` เดิม

## 6. ไฟล์

| สร้าง | หน้าที่ |
|---|---|
| `supabase/migrations/0197_ring_showcase_admin.sql` (เลขจริงตอน apply) | §2 + §3 + seed + post-check (ไม่มี overload · ไม่มีสิทธิ์ anon/authenticated/PUBLIC · seed ครบ 8 แถว) |
| `scripts/verify/verify-0197.sql` | do-block + raise บังคับ rollback + ตารางแมป brief→เทสต์ |
| `lib/ring-builder/showcase/catalog.ts` | type `ShowcaseCatalog` + `mapShowcaseCatalog` + `safeCatalog()` (pure) |
| `lib/ring-builder/showcase/catalog-server.ts` | server-only: unstable_cache + timeout + log เฉพาะ code |
| `components/domain/ring-builder/admin/ShowcaseTab.tsx` (+ dialog) | จอหลังบ้าน (หลัง ux-ui) |

| แก้ | สิ่งที่เปลี่ยน |
|---|---|
| `lib/ring-builder/showcase/config.ts` | ลบราคา/lead คงที่ · `formatPriceThb(catalog,id)` · copy โหมด safe + แจ้งแบบปิด |
| `lib/ring-builder/showcase/designs.ts` | เหลือ spec ฝั่งโค้ด (layout/positions/extraCz + ชื่อ/ไซซ์สำหรับโหมด safe) · ฟังก์ชันที่อ่าน `DESIGNS`/ไซซ์รับ catalog |
| `quiz-link.ts` · `line-message.ts` · `detail-rows.ts` · `lib/ring-builder/save-image/compose.ts` · `lib/ring-builder/viewer/gem-colors.ts` | รับ catalog · `r` เขียนเสมอ |
| `page.tsx` · `RingShowcaseClient.tsx` · `_components/DesignPicker.tsx` `SizePicker.tsx` `OrderSummary.tsx` | อ่านจาก context |
| `lib/tools-hub/config.ts` | ไม่มีจำนวนวัน/จำนวนแบบ |
| `lib/actions/ring-builder.ts` · `lib/ring-builder/admin-server.ts` · `admin-types.ts` · `admin-ui.ts` · `RingBuilderAdminClient.tsx` | action + mapper + แท็บ |
| tests ~16 ไฟล์ที่ import ค่าคงที่ | ใช้ fixture `SEED_CATALOG` (ค่าเท่า seed) — ตัวเลข 790/890 ล็อกที่ verify-0197 + fixture ที่เดียว |

## 7. Phase + QA

| Phase | งาน | ใคร | QA | ทำไมลำดับนี้ |
|---|---|---|---|---|
| P0 | ตอบคำถาม §11 · ux-ui สเปกแท็บหลังบ้าน + copy โหมด safe (memory `ui-through-ux-first`) | เจ้าของ · Padmé | — | ขนานกับ P1 ได้ |
| P1 | migration + verify · dry-run → security ตรวจ SQL → apply `--commit --record` | Han | security ก่อน apply | ยังไม่มีใครอ่าน ลง prod ก่อนได้ปลอดภัย |
| P2 | ทางอ่านหน้าลูกค้า + โหมด safe + `r` เขียนเสมอ + hub | Luke (+Han ฝั่ง server) | **L + security ก่อน merge** | พิสูจน์ว่าย้ายแหล่งราคาแล้ว 790/890 เท่าเดิมทุกจุด ก่อนมีใครแก้ได้ |
| P3 | แท็บหลังบ้าน + action + revalidateTag | Luke + Han | **💰 (L + security ก่อน merge)** | เปิดช่องเขียนเป็นอย่างสุดท้าย |
| P4 (ถ้าคุ้ม) | อัปรูปจริงต่อแบบลง bucket `ring-builder` · ตัวอย่างแบบที่ปิด | — | 💰 | ต้องตัดสินเรื่อง exempt path ของรูป (test เดิมบังคับ `/ring-builder/x.png` ถูก gate) |

P2/P3 แก้ไฟล์ทับกันมาก → ทำต่อกัน ไม่ขนาน (ถ้าขนานต้อง worktree)

## 8. เคสห้ามผ่าน → ตกที่ด่านไหน

| # | ห้ามผ่าน | ด่าน |
|---|---|---|
| H1 | ราคา 0 · ติดลบ · สตริง "NaN" · สตริง "890" · 890.5 · 1e9 · null · ไม่มี key | action pre-check → RPC ข้อ 4 (`jsonb_typeof` + จำนวนเต็ม + not between 100..100000) 22023 → CHECK คอลัมน์ |
| H2 | ไซซ์ min > max · นอก 45–68 · ไม่ใช่จำนวนเต็ม | RPC ข้อ 4 → CHECK |
| H3 | ปิดทุกแบบ | RPC ข้อ 5 → constraint trigger deferred |
| H4 | default เป็นแบบที่ปิด · default 0 หรือ 2 แบบ | CHECK + unique index + RPC ข้อ 5 + constraint trigger |
| H5 | คนที่ไม่ใช่ทีม: ไม่ login / staff | page gate + action `isOwnerOrAdmin` + session |
| H6 | ปลอม `p_actor` เป็น uuid ที่ไม่ใช่ owner/admin | `rb_require_office` 42501 |
| H7 | anon/authenticated ยิง REST/RPC ตรง | ไม่มี usage บนสคีมา + execute เฉพาะ service_role (verify จำลองกำแพงนอกหลุด แบบ `scripts/verify/verify-0147.sql` Part 4c) |
| H8 | service_role เขียนตารางตรง (ข้าม RPC) | grant select อย่างเดียว · ราคา/audit append-only |
| H9 | host tools. เขียนได้ | middleware บล็อก header `next-action` บน tools. (มีแล้ว) + ไม่มี route เขียนใหม่ + ไม่เพิ่ม path ใน `TOOLS_PASSTHROUGH_ALTERNATIVES` (test drift เดิม) |
| H10 | ลิงก์ `r=<แบบที่ปิด>` เห็นชื่อ/ราคาแบบนั้น | `rb_showcase_public` ไม่ส่งแบบที่ปิด → parser ตกไป default · test grep RSC payload/DOM ว่าไม่มีชื่อ+ราคาแบบที่ปิด |
| H11 | key ไม่รู้จัก/ขาด/ซ้ำใน `p_items` | RPC ข้อ 3 |
| H12 | สองคนบันทึกทับกัน | RPC ข้อ 2 `stale_version` |
| H13 | ราคาเปลี่ยนเกิน 2 เท่า/ลดเกินครึ่งโดยไม่ยืนยัน | RPC ข้อ 6 |
| H14 | ชื่อมีอักขระล่องหน/bidi/ยาวเกิน/HTML | `rb_text_ok` · React escape |
| H15 | แก้/ลบประวัติราคาหรือ audit · TRUNCATE | `rb_append_only` / `rb_deny_truncate` |
| H16 | โหมด safe มีตัวเลข "…บาท" หรือ "ทำภายใน n วัน" ที่ใดก็ตาม | unit: regex `/\d[\d,]*\s*บาท/` บน DOM + LINE + texts ของรูป = 0 |
| H17 | ราคาบนจอ ≠ LINE ≠ รูป | test วนทุกแบบ × ทุกโหมด: ทั้งสามได้ค่าเดียว = `catalog.priceThb(id)` |
| H18 | DB ล้มแล้วโหมด safe ถูก cache ค้าง | fetch throw ไม่ return · test: ล้ม 1 ครั้งแล้วสำเร็จ → ครั้งถัดไปได้ live |
| H19 | แถวใน DB ที่ไม่มี builder ในโค้ดถูกแสดง/ถูกเปิด | mapper ตัดด้วย whitelist · action ปฏิเสธ |
| H20 | save ทำ `updated_at` ของแถวที่ไม่เปลี่ยนขยับ | RPC update เฉพาะแถวที่ต่าง · verify เทียบ md5 ก่อน/หลัง |

## 9. เคสต้องไม่พัง

| # | เคส | ตรวจ |
|---|---|---|
| N1 | ลิงก์เดิมทุกแบบ: `?r=` ทั้ง 8 key · ไม่มี `r` (= ไขว้ ตราบที่ default ยังเป็น `bypass2`) · `?g=` ของ D1 · `t/i/q/c/d` | test parser + RTL เดิมทั้งหมดผ่านด้วย `SEED_CATALOG` |
| N2 | **ราคา 790 (solitaire) / 890 (อีก 7) คงเดิมหลัง migrate** · ไซซ์/ลำดับ/default/ชื่อเท่าเดิม | verify-0197 (seed = ค่าล็อก) + บน preview เปิดทั้ง 8 แบบเทียบหัวหน้า/สรุป/LINE กับก่อน D2 |
| N3 | DB ล่ม/ช้า/ไม่มี env | mock RPC throw + timeout เกิน 2 วิ → หน้า render ครบ โหมด safe · ไม่มี 500 |
| N4 | tools. ไม่มี Set-Cookie · first-load bundle ไม่โต | test middleware เดิม + `boundary.test.ts` + import graph Z9/Z16 เดิม |
| N5 | quiz CTA → หน้าแหวน · submit quiz ยิงครั้งเดียว | test เดิม |
| N6 | บันทึกรูป (iOS share sync) · ปุ่มแก้ P1d | test save-image เดิม |
| N7 | builder แถว `/catalog/ring-builder` 3 แท็บเดิม + rb_* ของ 0196 ไม่ถูกแตะ | verify-0197 md5 ฟังก์ชัน rb_* ก่อน/หลัง + test admin เดิม |
| N8 | ยิงฟังก์ชันใหม่ใส่ข้อมูลจริง (traps ข้อ 17): save ชุดที่ไม่เปลี่ยนอะไร = ไม่เขียนแถวใด · เปลี่ยนราคาแบบเดียว = ราคาใหม่ 1 แถว + audit 1 แถว แถวอื่นไม่ขยับ | verify-0197 |

## 10. ความเสี่ยงตอน implement
- **`unstable_cache` ตอน revalidate เบื้องหลังล้ม** จะเสิร์ฟค่าเก่าต่อหรือไม่ — ยังไม่ได้พิสูจน์บน Vercel · ถ้าไม่ ก็ตกโหมด safe ซึ่งถูกต้อง แค่ราคาหายชั่วคราว → QA P2 ทดสอบบน preview
- `revalidateTag` จาก app. มีผลกับ tools. เพราะ deployment เดียวกัน — ยืนยันบน production หลัง P3 (preview ไม่มี host tools.)
- refactor กว้าง (~10 ไฟล์โค้ด + ~16 ไฟล์ test) — เสี่ยงหลุดจุดที่ยังอ่านค่าคงที่ → ลบ export เดิมให้ typecheck จับ (แนวเดียวกับ Z11)
- CRLF ใน migration (traps ข้อ 20) · เลข migration อาจชนกับงาน `ring_snapshot` (`docs/3j-jewelry/oms/design-ring-line-snapshot.md`) → ใช้เลขว่างตอน apply
- ลิงก์เก่าไม่มี `r` เปลี่ยนแบบตาม default ใหม่ (ตั้งใจ แต่เจ้าของต้องรู้)
- ราคาใน LINE ลูกค้ายังแก้เองได้ (หนี้ D2-5 เดิม) — แอดมินเทียบกับประวัติราคาในหลังบ้าน

## 11. คำถามเจ้าของ (ค่าตั้งต้นในวงเล็บ — ใช้ไปก่อนได้ ไม่บล็อก P1)
1. DB ล่ม: แสดงทุกแบบในโค้ดแบบไม่มีราคา ให้แอดมินแจ้งใน LINE (ค่าตั้งต้น) หรือขึ้นหน้า "ปิดปรับปรุงชั่วคราว"
2. ช่วงราคาที่ตั้งได้ 100–100,000 บาท และเปลี่ยนเกิน 2 เท่า/ลดเกินครึ่งต้องติ๊กยืนยัน — โอเคไหม
3. หน้ารวมเครื่องมือ (hub) เอา "ทำภายใน 21 วัน" ออก เพราะแต่ละแบบตั้ง lead ต่างกันได้ (ค่าตั้งต้น: เอาออก)
4. ลิงก์ที่ไม่ระบุแบบ (รวมปุ่มจาก quiz) เปิด "แบบเริ่มต้น" ที่ตั้งในหลังบ้าน — ถ้าเปลี่ยน default ลิงก์เก่าที่ลูกค้าแชร์ไว้จะเปิดแบบใหม่ (ค่าตั้งต้น: ยอมรับ)
5. ลูกค้าเปิดหน้าค้างไว้แล้วราคาเปลี่ยน ส่ง LINE มาด้วยราคาเก่า — แอดมินยึดราคาไหน (ค่าตั้งต้น: ราคาปัจจุบัน · ดูประวัติในหลังบ้านประกอบ)
6. lead วันต่อแบบ ต้องการจริงไหม หรือค่าเดียวทั้งหน้า (ค่าตั้งต้น: ต่อแบบ ตามคำสั่ง)
7. ต้องการดูตัวอย่างแบบที่ปิดก่อนเปิดขายไหม (ค่าตั้งต้น: ไม่ทำใน D2 → P4)

## มติเจ้าของ 1 ธ.ค. 69 (ทับคำถามด้านบน)
- DB ช้า/ล่ม → หน้าเปิดได้ **ไม่โชว์ราคา** (ตามค่าตั้งต้น)
- ลูกค้าส่ง LINE ด้วยราคาเก่า (แก้ราคาระหว่างที่ลูกค้าเปิดหน้าไว้) → **ยึดราคาในข้อความที่ลูกค้าส่ง** · ผลต่อระบบ: ไม่มี — แอดมินยืนยันตามข้อความ (บันทึกเป็นนโยบายให้แอดมินรู้)
- ระยะพรีออเดอร์ → **ตั้งแยกต่อแบบ**
- preview แบบที่ปิด (เฉพาะทีม) → **ยังไม่ทำ** ไว้ phase หลัง
- ข้ออื่นที่ไม่ได้ถาม (ช่วงราคา 100–100,000 · เอาจำนวนวันออกจาก hub · ลิงก์เก่าไม่มี r ตามแบบเริ่มต้นใหม่) = ใช้ค่าตั้งต้นของเอกสารนี้ · ลิงก์ใหม่ใส่ r เสมอ (ทำใน branch feature/solitaire-default แล้ว)

-- 0197_ring_showcase_admin.sql — D2 P1: หลังบ้านหน้าแบบแหวน /ring-builder (หน้า showcase 8 แบบ) — ตั้งราคา · ไซซ์ · lead · เปิด/ปิด · ลำดับ · แบบเริ่มต้น
-- สถานะ: ยังไม่ apply · dry-run เท่านั้น · apply ด้วย node scripts/run-sql.mjs --commit --record เท่านั้น (🔴 ห้าม supabase db push) · ชุดทดสอบ scripts/verify/verify-0197.sql · ไฟล์ต้องเป็น LF (ข้อ 20)
-- design: docs/3j-jewelry/oms/design-ring-builder-d2.md (§1 ตารางแยก · §2 data model · §3 RPC · §8 เคสห้ามผ่าน H1-H20 · §9 ต้องไม่พัง N1-N8 · "มติเจ้าของ 1 ธ.ค. 69" ท้ายไฟล์ทับทุกอย่าง)
--
-- ทำไม (ภาษาคน): ตอนนี้ราคา/ไซซ์/ลำดับ/แบบที่ขึ้นหน้า /ring-builder ฝังอยู่ในโค้ด (config.ts · designs.ts) — เจ้าของแก้เองไม่ได้ ต้องรอ deploy
--   ไฟล์นี้ย้ายค่าพวกนั้นลง DB โดย "ไม่แตะ" ตาราง rb_design ของแหวนแถวที่ลูกค้าออกแบบเอง (0196) เพราะเป็นคนละสินค้า: showcase = ราคาเหมาต่อแบบ ไม่มีทรง/ขนาดเม็ด
--   ราคาทุกครั้งที่เปลี่ยนเป็นแถวใหม่ (insert-only) + audit ทุกการบันทึก ⇒ ตอบลูกค้าที่ส่ง LINE มาด้วยราคาเก่าได้ว่าเคยเป็นเท่าไรเมื่อไร
--
-- สิ่งที่ไฟล์นี้ทำ
--  1. ตาราง analytics.rb_showcase_design (ค่าขายต่อแบบ) · rb_showcase_price (ประวัติราคา insert-only) · rb_showcase_audit (ใครแก้อะไร append-only · id ล่าสุด = config_version)
--  2. trigger: ห้ามลบ/ห้ามแก้ shop_id+design_key ของแบบ · ราคา/audit insert-only · ห้าม truncate ทั้งสามตาราง · constraint trigger deferred (กำแพงสุดท้าย: ต่อร้านต้องเปิด >= 1 แบบ และ default = 1 พอดี)
--  3. RPC: rb_showcase_public (INVOKER · ฝั่งลูกค้า ไม่มี PII/ไม่ส่งแบบที่ปิด) · rb_showcase_admin (DEFINER · อ่านหลังบ้าน) · rb_showcase_save (DEFINER · บันทึกทั้งชุดในทรานแซกชันเดียว)
--  4. seed ค่าปัจจุบันบน prod เป๊ะ (8 แบบ · ดูท้ายไฟล์) + post-check
--  5. สิทธิ์: service_role เท่านั้น (ข้อ 2/7/18) · ตาราง = select อย่างเดียว · ฟังก์ชัน revoke สี่ชื่อแล้ว grant execute เฉพาะ RPC
--  ไม่แก้ 0196 · ใช้ helper ของ 0196 ซ้ำ: rb_text_ok · rb_size_range · rb_require_office · rb_append_only · rb_deny_truncate
--
-- ตัดสินเอง (นอก design/brief — เหตุผล)
--  (1) default ของ seed = solitaire (มติเจ้าของ 1 ธ.ค. 69) ไม่ใช่ bypass2 ตาม §2.4 ของ design — มติทับ design · ลำดับ sort ตามจำนวนเม็ดน้อย→มาก (solitaire 10 ... small7 80)
--  (2) action ใน audit มี 'seed' กับ 'save' · actor เป็น null ได้เฉพาะ 'seed' (migration ไม่มีผู้ใช้) · 'save' ต้องมี actor
--  (3) hint ของ rb_showcase_save แยกละเอียดกว่า design (price_invalid · size_invalid · size_order_invalid · lead_invalid · sort_invalid · name_invalid · short_name_invalid · flag_invalid ·
--      item_invalid · items_invalid · unknown_key · duplicate_key · missing_key · none_enabled · default_invalid · default_disabled · version_required · stale_version · big_change_unconfirmed · not_found)
--      เพื่อให้ adminErrorMessage แปลเป็นไทยรายข้อได้ · ทุกอันเป็น 22023 · สิทธิ์เป็น 42501 (rb_actor_forbidden) เหมือน rb_*
--  (4) item ใน p_items ต้องมี 10 ฟิลด์ครบเป๊ะ (key · name · short_name · price_thb · size_min · size_max · lead_days · is_enabled · is_default · sort) ขาด/เกินฟิลด์ = item_invalid (allowlist ไม่ใช่ blacklist)
--  (5) "เกิน 2 เท่า/ต่ำกว่าครึ่ง" ตีความ: ราคาใหม่ > 2 x ราคาปัจจุบัน หรือ ราคาใหม่ x 2 < ราคาปัจจุบัน (เท่ากับ 2 เท่าพอดี/ครึ่งพอดี = ผ่านไม่ต้องยืนยัน) · เทียบเฉพาะแบบที่ราคาเปลี่ยน
--  (6) rb_showcase_public คืน default_key = แบบ default ถ้ายังอยู่ในรายการที่แสดง ไม่งั้นแบบแรกตาม sort (null ถ้าไม่มีแบบเลย) — mapper ฝั่ง TS ยังตรวจซ้ำตาม §4.2
--  (7) effective_from ของราคา = clock_timestamp() เต็มความละเอียด (design §2.2) · ลำดับที่ตั้งสิทธิ์/ล็อก: ล็อกทุกแถวของร้านก่อน แล้วค่อยอ่าน config_version (กันบันทึกทับกันตอนสองคนกดพร้อมกัน)
--  (8) ไม่มี trigger set updated_at — RPC ตั้งเองเฉพาะแถวที่ค่าเปลี่ยนจริง (ข้อ 19: trigger แบบไม่มีเงื่อนไขจะขยับทุกแถวที่ where จับได้)
--
-- post-check: ไม่มี overload · ไม่มีสิทธิ์ anon/authenticated/PUBLIC · service_role select ตารางได้อย่างเดียว · seed ครบ 8 แถวตรงค่าที่ล็อก

set local lock_timeout = '8s';

do $pre$
begin
  if to_regclass('public.shop') is null or to_regclass('public.shop_member') is null
     or to_regprocedure('analytics.rb_require_office(uuid, uuid)') is null
     or to_regprocedure('analytics.rb_text_ok(text, integer, integer)') is null
     or to_regprocedure('analytics.rb_size_range()') is null
     or to_regprocedure('analytics.rb_append_only()') is null
     or to_regprocedure('analytics.rb_deny_truncate()') is null then
    raise exception '0197: ไม่พบ public.shop / helper ของ 0196 (rb_require_office · rb_text_ok · rb_size_range · rb_append_only · rb_deny_truncate) — ตรวจลำดับ migration';
  end if;
end;
$pre$;

-- ============================================================================
-- 1. ตาราง (สคีมา analytics · RLS เปิดไม่มี policy)
--    ⚠️ ชื่อนำหน้า rb_showcase_ ทุกตัว — คนละชุดกับ rb_design (แหวนแถวที่ลูกค้าออกแบบเอง) ใน 0196
-- ============================================================================
create table if not exists analytics.rb_showcase_design (
  shop_id     uuid not null references public.shop (id) on delete restrict,
  design_key  text not null,
  name        text not null,
  short_name  text not null,
  size_min    smallint not null,
  size_max    smallint not null,
  lead_days   smallint not null,
  is_enabled  boolean not null default false,
  is_default  boolean not null default false,
  sort        integer not null default 0,
  created_at  timestamptz not null default clock_timestamp(),
  updated_at  timestamptz not null default clock_timestamp(),
  updated_by  uuid,
  primary key (shop_id, design_key),
  constraint rb_showcase_design_key_ck check (design_key ~ '^[a-z][a-z0-9]{0,15}$'),
  constraint rb_showcase_design_name_ck check (analytics.rb_text_ok(name, 1, 40)),
  constraint rb_showcase_design_short_ck check (analytics.rb_text_ok(short_name, 1, 20)),
  constraint rb_showcase_design_size_min_ck check (analytics.rb_size_range() @> size_min::integer),
  constraint rb_showcase_design_size_max_ck check (analytics.rb_size_range() @> size_max::integer),
  constraint rb_showcase_design_size_order_ck check (size_min <= size_max),
  constraint rb_showcase_design_lead_ck check (lead_days between 1 and 120),
  constraint rb_showcase_design_sort_ck check (sort between 0 and 10000),
  constraint rb_showcase_design_default_ck check (not is_default or is_enabled)
);
-- แบบ default ต่อร้านได้ไม่เกิน 1 (ขั้นต่ำ 1 ตรวจใน constraint trigger deferred ข้างล่าง)
create unique index if not exists uq_rb_showcase_design_default on analytics.rb_showcase_design (shop_id) where is_default;

create table if not exists analytics.rb_showcase_price (
  shop_id        uuid not null,
  design_key     text not null,
  effective_from timestamptz not null,
  price_thb      integer not null,
  created_by     uuid,
  created_at     timestamptz not null default clock_timestamp(),
  primary key (shop_id, design_key, effective_from),
  constraint rb_showcase_price_design_fk foreign key (shop_id, design_key)
    references analytics.rb_showcase_design (shop_id, design_key) on delete restrict,
  constraint rb_showcase_price_ck check (price_thb between 100 and 100000)
);

create table if not exists analytics.rb_showcase_audit (
  id         bigint generated always as identity primary key,
  shop_id    uuid not null references public.shop (id) on delete restrict,
  actor      uuid,
  action     text not null,
  before     jsonb,
  after      jsonb,
  created_at timestamptz not null default clock_timestamp(),
  constraint rb_showcase_audit_action_ck check (action in ('seed', 'save')),
  constraint rb_showcase_audit_actor_ck check (action = 'seed' or actor is not null),
  constraint rb_showcase_audit_before_ck check (before is null or jsonb_typeof(before) = 'object'),
  constraint rb_showcase_audit_after_ck check (after is null or jsonb_typeof(after) = 'object')
);
create index if not exists idx_rb_showcase_audit_shop on analytics.rb_showcase_audit (shop_id, id desc);

alter table analytics.rb_showcase_design enable row level security;
alter table analytics.rb_showcase_price enable row level security;
alter table analytics.rb_showcase_audit enable row level security;
-- ไม่มี policy โดยตั้งใจ: anon/authenticated ไม่มีสิทธิ์ทั้งสคีมา (ข้อ 18) · service_role bypass RLS แต่ถูกจำกัดด้วย grant (select อย่างเดียว) ท้ายไฟล์

-- ============================================================================
-- 2. ฟังก์ชันภายใน + trigger
-- ============================================================================
-- จำนวนเต็มจาก jsonb: ต้องเป็นชนิด number จริง (ไม่ใช่สตริง "890") · เป็นจำนวนเต็ม · อยู่ในช่วง · ไม่ผ่าน = null (ผู้เรียก raise hint ของช่องนั้น)
-- not(between) ฆ่า NaN/Infinity ให้ฟรี (ข้อ 4) · เช็คชนิดก่อน cast เสมอ — cast สตริงก่อนจะ error หรือปล่อย "NaN" ผ่านเป็น numeric NaN
create or replace function analytics.rb_showcase_int(p_j jsonb, p_min integer, p_max integer) returns integer
  language plpgsql immutable
  set search_path to 'pg_catalog', 'pg_temp'
as $f$
declare
  v numeric;
begin
  if p_j is null or jsonb_typeof(p_j) <> 'number' then
    return null;
  end if;
  v := (p_j #>> '{}')::numeric;
  if not (v >= p_min and v <= p_max) or v <> trunc(v) then
    return null;
  end if;
  return v::integer;
end;
$f$;

create or replace function analytics.rb_showcase_design_guard() returns trigger
  language plpgsql
  set search_path to 'pg_catalog', 'analytics', 'pg_temp'
as $f$
begin
  if tg_op = 'DELETE' then
    raise exception 'rb_showcase: ห้ามลบแบบ (ปิดใช้งานแทน — ประวัติราคาผูกกับแบบ)' using errcode = '55000', hint = 'no_delete';
  end if;
  if new.shop_id <> old.shop_id or new.design_key <> old.design_key or new.created_at <> old.created_at then
    raise exception 'rb_showcase: ร้าน/รหัสแบบ/วันที่สร้างแก้ไม่ได้' using errcode = '55000', hint = 'immutable';
  end if;
  return new;
end;
$f$;

-- กำแพงสุดท้ายของ invariant ระดับชุด (เผื่อมีคนเขียนตรงด้วย postgres ข้าม RPC): deferred ⇒ ตรวจตอน commit หลังแก้หลายแถวครบแล้ว
create or replace function analytics.rb_showcase_set_check() returns trigger
  language plpgsql
  set search_path to 'pg_catalog', 'analytics', 'pg_temp'
as $f$
declare
  v_enabled integer;
  v_default integer;
begin
  select count(*) filter (where d.is_enabled), count(*) filter (where d.is_default)
    into v_enabled, v_default
    from analytics.rb_showcase_design d where d.shop_id = new.shop_id;
  if v_enabled < 1 then
    raise exception 'rb_showcase: ต้องเปิดอย่างน้อย 1 แบบ' using errcode = '23514', hint = 'rb_showcase_set_invalid';
  end if;
  if v_default <> 1 then
    raise exception 'rb_showcase: ต้องมีแบบเริ่มต้น 1 แบบพอดี (พบ %)', v_default using errcode = '23514', hint = 'rb_showcase_set_invalid';
  end if;
  return null;
end;
$f$;

drop trigger if exists trg_rb_showcase_design_guard on analytics.rb_showcase_design;
create trigger trg_rb_showcase_design_guard before update or delete on analytics.rb_showcase_design
  for each row execute function analytics.rb_showcase_design_guard();
drop trigger if exists trg_rb_showcase_design_set_check on analytics.rb_showcase_design;
create constraint trigger trg_rb_showcase_design_set_check after insert or update on analytics.rb_showcase_design
  deferrable initially deferred
  for each row execute function analytics.rb_showcase_set_check();
drop trigger if exists trg_rb_showcase_price_append_only on analytics.rb_showcase_price;
create trigger trg_rb_showcase_price_append_only before update or delete on analytics.rb_showcase_price
  for each row execute function analytics.rb_append_only();
drop trigger if exists trg_rb_showcase_audit_append_only on analytics.rb_showcase_audit;
create trigger trg_rb_showcase_audit_append_only before update or delete on analytics.rb_showcase_audit
  for each row execute function analytics.rb_append_only();

do $trg$
declare
  t text;
begin
  foreach t in array array['rb_showcase_design', 'rb_showcase_price', 'rb_showcase_audit'] loop
    execute format('drop trigger if exists trg_%s_no_truncate on analytics.%I', t, t);
    execute format('create trigger trg_%s_no_truncate before truncate on analytics.%I for each statement execute function analytics.rb_deny_truncate()', t, t);
  end loop;
end;
$trg$;

-- ============================================================================
-- 3. payload หลังบ้าน (ภายใน — ไม่ให้สิทธิ์ใคร · เรียกจาก rb_showcase_admin / rb_showcase_save ซึ่งตรวจสิทธิ์แล้ว)
-- ============================================================================
create or replace function analytics.rb_showcase_admin_payload(p_shop_id uuid) returns jsonb
  language plpgsql
  set search_path to 'pg_catalog', 'analytics', 'pg_temp'
as $f$
declare
  v_ver     bigint;
  v_designs jsonb;
  v_audit   jsonb;
begin
  select coalesce(max(a.id), 0) into v_ver from analytics.rb_showcase_audit a where a.shop_id = p_shop_id;

  -- ราคาปัจจุบัน + ประวัติ 10 รายการล่าสุด/แบบ ใน query เดียว (lateral) — ไม่ยิงทีละแบบ
  select coalesce(jsonb_agg(jsonb_build_object(
           'key', d.design_key, 'name', d.name, 'short_name', d.short_name,
           'size_min', d.size_min, 'size_max', d.size_max, 'lead_days', d.lead_days,
           'is_enabled', d.is_enabled, 'is_default', d.is_default, 'sort', d.sort,
           'updated_at', to_char(d.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
           'updated_by', d.updated_by,
           'price_thb', cur.price_thb,
           'price_since', to_char(cur.effective_from at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
           'price_history', hist.h) order by d.sort, d.design_key), '[]'::jsonb)
    into v_designs
    from analytics.rb_showcase_design d
    left join lateral (
      select p.price_thb, p.effective_from from analytics.rb_showcase_price p
       where p.shop_id = d.shop_id and p.design_key = d.design_key
       order by p.effective_from desc limit 1) cur on true
    left join lateral (
      select coalesce(jsonb_agg(jsonb_build_object(
               'price_thb', x.price_thb,
               'effective_from', to_char(x.effective_from at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
               'created_by', x.created_by) order by x.effective_from desc), '[]'::jsonb) as h
        from (select p.price_thb, p.effective_from, p.created_by from analytics.rb_showcase_price p
               where p.shop_id = d.shop_id and p.design_key = d.design_key
               order by p.effective_from desc limit 10) x) hist on true
   where d.shop_id = p_shop_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id, 'actor', a.actor, 'action', a.action, 'before', a.before, 'after', a.after,
           'created_at', to_char(a.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) order by a.id desc), '[]'::jsonb)
    into v_audit
    from (select * from analytics.rb_showcase_audit z where z.shop_id = p_shop_id order by z.id desc limit 30) a;

  return jsonb_build_object(
    'config_version', v_ver,
    'as_of', to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'designs', v_designs,
    'audit', v_audit);
end;
$f$;

-- ============================================================================
-- 4. RPC ฝั่งลูกค้า — SECURITY INVOKER (รันในฐานะ service_role: select ตารางได้อย่างเดียว · เขียนไม่ได้แม้โค้ดผิด)
--    allowlist key — ไม่มี sort/updated_by/is_enabled/ประวัติราคา/ชื่อหรือราคาของแบบที่ปิด (กันหลุดทาง RSC payload)
-- ============================================================================
drop function if exists analytics.rb_showcase_public(uuid, timestamptz);
create function analytics.rb_showcase_public(p_shop_id uuid, p_at timestamptz default null)
  returns jsonb
  language plpgsql
  set search_path to 'pg_catalog', 'analytics', 'pg_temp'
as $f$
declare
  v_at      timestamptz;
  v_ver     bigint;
  v_designs jsonb;
  v_default text;
begin
  if p_shop_id is null then
    raise exception 'rb_showcase: p_shop_id ต้องไม่ว่าง' using errcode = '22023', hint = 'invalid';
  end if;
  v_at := coalesce(p_at, clock_timestamp());
  select coalesce(max(a.id), 0) into v_ver from analytics.rb_showcase_audit a where a.shop_id = p_shop_id;

  -- แบบจะโผล่เมื่อ: เปิดอยู่ ∧ มีราคา ณ v_at (ไม่มีราคา = ไม่แสดง ไม่เดาราคา)
  with d as (
    select z.design_key, z.name, z.short_name, z.size_min, z.size_max, z.lead_days, z.is_default, z.sort, bp.price_thb
      from analytics.rb_showcase_design z
      cross join lateral (
        select p.price_thb from analytics.rb_showcase_price p
         where p.shop_id = z.shop_id and p.design_key = z.design_key and p.effective_from <= v_at
         order by p.effective_from desc limit 1) bp
     where z.shop_id = p_shop_id and z.is_enabled
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'key', d.design_key, 'name', d.name, 'short_name', d.short_name, 'price_thb', d.price_thb,
           'size_min', d.size_min, 'size_max', d.size_max, 'lead_days', d.lead_days) order by d.sort, d.design_key), '[]'::jsonb),
         coalesce((select x.design_key from d x where x.is_default limit 1),
                  (select x.design_key from d x order by x.sort, x.design_key limit 1))
    into v_designs, v_default
    from d;

  return jsonb_build_object(
    'as_of', to_char(v_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'config_version', v_ver,
    'default_key', v_default,
    'designs', v_designs);
end;
$f$;

-- ============================================================================
-- 5. RPC หลังบ้าน — SECURITY DEFINER · pin search_path · rb_require_office บรรทัดแรก (ก่อนตรวจ input — คนนอกไม่ควรได้ข้อความตรวจ)
--    p_shop_id/p_actor ใส่ฝั่ง server เท่านั้น (ไม่รับจาก client)
-- ============================================================================
drop function if exists analytics.rb_showcase_admin(uuid, uuid);
create function analytics.rb_showcase_admin(p_shop_id uuid, p_actor uuid)
  returns jsonb
  language plpgsql
  security definer
  set search_path to 'pg_catalog', 'analytics', 'pg_temp'
as $f$
begin
  perform analytics.rb_require_office(p_shop_id, p_actor);
  return analytics.rb_showcase_admin_payload(p_shop_id);
end;
$f$;

-- บันทึกทั้งชุด (8 แถวในจอเดียว) ในทรานแซกชันเดียว — ไม่มีสถานะกลางทาง (เช่น ปิดแบบ default ก่อนเลือก default ใหม่) · invariant ระดับชุดตรวจที่เดียว
-- ลำดับด่าน: สิทธิ์ → ล็อกแถว → version → รูปร่าง/ค่าต่อช่อง → ระดับชุด → เปลี่ยนราคาแรง → เขียนเฉพาะที่เปลี่ยน
drop function if exists analytics.rb_showcase_save(uuid, uuid, bigint, jsonb, boolean);
create function analytics.rb_showcase_save(p_shop_id uuid, p_actor uuid, p_expected_version bigint, p_items jsonb, p_confirm_big_change boolean default false)
  returns jsonb
  language plpgsql
  security definer
  set search_path to 'pg_catalog', 'analytics', 'pg_temp'
as $f$
declare
  v_rng        int4range := analytics.rb_size_range();
  v_lo         integer := lower(v_rng);
  v_hi         integer := upper(v_rng) - 1;
  v_allowed    constant text[] := array['key', 'name', 'short_name', 'price_thb', 'size_min', 'size_max', 'lead_days', 'is_enabled', 'is_default', 'sort'];
  v_rows       integer;
  v_ver        bigint;
  r            record;
  v_key        text;
  v_name       text;
  v_short      text;
  v_price      integer;
  v_smin       integer;
  v_smax       integer;
  v_lead       integer;
  v_sort       integer;
  v_en         jsonb;
  v_df         jsonb;
  v_seen       text[] := '{}';
  v_norm       jsonb := '[]'::jsonb;
  v_n_enabled  integer := 0;
  v_n_default  integer := 0;
  v_default_on boolean := false;
  v_big        boolean;
  v_changed    boolean := false;
  v_fields     boolean;
  v_b          jsonb;
  v_a          jsonb;
  v_before     jsonb := '{}'::jsonb;
  v_after      jsonb := '{}'::jsonb;
begin
  perform analytics.rb_require_office(p_shop_id, p_actor);

  -- REPEATABLE READ/SERIALIZABLE: snapshot เก่าอาจทำให้เทียบ version/ราคาปัจจุบันผิดแล้วบันทึกทับของใหม่ — ต้อง read committed เท่านั้น
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'บันทึกได้เฉพาะ transaction isolation แบบ read committed' using errcode = '22023', hint = 'isolation';
  end if;

  -- ล็อกทุกแถวของร้านก่อน (เรียงตาม key กัน deadlock) แล้วค่อยอ่าน version — สองคนกดพร้อมกัน คนที่สองรอแล้วเห็น version ใหม่ → stale_version
  perform 1 from analytics.rb_showcase_design d where d.shop_id = p_shop_id order by d.design_key for update;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'ไม่พบการตั้งค่าหน้าแบบแหวนของร้านนี้' using errcode = '22023', hint = 'not_found';
  end if;
  if p_expected_version is null then
    raise exception 'ต้องระบุเวอร์ชันที่แก้ไขจาก (p_expected_version)' using errcode = '22023', hint = 'version_required';
  end if;
  select coalesce(max(a.id), 0) into v_ver from analytics.rb_showcase_audit a where a.shop_id = p_shop_id;
  if p_expected_version <> v_ver then
    raise exception 'มีคนแก้ไปก่อนหน้านี้ กรุณาโหลดหน้าใหม่แล้วแก้อีกครั้ง' using errcode = '22023', hint = 'stale_version';
  end if;

  -- รูปร่างของชุด
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 64 then
    raise exception 'รายการแบบต้องเป็น array (ไม่เกิน 64 รายการ)' using errcode = '22023', hint = 'items_invalid';
  end if;

  for r in select e.value as item from jsonb_array_elements(p_items) as e loop
    if jsonb_typeof(r.item) <> 'object'
       or not jsonb_exists_all(r.item, v_allowed)
       or exists (select 1 from jsonb_object_keys(r.item) k where k <> all (v_allowed)) then
      raise exception 'แต่ละรายการต้องมีฟิลด์ครบและไม่มีฟิลด์เกิน' using errcode = '22023', hint = 'item_invalid';
    end if;

    if jsonb_typeof(r.item -> 'key') <> 'string' or (r.item ->> 'key') !~ '^[a-z][a-z0-9]{0,15}$' then
      raise exception 'รหัสแบบไม่ถูกต้อง' using errcode = '22023', hint = 'item_invalid';
    end if;
    v_key := r.item ->> 'key';
    if not exists (select 1 from analytics.rb_showcase_design d where d.shop_id = p_shop_id and d.design_key = v_key) then
      raise exception 'ไม่รู้จักแบบ "%" (เพิ่มแบบใหม่ต้องทำที่โค้ด + migration)', v_key using errcode = '22023', hint = 'unknown_key';
    end if;
    if v_key = any (v_seen) then
      raise exception 'แบบ "%" ซ้ำในรายการ', v_key using errcode = '22023', hint = 'duplicate_key';
    end if;
    v_seen := v_seen || v_key;

    if jsonb_typeof(r.item -> 'name') <> 'string' then
      raise exception 'ชื่อแบบต้องเป็นข้อความ' using errcode = '22023', hint = 'name_invalid';
    end if;
    v_name := btrim(r.item ->> 'name');
    if not analytics.rb_text_ok(v_name, 1, 40) then
      raise exception 'ชื่อแบบต้องยาว 1-40 ตัวอักษรและไม่มีอักขระซ่อน' using errcode = '22023', hint = 'name_invalid';
    end if;
    if jsonb_typeof(r.item -> 'short_name') <> 'string' then
      raise exception 'ชื่อสั้นต้องเป็นข้อความ' using errcode = '22023', hint = 'short_name_invalid';
    end if;
    v_short := btrim(r.item ->> 'short_name');
    if not analytics.rb_text_ok(v_short, 1, 20) then
      raise exception 'ชื่อสั้นต้องยาว 1-20 ตัวอักษรและไม่มีอักขระซ่อน' using errcode = '22023', hint = 'short_name_invalid';
    end if;

    v_price := analytics.rb_showcase_int(r.item -> 'price_thb', 100, 100000);
    if v_price is null then
      raise exception 'ราคาต้องเป็นจำนวนเต็มบาท 100-100,000' using errcode = '22023', hint = 'price_invalid';
    end if;
    v_smin := analytics.rb_showcase_int(r.item -> 'size_min', v_lo, v_hi);
    v_smax := analytics.rb_showcase_int(r.item -> 'size_max', v_lo, v_hi);
    if v_smin is null or v_smax is null then
      raise exception 'ไซซ์ต้องเป็นจำนวนเต็มในช่วง %-%', v_lo, v_hi using errcode = '22023', hint = 'size_invalid';
    end if;
    if v_smin > v_smax then
      raise exception 'ไซซ์ต่ำสุดต้องไม่มากกว่าไซซ์สูงสุด' using errcode = '22023', hint = 'size_order_invalid';
    end if;
    v_lead := analytics.rb_showcase_int(r.item -> 'lead_days', 1, 120);
    if v_lead is null then
      raise exception 'ระยะพรีออเดอร์ต้องเป็นจำนวนเต็ม 1-120 วัน' using errcode = '22023', hint = 'lead_invalid';
    end if;
    v_sort := analytics.rb_showcase_int(r.item -> 'sort', 0, 10000);
    if v_sort is null then
      raise exception 'ลำดับต้องเป็นจำนวนเต็ม 0-10000' using errcode = '22023', hint = 'sort_invalid';
    end if;

    v_en := r.item -> 'is_enabled';
    v_df := r.item -> 'is_default';
    if jsonb_typeof(v_en) <> 'boolean' or jsonb_typeof(v_df) <> 'boolean' then
      raise exception 'เปิด/ปิด และแบบเริ่มต้นต้องเป็น true/false' using errcode = '22023', hint = 'flag_invalid';
    end if;
    if (v_en #>> '{}')::boolean then v_n_enabled := v_n_enabled + 1; end if;
    if (v_df #>> '{}')::boolean then
      v_n_default := v_n_default + 1;
      v_default_on := (v_en #>> '{}')::boolean;
    end if;

    v_norm := v_norm || jsonb_build_object(
      'key', v_key, 'name', v_name, 'short_name', v_short, 'price_thb', v_price, 'size_min', v_smin, 'size_max', v_smax,
      'lead_days', v_lead, 'is_enabled', v_en, 'is_default', v_df, 'sort', v_sort);
  end loop;

  if jsonb_array_length(v_norm) <> v_rows then
    raise exception 'รายการแบบไม่ครบ — ต้องส่งทุกแบบที่มี (% แบบ)', v_rows using errcode = '22023', hint = 'missing_key';
  end if;

  -- ระดับชุด
  if v_n_enabled < 1 then
    raise exception 'ต้องเปิดอย่างน้อย 1 แบบ' using errcode = '22023', hint = 'none_enabled';
  end if;
  if v_n_default <> 1 then
    raise exception 'ต้องเลือกแบบเริ่มต้น 1 แบบพอดี' using errcode = '22023', hint = 'default_invalid';
  end if;
  if not v_default_on then
    raise exception 'แบบเริ่มต้นต้องเป็นแบบที่เปิดอยู่' using errcode = '22023', hint = 'default_disabled';
  end if;

  -- ราคาเปลี่ยนแรง (พิมพ์ขาด/เกินศูนย์): ราคาใหม่ > 2 เท่า หรือ < ครึ่งของราคาปัจจุบัน ต้องยืนยันเพิ่ม
  select coalesce(bool_or(cur.price_thb is not null and x.price_thb <> cur.price_thb
                          and (x.price_thb > 2 * cur.price_thb or x.price_thb * 2 < cur.price_thb)), false)
    into v_big
    from jsonb_to_recordset(v_norm) as x(key text, price_thb integer)
    left join lateral (
      select p.price_thb from analytics.rb_showcase_price p
       where p.shop_id = p_shop_id and p.design_key = x.key
       order by p.effective_from desc limit 1) cur on true;
  if v_big and p_confirm_big_change is not true then
    raise exception 'ราคาเปลี่ยนเกิน 2 เท่าหรือต่ำกว่าครึ่ง — ต้องติ๊กยืนยันก่อนบันทึก' using errcode = '22023', hint = 'big_change_unconfirmed';
  end if;

  -- เขียนเฉพาะแถวที่ค่าเปลี่ยนจริง · แถวที่เสียสถานะ default ก่อน (unique index ไม่ deferrable — ไม่งั้นมี default 2 แถวชั่วคราว)
  for r in
    select x.key, x.name, x.short_name, x.price_thb, x.size_min, x.size_max, x.lead_days, x.is_enabled, x.is_default, x.sort,
           o.name as o_name, o.short_name as o_short, o.size_min as o_smin, o.size_max as o_smax, o.lead_days as o_lead,
           o.is_enabled as o_en, o.is_default as o_df, o.sort as o_sort, cur.price_thb as o_price
      from jsonb_to_recordset(v_norm) as x(key text, name text, short_name text, price_thb integer, size_min integer, size_max integer,
                                           lead_days integer, is_enabled boolean, is_default boolean, sort integer)
      join analytics.rb_showcase_design o on o.shop_id = p_shop_id and o.design_key = x.key
      left join lateral (
        select p.price_thb from analytics.rb_showcase_price p
         where p.shop_id = p_shop_id and p.design_key = x.key
         order by p.effective_from desc limit 1) cur on true
     order by (o.is_default and not x.is_default) desc, x.key
  loop
    v_b := '{}'::jsonb;
    v_a := '{}'::jsonb;
    v_fields := false;
    if r.name is distinct from r.o_name then
      v_b := v_b || jsonb_build_object('name', r.o_name); v_a := v_a || jsonb_build_object('name', r.name); v_fields := true;
    end if;
    if r.short_name is distinct from r.o_short then
      v_b := v_b || jsonb_build_object('short_name', r.o_short); v_a := v_a || jsonb_build_object('short_name', r.short_name); v_fields := true;
    end if;
    if r.size_min is distinct from r.o_smin::integer then
      v_b := v_b || jsonb_build_object('size_min', r.o_smin); v_a := v_a || jsonb_build_object('size_min', r.size_min); v_fields := true;
    end if;
    if r.size_max is distinct from r.o_smax::integer then
      v_b := v_b || jsonb_build_object('size_max', r.o_smax); v_a := v_a || jsonb_build_object('size_max', r.size_max); v_fields := true;
    end if;
    if r.lead_days is distinct from r.o_lead::integer then
      v_b := v_b || jsonb_build_object('lead_days', r.o_lead); v_a := v_a || jsonb_build_object('lead_days', r.lead_days); v_fields := true;
    end if;
    if r.is_enabled is distinct from r.o_en then
      v_b := v_b || jsonb_build_object('is_enabled', r.o_en); v_a := v_a || jsonb_build_object('is_enabled', r.is_enabled); v_fields := true;
    end if;
    if r.is_default is distinct from r.o_df then
      v_b := v_b || jsonb_build_object('is_default', r.o_df); v_a := v_a || jsonb_build_object('is_default', r.is_default); v_fields := true;
    end if;
    if r.sort is distinct from r.o_sort then
      v_b := v_b || jsonb_build_object('sort', r.o_sort); v_a := v_a || jsonb_build_object('sort', r.sort); v_fields := true;
    end if;

    if v_fields then
      update analytics.rb_showcase_design d
         set name = r.name, short_name = r.short_name, size_min = r.size_min, size_max = r.size_max, lead_days = r.lead_days,
             is_enabled = r.is_enabled, is_default = r.is_default, sort = r.sort,
             updated_at = clock_timestamp(), updated_by = p_actor
       where d.shop_id = p_shop_id and d.design_key = r.key;
    end if;

    if r.price_thb is distinct from r.o_price then
      -- effective_from = clock_timestamp() เต็มความละเอียด (ห้าม now() — ข้อ 22 · ห้ามบวกเวลา — revalidateTag แล้วต้องเห็นราคาใหม่ทันที)
      insert into analytics.rb_showcase_price (shop_id, design_key, effective_from, price_thb, created_by)
      values (p_shop_id, r.key, clock_timestamp(), r.price_thb, p_actor);
      v_b := v_b || jsonb_build_object('price_thb', r.o_price);
      v_a := v_a || jsonb_build_object('price_thb', r.price_thb);
    end if;

    if v_b <> '{}'::jsonb then
      v_changed := true;
      v_before := v_before || jsonb_build_object(r.key, v_b);
      v_after := v_after || jsonb_build_object(r.key, v_a);
    end if;
  end loop;

  if v_changed then
    insert into analytics.rb_showcase_audit (shop_id, actor, action, before, after) values (p_shop_id, p_actor, 'save', v_before, v_after);
  end if;

  return analytics.rb_showcase_admin_payload(p_shop_id) || jsonb_build_object('ok', true, 'changed', v_changed);
end;
$f$;

-- ============================================================================
-- 6. seed — ค่าปัจจุบันบน prod เป๊ะ (lib/ring-builder/showcase/designs.ts + config.ts ณ วันที่ทำ migration นี้)
--    ราคา: solitaire 790 · อีก 7 แบบ 890 · ไซซ์: bypass2 55-58 · อื่น 50-60 · lead 21 ทุกแบบ · เปิดทุกแบบ · default = solitaire (มติเจ้าของ 1 ธ.ค. 69)
--    sort ตามจำนวนเม็ดน้อย→มาก (ลำดับการ์ดที่ลูกค้าเห็นวันนี้) · ชื่อ = ชื่อใน designs.ts (เจ้าของแก้เองได้ในหลังบ้านหลังจากนี้)
--    idempotent: แบบที่มีแล้วไม่แตะ · ราคาใส่เฉพาะแบบที่ยังไม่มีราคาเลย · audit 'seed' เฉพาะเมื่อมีอะไรถูกเพิ่มจริง
-- ============================================================================
do $seed$
declare
  v_shop        uuid;
  v_n           integer;
  v_has_default boolean;
  v_ins         integer;
  v_priced      integer;
  v_seed constant jsonb := $json$[
    {"key":"solitaire","name":"เม็ดเดี่ยว (1 เม็ด)","short_name":"เม็ดเดี่ยว (1 เม็ด)","price_thb":790,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":true,"sort":10},
    {"key":"bypass2","name":"แหวนไขว้พลอยไข่ 2 เม็ด","short_name":"ไขว้ 2 เม็ด","price_thb":890,"size_min":55,"size_max":58,"lead_days":21,"is_enabled":true,"is_default":false,"sort":20},
    {"key":"trinity","name":"แหวน TRINITY 3 เม็ด","short_name":"TRINITY 3 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":30},
    {"key":"channel4","name":"แหวนฝังล็อค 4 เม็ด","short_name":"ฝังล็อค 4 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":40},
    {"key":"scroll6","name":"แหวนก้นหอย 6 เม็ด","short_name":"ก้นหอย 6 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":50},
    {"key":"channel6","name":"แหวนฝังล็อค 6 เม็ด","short_name":"ฝังล็อค 6 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":60},
    {"key":"bar7","name":"แหวนเตย 7 เม็ด","short_name":"เตย 7 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":70},
    {"key":"small7","name":"แหวนแถวเล็ก 7 เม็ด","short_name":"แถวเล็ก 7 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":80}
  ]$json$::jsonb;
begin
  select count(*) into v_n from public.shop;
  if v_n <> 1 then
    raise exception '0197: ต้องมี public.shop 1 แถวพอดี (พบ %) — seed ไม่ hardcode shop id', v_n;
  end if;
  select s.id into v_shop from public.shop s;
  select exists (select 1 from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default) into v_has_default;

  with ins as (
    insert into analytics.rb_showcase_design (shop_id, design_key, name, short_name, size_min, size_max, lead_days, is_enabled, is_default, sort)
    select v_shop, s.key, s.name, s.short_name, s.size_min, s.size_max, s.lead_days, s.is_enabled, (s.is_default and not v_has_default), s.sort
      from jsonb_to_recordset(v_seed) as s(key text, name text, short_name text, price_thb integer, size_min integer, size_max integer,
                                           lead_days integer, is_enabled boolean, is_default boolean, sort integer)
    on conflict (shop_id, design_key) do nothing
    returning design_key)
  select count(*) into v_ins from ins;

  with ins as (
    insert into analytics.rb_showcase_price (shop_id, design_key, effective_from, price_thb)
    select v_shop, s.key, clock_timestamp(), s.price_thb
      from jsonb_to_recordset(v_seed) as s(key text, price_thb integer)
     where not exists (select 1 from analytics.rb_showcase_price p where p.shop_id = v_shop and p.design_key = s.key)
    returning design_key)
  select count(*) into v_priced from ins;

  if v_ins > 0 or v_priced > 0 then
    insert into analytics.rb_showcase_audit (shop_id, actor, action, before, after)
    select v_shop, null, 'seed', null, jsonb_object_agg(s.key, to_jsonb(s) - 'key')
      from jsonb_to_recordset(v_seed) as s(key text, name text, short_name text, price_thb integer, size_min integer, size_max integer,
                                           lead_days integer, is_enabled boolean, is_default boolean, sort integer);
  end if;
end;
$seed$;

-- ============================================================================
-- 7. สิทธิ์ — service_role เท่านั้น (ข้อ 2, 7, 18) · ปิดทุกอย่างก่อนแล้วเปิดเฉพาะที่ตั้งใจ
--    ตาราง: select อย่างเดียว — เขียนได้ทาง RPC definer เท่านั้น (H8) · ฟังก์ชัน: revoke สี่ชื่อ (public/anon/authenticated/service_role) แล้ว grant เฉพาะ RPC
-- ============================================================================
revoke all on analytics.rb_showcase_design, analytics.rb_showcase_price, analytics.rb_showcase_audit
  from public, anon, authenticated, service_role;
grant select on analytics.rb_showcase_design, analytics.rb_showcase_price, analytics.rb_showcase_audit
  to service_role;

do $g$
declare
  r record;
  v_rpc constant text[] := array['rb_showcase_public', 'rb_showcase_admin', 'rb_showcase_save'];
  v_internal constant text[] := array['rb_showcase_int', 'rb_showcase_design_guard', 'rb_showcase_set_check', 'rb_showcase_admin_payload'];
  v_dup text;
  v_n int;
begin
  for r in
    select p.oid::regprocedure as sig, p.proname
      from pg_proc p
     where p.pronamespace = 'analytics'::regnamespace and (p.proname = any (v_rpc) or p.proname = any (v_internal))
  loop
    -- default privilege ของสคีมาให้ service_role ทุกฟังก์ชันใหม่ → ถอนก่อนแล้วให้เฉพาะ RPC (ข้อ 18.1)
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.sig);
    if r.proname = any (v_rpc) then
      execute format('grant execute on function %s to service_role', r.sig);
    end if;
  end loop;
  select string_agg(proname, ', ') into v_dup from (
    select proname from pg_proc where pronamespace = 'analytics'::regnamespace and (proname = any (v_rpc) or proname = any (v_internal))
    group by proname having count(*) > 1) d;
  if v_dup is not null then
    raise exception '0197: พบ overload ของฟังก์ชัน: %', v_dup;
  end if;
  select count(distinct proname) into v_n from pg_proc where pronamespace = 'analytics'::regnamespace and (proname = any (v_rpc) or proname = any (v_internal));
  if v_n <> cardinality(v_rpc) + cardinality(v_internal) then
    raise exception '0197: ฟังก์ชันที่ประกาศ % ตัว แต่พบใน pg_proc % ชื่อ', cardinality(v_rpc) + cardinality(v_internal), v_n;
  end if;
end;
$g$;

comment on table analytics.rb_showcase_design is
  '0197: ค่าขายต่อแบบของหน้า showcase /ring-builder (ราคาเหมา) — คนละชุดกับ rb_design (แหวนแถวที่ลูกค้าออกแบบเอง · 0196) · design_key = ShowcaseDesignId ในโค้ด · เขียนผ่าน rb_showcase_save เท่านั้น';
comment on table analytics.rb_showcase_price is
  '0197: ประวัติราคา showcase (THB จำนวนเต็ม) — insert-only · effective_from = clock_timestamp() ตอนบันทึก';
comment on table analytics.rb_showcase_audit is
  '0197: ใครแก้อะไรเมื่อไร (append-only) · id ล่าสุดของร้าน = config_version ที่ใช้กันบันทึกทับกัน';

-- ============================================================================
-- 8. post-check — seed ตรงค่าที่ล็อก (ถ้าเจ้าของยังไม่เคยแก้) · สิทธิ์สะอาด
-- ============================================================================
do $post$
declare
  v_shop uuid;
  v_n int;
begin
  select s.id into v_shop from public.shop s;
  select count(*) into v_n from analytics.rb_showcase_design d where d.shop_id = v_shop;
  if v_n < 8 then
    raise exception '0197 post-check: seed ไม่ครบ (พบ % แถว คาด >= 8)', v_n;
  end if;
  select count(*) into v_n from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default;
  if v_n <> 1 then
    raise exception '0197 post-check: ต้องมีแบบเริ่มต้น 1 แบบพอดี (พบ %)', v_n;
  end if;
  select count(*) into v_n
    from analytics.rb_showcase_design d
   where d.shop_id = v_shop and not exists (select 1 from analytics.rb_showcase_price p where p.shop_id = d.shop_id and p.design_key = d.design_key);
  if v_n <> 0 then
    raise exception '0197 post-check: มีแบบที่ไม่มีราคา % แบบ', v_n;
  end if;
  select count(*) into v_n
    from pg_proc p
   cross join lateral aclexplode(p.proacl) a
   where p.pronamespace = 'analytics'::regnamespace and p.proname like 'rb\_showcase\_%'
     and a.privilege_type = 'EXECUTE'
     and (a.grantee = 0 or a.grantee = 'anon'::regrole or a.grantee = 'authenticated'::regrole);
  if v_n <> 0 then
    raise exception '0197 post-check: พบสิทธิ์ EXECUTE รั่วให้ PUBLIC/anon/authenticated % รายการ', v_n;
  end if;
end;
$post$;

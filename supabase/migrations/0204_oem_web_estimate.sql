-- 0204_oem_web_estimate.sql — หน้า public "ประเมินราคางานสั่งผลิต" (ลูกค้าไม่ล็อกอิน)
-- ทำไม: ให้ลูกค้าประเมินราคาคร่าวๆ + ฝากคำขอ โดยไม่เปิดต้นทุน/margin/เกณฑ์ภายในออกไป
-- หลัก: (1) ราคาหน้าเว็บ (เงิน 925 เท่านั้น) = (เนื้อเงินต่อชิ้นจาก oem_price_calc + น้ำหนัก x ค่ากำเหน็จของขั้นจำนวน) x ชิ้น + ส่วนเพิ่มค่าชุบ
--           รวมค่าแบบแล้ว ไม่รวมพลอย · ใช้เฉพาะหน้าลูกค้า ไม่กระทบเรตใบเสนอราคา · ผู้เรียกใส่ margin/as_of_date/override ไม่ได้
--       (2) ปัดขึ้นเป็นช่วงกว้าง + rate limit เพราะตัวเลขนี้ถูกยิงซ้ำเพื่อย้อนสูตรได้
--       (3) ราคาโลหะเก่า = ไม่โชว์ราคา (ห้ามใช้ fallback shop_setting)
-- ไม่แตะ: oem_price_calc · oem_quote_save · oem_setting_upsert · oem_cost_calc
-- สิทธิ์: สคีมา analytics — service_role เท่านั้น (skill 3j-migration-traps ข้อ 18) · ชุดทดสอบ scripts/verify/verify-0204.sql · ไฟล์เป็น LF

-- ALTER/FK แตะตารางที่ใช้งานจริง: ติดล็อกเกิน 3 วินาที = ยอมล้ม ดีกว่าบล็อก prod
set local lock_timeout = '3s';

-- ============================================================================
-- 1. ค่าตั้งของหน้าเว็บ (บน oem_setting เดิม) + setter แยก
-- ============================================================================
alter table analytics.oem_setting
  add column if not exists web_price_tiers jsonb,
  add column if not exists web_price_enabled boolean not null default false;

-- case กัน jsonb_array_length โยน error เมื่อค่าไม่ใช่ array
alter table analytics.oem_setting drop constraint if exists oem_setting_web_tiers_check;
alter table analytics.oem_setting add constraint oem_setting_web_tiers_check
  check (web_price_tiers is null
         or case when jsonb_typeof(web_price_tiers) = 'array' then jsonb_array_length(web_price_tiers) between 1 and 5 else false end);

-- p_tiers = [{"minQty": int, "makingThbPerGram": number}] 1-5 ขั้น · minQty (จำนวนชิ้นต่อแบบ) น้อยไปมาก ไม่ซ้ำ
create or replace function analytics.oem_setting_set_web(p_shop_id uuid, p_tiers jsonb, p_enabled boolean, p_actor_id uuid default null)
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  v_tier jsonb;
  v_min  numeric;
  v_rate numeric;
  v_prev numeric := 0;
begin
  if p_shop_id is null or p_enabled is null then
    raise exception 'oem_setting_set_web: p_shop_id และ p_enabled ต้องมีค่า' using errcode = '22023';
  end if;
  perform analytics.crm_require_owner_admin(p_shop_id);
  if p_tiers is null or jsonb_typeof(p_tiers) <> 'array' then
    raise exception 'oem_setting_set_web: ขั้นค่ากำเหน็จต้องเป็นรายการ 1-5 ขั้น' using errcode = '22023';
  end if;
  if jsonb_array_length(p_tiers) not between 1 and 5 then
    raise exception 'oem_setting_set_web: ขั้นค่ากำเหน็จต้องเป็นรายการ 1-5 ขั้น' using errcode = '22023';
  end if;
  for v_tier in select t.e from jsonb_array_elements(p_tiers) with ordinality as t(e, ord) order by t.ord loop
    if jsonb_typeof(v_tier) <> 'object' then
      raise exception 'oem_setting_set_web: รูปแบบขั้นไม่ถูกต้อง' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_object_keys(v_tier) k where k not in ('minQty', 'makingThbPerGram'))
       or jsonb_typeof(v_tier -> 'minQty') is distinct from 'number'
       or jsonb_typeof(v_tier -> 'makingThbPerGram') is distinct from 'number' then
      raise exception 'oem_setting_set_web: แต่ละขั้นต้องมี minQty และ makingThbPerGram เป็นตัวเลขเท่านั้น' using errcode = '22023';
    end if;
    v_min := (v_tier ->> 'minQty')::numeric;
    v_rate := (v_tier ->> 'makingThbPerGram')::numeric;
    if not (v_min between 1 and 10000) or v_min <> trunc(v_min) then
      raise exception 'oem_setting_set_web: จำนวนชิ้นขั้นต่ำต้องเป็นจำนวนเต็ม 1 ถึง 10,000' using errcode = '22023';
    end if;
    if v_min <= v_prev then
      raise exception 'oem_setting_set_web: จำนวนชิ้นของแต่ละขั้นต้องเรียงจากน้อยไปมากและไม่ซ้ำ' using errcode = '22023';
    end if;
    if not (v_rate > 0 and v_rate <= 100000) or v_rate <> round(v_rate, 2) then
      raise exception 'oem_setting_set_web: ค่ากำเหน็จต่อกรัมต้องมากกว่า 0 ไม่เกิน 100,000 ทศนิยมไม่เกิน 2 ตำแหน่ง' using errcode = '22023';
    end if;
    v_prev := v_min;
  end loop;
  insert into analytics.oem_setting as s (shop_id, web_price_tiers, web_price_enabled, updated_by, updated_at)
  values (p_shop_id, p_tiers, p_enabled, coalesce(auth.uid(), p_actor_id), now())
  on conflict (shop_id) do update set
    web_price_tiers = excluded.web_price_tiers, web_price_enabled = excluded.web_price_enabled,
    updated_by = excluded.updated_by, updated_at = now();
end;
$f$;

-- ============================================================================
-- 2. คำขอจากหน้าเว็บ (มี PII: ชื่อ/เบอร์/LINE/อีเมล)
-- ============================================================================
create table if not exists analytics.oem_web_request (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shop (id) on delete cascade,
  client_key   uuid not null,
  created_at   timestamptz not null default now(),
  name         text not null check (length(name) between 1 and 80),
  phone        text check (length(phone) <= 20),
  line_id      text check (length(line_id) <= 50),
  email        text check (length(email) <= 120),
  detail       text check (length(detail) <= 500),
  items        jsonb not null check (jsonb_typeof(items) = 'array'),
  shown_total  numeric(14, 2),
  price_note   text,
  photos       jsonb not null default '[]'::jsonb check (jsonb_typeof(photos) = 'array'),
  email_status text not null default 'pending' check (email_status in ('pending', 'sent', 'skipped', 'failed')),
  status       text not null default 'new' check (status in ('new', 'closed', 'spam')),
  quote_id     uuid references analytics.oem_quote (id) on delete set null,
  updated_by   uuid,
  updated_at   timestamptz not null default now(),
  -- จองไว้ลบแล้ว (ตั้งก่อนลบรูป) — แถวที่จองผูกใบเสนอราคาไม่ได้
  purge_claimed_at timestamptz,
  constraint oem_web_request_contact_check check (phone is not null or line_id is not null),
  constraint oem_web_request_client_key_uniq unique (shop_id, client_key)
);
create index if not exists idx_oem_web_request_shop_created on analytics.oem_web_request (shop_id, created_at desc);

alter table analytics.oem_web_request enable row level security; -- ไม่มี policy โดยตั้งใจ
revoke all on analytics.oem_web_request from public, anon, authenticated, service_role;
grant select on analytics.oem_web_request to service_role;

-- ============================================================================
-- 3. bucket รูปแนบ (private · JPEG · <= 1MB)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('oem-request-photos', 'oem-request-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

-- ============================================================================
-- 4. ปัดขึ้น: ขั้น = 1/20 ของหลักนำ (หลักหมื่น 500 · หลักแสน 5,000) ขั้นต่ำ 1 บาท
-- ============================================================================
create or replace function analytics.oem_web_round_up(p_val numeric)
 returns numeric
 language sql
 immutable
 set search_path to 'pg_catalog', 'pg_temp'
as $f$
  -- หลักนำนับจากจำนวนหลักของส่วนจำนวนเต็ม (ไม่ใช้ log() — ปัดพลาดที่ขอบหลัก)
  select case when p_val is null or not (p_val > 0 and p_val < 1000000000000) then null
              else ceil(p_val / st.step) * st.step end
  from (select greatest(power(10::numeric, length(trunc(greatest(p_val, 1))::text) - 1) / 20, 1) as step) st
$f$;

-- ============================================================================
-- 4b. แปลงรายการที่ลูกค้ากรอก (เก็บตามที่กรอก) → input ของ oem_price_calc · จุดแปลงหน่วยจุดเดียว
--     ต่างหู: qty = จำนวนคู่ · weightG/gemCount = ต่อข้าง ⇒ คิดเป็น qty*2 ชิ้น (มติเจ้าของ 24 ธ.ค. 69)
--     หลังบ้านที่เอาคำขอไปเติมฟอร์มใบเสนอราคาต้องเรียกตัวนี้ ห้ามแปลงเอง
-- ============================================================================
create or replace function analytics.oem_web_calc_input(p_item jsonb)
 returns jsonb
 language sql
 immutable
 set search_path to 'pg_catalog', 'pg_temp'
as $f$
  select jsonb_build_object(
    'metal', p_item ->> 'metal',
    'item_kind', p_item ->> 'kind',
    'qty', (p_item ->> 'qty')::int * case when p_item ->> 'kind' = 'ต่างหู' then 2 else 1 end,
    'weight_g', (p_item ->> 'weightG')::numeric,
    'polish_tier', p_item ->> 'polish',
    'plating_type', p_item ->> 'plating',
    'gem_tier', p_item ->> 'gemTier',
    'gem_count', (p_item ->> 'gemCount')::int)
$f$;

-- ============================================================================
-- 4c. โควตารายวัน (วันไทย) บนตาราง rate limit เดิม · คืนจำนวนที่ให้ได้จริง (0..p_n)
--     window_start = เที่ยงคืนไทยของวันนี้ ⇒ ตัวล้างของ job_rate_limit_hit (> 2 วัน) เก็บกวาดให้
-- ============================================================================
create or replace function analytics.oem_web_daily_take(p_key text, p_max int, p_n int)
 returns int
 language plpgsql
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  v_day  timestamptz := date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  v_hits int;
  v_take int;
begin
  insert into analytics.worker_rate_limit (key, window_start, hits) values (p_key, v_day, 0)
  on conflict (key, window_start) do nothing;
  select hits into v_hits from analytics.worker_rate_limit where key = p_key and window_start = v_day for update;
  v_take := greatest(least(coalesce(p_n, 0), p_max - v_hits), 0);
  update analytics.worker_rate_limit set hits = hits + v_take where key = p_key and window_start = v_day;
  return v_take;
end;
$f$;

-- รูปแนบ 15 รูป/วัน/IP และ 150 รูป/วันทั้งร้าน · เกินแล้วยังรับคำขอ แค่ไม่เก็บรูป (IP ก่อน — IP ที่เกินไม่กินโควตาร้าน)
create or replace function analytics.oem_web_photo_take(p_shop_id uuid, p_ip_hash text, p_want int)
 returns int
 language sql
 security definer
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
  select analytics.oem_web_daily_take('oemw:day:ph:' || p_shop_id::text, 150,
           analytics.oem_web_daily_take('oemw:day:phi:'
             || case when p_ip_hash ~ '^[0-9a-f]{64}$' then left(p_ip_hash, 32) else 'unknown' end,
             15, least(greatest(coalesce(p_want, 0), 0), 3)))
$f$;

-- ============================================================================
-- 5. คิดราคาต่อแบบ (ภายใน — ไม่ grant ให้ role ใด · เรียกได้จาก security definer ข้างล่างเท่านั้น)
--    คืน {valid, items:[{input, pieces, estimate, reason}]} · reason = รหัสภายใน ห้ามส่งถึงลูกค้า
--    เรียก engine สูงสุด 4 ครั้ง: ที่ margin เป้า (เนื้อเงินต่อชิ้น) · แบบไม่ชุบ (หาส่วนเพิ่มค่าชุบ) · ค่าหยาบที่ margin floor (ด่าน) · ค่าจริงที่ floor (บันทึกภายใน)
--    🔴 ด่านกันต่ำกว่าทุน/มูลค่างานขั้นต่ำ ตัดสินจากค่าหยาบเท่านั้น (น้ำหนักปัดลงขั้น 0.5 ก. · qty = minQty ของขั้น · ขัดละเอียด · ไม่ชุบ)
--       ถ้าตัดสินจากค่าจริง "มี/ไม่มีราคา" จะเป็น oracle ให้ไล่หาทุนได้ทีละ 0.01 ก. · ผลด่านค่าจริงเก็บแค่ใน price_note
--    ไม่ใช้ด่าน MOQ ของ engine — ขั้นแรกของ web_price_tiers ทำหน้าที่แทน
-- ============================================================================
create or replace function analytics.oem_web_price_items(p_shop_id uuid, p_items jsonb)
 returns jsonb
 language plpgsql
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  c_invalid  constant jsonb := jsonb_build_object('valid', false);
  v_it       jsonb;
  v_clean    jsonb;
  v_in       jsonb;
  v_out      jsonb := '[]'::jsonb;
  v_metal    text;
  v_qty      numeric;
  v_weight   numeric;
  v_plating  text;
  v_gems     numeric;
  v_pieces   int;
  v_today    date := (now() at time zone 'Asia/Bangkok')::date;
  v_set      analytics.oem_setting%rowtype;
  v_enabled  boolean;
  v_margin   numeric;
  v_asof     date;
  v_making   numeric;
  v_min      int;
  v_cw       numeric;
  v_coarse   jsonb;
  v_coarse_raw numeric;
  v_exact    jsonb;
  v_note     text;
  v_calc     jsonb;
  v_plain    jsonb;
  v_floor    jsonb;
  v_delta    numeric;
  v_raw      numeric;
  v_reason   text;
  v_est      numeric;
begin
  if p_shop_id is null or p_items is null or jsonb_typeof(p_items) <> 'array' then return c_invalid; end if;
  if jsonb_array_length(p_items) not between 1 and 5 then return c_invalid; end if;

  select * into v_set from analytics.oem_setting where shop_id = p_shop_id;
  v_enabled := coalesce(v_set.web_price_enabled, false);
  v_margin := coalesce(v_set.margin_target_pct, 0.30);

  for v_it in select e from jsonb_array_elements(p_items) e loop
    -- ตรวจรูปร่างทีละขั้น (plpgsql ไม่รับประกัน short-circuit ก่อน cast)
    if jsonb_typeof(v_it) <> 'object' then return c_invalid; end if;
    if exists (select 1 from jsonb_object_keys(v_it) k
               where k not in ('kind', 'metal', 'qty', 'weightG', 'polish', 'plating', 'gemTier', 'gemCount', 'hasGems')) then
      return c_invalid;
    end if;
    if jsonb_typeof(v_it -> 'kind') is distinct from 'string'
       or jsonb_typeof(v_it -> 'metal') is distinct from 'string'
       or jsonb_typeof(v_it -> 'polish') is distinct from 'string'
       or jsonb_typeof(v_it -> 'qty') is distinct from 'number'
       -- weightG: key ต้องมี · number หรือ null (ลูกค้าไม่ทราบน้ำหนัก)
       or coalesce(jsonb_typeof(v_it -> 'weightG'), '') not in ('number', 'null')
       or jsonb_typeof(v_it -> 'hasGems') is distinct from 'boolean'
       or jsonb_typeof(v_it -> 'gemCount') is distinct from 'number'
       or coalesce(jsonb_typeof(v_it -> 'plating'), 'null') not in ('string', 'null')
       -- หน้า public บอกได้แค่ "มีพลอย" (hasGems) — ขนาด/จำนวนเม็ดพนักงานกรอกเอง
       or coalesce(jsonb_typeof(v_it -> 'gemTier'), 'null') <> 'null' then
      return c_invalid;
    end if;

    v_metal := v_it ->> 'metal';
    v_qty := (v_it ->> 'qty')::numeric;
    v_weight := (v_it ->> 'weightG')::numeric;
    v_gems := (v_it ->> 'gemCount')::numeric;
    v_plating := v_it ->> 'plating';

    if (v_it ->> 'kind') not in ('แหวน', 'สร้อยคอ', 'สร้อยข้อมือ', 'กำไล', 'จี้', 'ต่างหู', 'อื่นๆ') then return c_invalid; end if;
    if v_metal not in ('silver', 'brass') then return c_invalid; end if;
    if (v_it ->> 'polish') not in ('เรียบ', 'ปานกลาง', 'ละเอียด') then return c_invalid; end if;
    if v_plating is not null and v_plating not in ('ทอง', 'โรเดียม', 'พิงค์โกลด์') then return c_invalid; end if;
    -- ต่างหูกรอกเป็นคู่ เพดาน 5,000 คู่ (= 10,000 ชิ้น)
    if not (v_qty between 1 and (case when v_it ->> 'kind' = 'ต่างหู' then 5000 else 10000 end)) or v_qty <> trunc(v_qty) then return c_invalid; end if;
    if v_weight is not null and (not (v_weight between 0.1 and 500) or v_weight <> round(v_weight, 2)) then return c_invalid; end if;
    if v_gems <> 0 then return c_invalid; end if;

    v_clean := jsonb_build_object(
      'kind', v_it ->> 'kind', 'metal', v_metal, 'qty', v_qty::int, 'weightG', v_weight,
      'polish', v_it ->> 'polish', 'plating', v_plating, 'gemTier', null, 'gemCount', 0,
      'hasGems', (v_it ->> 'hasGems')::boolean);
    v_in := analytics.oem_web_calc_input(v_clean);
    v_pieces := (v_in ->> 'qty')::int;

    v_reason := null;
    v_est := null;
    v_making := null;
    v_min := null;
    v_note := null;
    v_cw := floor(v_weight * 2) / 2;

    begin
      if v_weight is null then
        v_reason := 'no_weight'; -- ห้ามเดาน้ำหนัก
      elsif not v_enabled then
        v_reason := 'disabled';
      elsif v_metal <> 'silver' then
        v_reason := 'metal_not_priced';
      elsif v_set.web_price_tiers is null then
        v_reason := 'no_tiers';
      else
        -- ขั้นสูงสุดที่จำนวน "ชิ้น" ถึง (ต่างหู = คู่ x 2)
        select (t ->> 'makingThbPerGram')::numeric, (t ->> 'minQty')::int into v_making, v_min
          from jsonb_array_elements(v_set.web_price_tiers) t
         where (t ->> 'minQty')::numeric <= v_pieces
         order by (t ->> 'minQty')::numeric desc limit 1;
        if (v_making > 0) is not true then
          v_reason := 'below_tier';
        elsif v_cw < 0.5 then
          v_reason := 'below_min_weight';
        else
          -- แถวเดียวกับที่ oem_cost_calc หยิบ (as_of_date <= วันนี้ ล่าสุด) แล้วค่อยเช็คอายุ · ไม่มีแถว = ไม่โชว์ (ห้าม fallback)
          select m.as_of_date into v_asof from analytics.oem_metal_price m
           where m.shop_id = p_shop_id and m.metal = v_metal and m.as_of_date <= v_today
           order by m.as_of_date desc limit 1;
          if v_asof is null or v_today - v_asof > 7 then v_reason := 'stale_price'; end if;
        end if;
      end if;

      if v_reason is null then
        v_calc := analytics.oem_price_calc(p_shop_id, v_in || jsonb_build_object('margin_pct', v_margin, 'is_new_design', true));
        v_plain := case when v_plating is null then v_calc else
          analytics.oem_price_calc(p_shop_id, v_in || jsonb_build_object('plating_type', null, 'margin_pct', v_margin, 'is_new_design', true)) end;
        v_coarse := analytics.oem_price_calc(p_shop_id, v_in || jsonb_build_object('weight_g', v_cw, 'qty', v_min,
          'polish_tier', 'ละเอียด', 'plating_type', null, 'margin_pct', v_set.margin_floor_pct, 'is_new_design', true));
        v_coarse_raw := ((v_coarse #>> '{breakdown,metal,per_piece}')::numeric + v_cw * v_making) * v_min;

        v_delta := (v_calc #>> '{breakdown,quote_total}')::numeric - (v_plain #>> '{breakdown,quote_total}')::numeric;
        v_raw := ((v_calc #>> '{breakdown,metal,per_piece}')::numeric + v_weight * v_making) * v_pieces + v_delta;

        -- "is not true" ทุกด่าน: ค่า null (คำนวณไม่ได้) ต้องตก ไม่ใช่ผ่าน
        v_reason := case
          when (v_calc ->> 'is_complete')::boolean is not true
            or (v_plain ->> 'is_complete')::boolean is not true
            or (v_coarse ->> 'is_complete')::boolean is not true then 'incomplete'
          when (v_delta >= 0) is not true then 'plating_delta'
          when (v_raw > 0) is not true then 'no_total'
          -- กันต่ำกว่าทุน + มูลค่างานขั้นต่ำ: ค่าหยาบล้วน (ไม่ใช้ pass ของ engine — ตัวนั้นตัดสินจากราคา engine)
          when v_set.margin_floor_pct is null
            or (v_coarse_raw >= (v_coarse #>> '{breakdown,quote_total}')::numeric) is not true then 'below_floor'
          when (v_coarse_raw >= (v_coarse #>> '{floors,job_value,min}')::numeric) is not true then 'floor_job_value'
          when (v_coarse #>> '{floors,metal_weight,pass}')::boolean is not true then 'floor_metal_weight'
        end;
        if v_reason is null then
          v_est := analytics.oem_web_round_up(v_raw);
          if v_est is null then v_reason := 'no_total'; end if;
        end if;
        -- ไม่ซ่อนราคา แค่บอกพนักงานว่าค่าจริงของคำขอนี้ต่ำกว่าเกณฑ์
        if v_reason is null then
          v_exact := analytics.oem_price_calc(p_shop_id,
            v_in || jsonb_build_object('margin_pct', v_set.margin_floor_pct, 'is_new_design', true));
          v_note := case
            when (v_raw >= (v_exact #>> '{breakdown,quote_total}')::numeric) is not true then 'below_floor_exact'
            when (v_raw >= (v_exact #>> '{floors,job_value,min}')::numeric) is not true then 'job_value_exact'
          end;
        end if;
      end if;
    exception when others then
      v_est := null;
      v_reason := 'error:' || sqlstate;
    end;

    v_out := v_out || jsonb_build_array(jsonb_build_object('input', v_clean, 'pieces', v_pieces, 'estimate', v_est, 'reason', v_reason, 'note', v_note));
  end loop;

  return jsonb_build_object('valid', true, 'items', v_out);
end;
$f$;

-- ============================================================================
-- 6. rate limit (ภายใน): IP ก่อน แล้วค่อยถังรวมของร้าน — IP ที่เกินแล้วต้องไม่กินโควตาร้าน
--    ไม่ raise: ถ้า raise ตัวนับจะ rollback ไปด้วย
-- ============================================================================
create or replace function analytics.oem_web_rate_ok(p_shop_id uuid, p_ip_hash text, p_kind text, p_ip_max int, p_shop_max int)
 returns boolean
 language plpgsql
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  v_ip text := case when p_ip_hash ~ '^[0-9a-f]{64}$' then left(p_ip_hash, 32) else 'unknown' end;
begin
  if not analytics.job_rate_limit_hit('oemw:' || p_kind || ':i:' || v_ip, p_ip_max) then return false; end if;
  return analytics.job_rate_limit_hit('oemw:' || p_kind || ':s:' || p_shop_id::text, p_shop_max);
end;
$f$;

-- ============================================================================
-- 7. ประเมินราคา (ไม่บันทึกคำขอ)
-- ============================================================================
create or replace function analytics.oem_web_estimate(p_shop_id uuid, p_ip_hash text, p_items jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  v_res   jsonb;
  v_items jsonb;
  v_total numeric;
begin
  if p_shop_id is null then return jsonb_build_object('status', 'invalid'); end if;
  if not analytics.oem_web_rate_ok(p_shop_id, p_ip_hash, 'p', 30, 600) then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  -- เพดานรายวันต่อ IP: ชะลอการเก็บตัวอย่างราคาไปย้อนสูตร
  if analytics.oem_web_daily_take('oemw:day:p:'
       || case when p_ip_hash ~ '^[0-9a-f]{64}$' then left(p_ip_hash, 32) else 'unknown' end, 150, 1) = 0 then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  v_res := analytics.oem_web_price_items(p_shop_id, p_items);
  if (v_res ->> 'valid')::boolean is not true then return jsonb_build_object('status', 'invalid'); end if;

  select jsonb_agg(jsonb_build_object('estimate_thb', t.e -> 'estimate') order by t.ord),
         case when bool_and(t.e ->> 'estimate' is not null) then sum((t.e ->> 'estimate')::numeric) end
    into v_items, v_total
    from jsonb_array_elements(v_res -> 'items') with ordinality as t(e, ord);

  return jsonb_build_object('status', 'ok', 'items', v_items, 'total_thb', v_total);
end;
$f$;

-- ============================================================================
-- 8. ส่งคำขอ — idempotent ตาม (shop_id, client_key) · คิดราคาใหม่ที่นี่ ไม่รับตัวเลขจากผู้เรียก
-- ============================================================================
create or replace function analytics.oem_web_request_submit(
  p_shop_id uuid, p_client_key uuid, p_ip_hash text, p_contact jsonb, p_items jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  c_ctl    constant text := '[\u0001-\u001F\u007F-\u009F]';
  v_row    analytics.oem_web_request%rowtype;
  v_res    jsonb;
  v_items  jsonb;
  v_total  numeric;
  v_note   text;
  v_name   text;
  v_phone  text;
  v_line   text;
  v_email  text;
  v_detail text;
  v_dup    boolean := true;
begin
  if p_shop_id is null or p_client_key is null then return jsonb_build_object('status', 'invalid'); end if;

  -- กดซ้ำ: คืนของเดิม ไม่คิดราคาใหม่ · มีถังของตัวเอง (กันวนยิง key เดิมให้อัปโหลด/ส่งเมลซ้ำ)
  select * into v_row from analytics.oem_web_request r where r.shop_id = p_shop_id and r.client_key = p_client_key;

  if v_row.id is not null then
    if not analytics.oem_web_rate_ok(p_shop_id, p_ip_hash, 'd', 10, 120)
       or not analytics.job_rate_limit_hit('oemw:d:k:' || p_client_key::text, 5) then
      return jsonb_build_object('status', 'rate_limited');
    end if;
  else
    if not analytics.oem_web_rate_ok(p_shop_id, p_ip_hash, 's', 5, 60) then
      return jsonb_build_object('status', 'rate_limited');
    end if;
    -- เพดานรายวันต่อ IP: submit คืนยอดเงินเหมือนกัน จึงต้องจำกัดการเก็บตัวอย่างราคาทางนี้ด้วย
    if analytics.oem_web_daily_take('oemw:day:s:'
         || case when p_ip_hash ~ '^[0-9a-f]{64}$' then left(p_ip_hash, 32) else 'unknown' end, 30, 1) = 0 then
      return jsonb_build_object('status', 'rate_limited');
    end if;

    if p_contact is null or jsonb_typeof(p_contact) <> 'object' then return jsonb_build_object('status', 'invalid'); end if;
    if exists (select 1 from jsonb_each(p_contact) c
               where c.key not in ('name', 'phone', 'lineId', 'email', 'detail') or jsonb_typeof(c.value) not in ('string', 'null')) then
      return jsonb_build_object('status', 'invalid');
    end if;
    v_name := nullif(btrim(p_contact ->> 'name'), '');
    v_phone := nullif(btrim(p_contact ->> 'phone'), '');
    v_line := nullif(btrim(p_contact ->> 'lineId'), '');
    v_email := nullif(btrim(p_contact ->> 'email'), '');
    v_detail := nullif(btrim(p_contact ->> 'detail', E' \t\r\n'), '');

    if v_name is null or length(v_name) > 80 or v_name ~ c_ctl or analytics.oem_text_strip_invisible(v_name) <> v_name then
      return jsonb_build_object('status', 'invalid');
    end if;
    if v_phone is null and v_line is null then return jsonb_build_object('status', 'invalid'); end if;
    if v_phone !~ '^\+?[0-9][0-9 -]{7,18}$' then return jsonb_build_object('status', 'invalid'); end if;
    if v_line !~ '^[A-Za-z0-9._@-]{2,50}$' then return jsonb_build_object('status', 'invalid'); end if;
    if length(v_email) > 120 or v_email !~ '^[^@[:space:]<>,;"]+@[^@[:space:]<>,;"]+\.[^@[:space:]<>,;"]+$' then
      return jsonb_build_object('status', 'invalid');
    end if;
    -- detail ขึ้นบรรทัดใหม่/tab ได้
    if length(v_detail) > 500 or translate(v_detail, E'\t\r\n', '   ') ~ c_ctl then
      return jsonb_build_object('status', 'invalid');
    end if;

    v_res := analytics.oem_web_price_items(p_shop_id, p_items);
    if (v_res ->> 'valid')::boolean is not true then return jsonb_build_object('status', 'invalid'); end if;

    -- unitPriceThb = ยอดที่ลูกค้าเห็นของแบบนั้น / จำนวนชิ้น (ต่างหู = ต่อข้าง) · ไม่มีราคา = null
    select jsonb_agg((t.e -> 'input') || jsonb_build_object('estimateThb', t.e -> 'estimate',
             'unitPriceThb', round((t.e ->> 'estimate')::numeric / (t.e ->> 'pieces')::int, 2)) order by t.ord),
           case when bool_and(t.e ->> 'estimate' is not null) then sum((t.e ->> 'estimate')::numeric) end,
           string_agg(t.ord || ':' || coalesce(t.e ->> 'reason', t.e ->> 'note'), ',' order by t.ord)
      into v_items, v_total, v_note
      from jsonb_array_elements(v_res -> 'items') with ordinality as t(e, ord);

    insert into analytics.oem_web_request (shop_id, client_key, name, phone, line_id, email, detail, items, shown_total, price_note)
    values (p_shop_id, p_client_key, v_name, v_phone, v_line, v_email, v_detail, v_items, v_total, v_note)
    on conflict (shop_id, client_key) do nothing
    returning * into v_row;

    if v_row.id is null then
      select * into v_row from analytics.oem_web_request r where r.shop_id = p_shop_id and r.client_key = p_client_key;
    else
      v_dup := false;
    end if;
  end if;

  return jsonb_build_object(
    'status', 'ok', 'id', v_row.id, 'duplicate', v_dup,
    'total_thb', v_row.shown_total,
    'photo_count', jsonb_array_length(v_row.photos),
    'email_status', v_row.email_status,
    -- สำหรับประกอบอีเมลแจ้งร้านฝั่ง server เท่านั้น (จากแถวที่บันทึก ⇒ ส่งซ้ำได้เนื้อหาเดิม)
    'record', jsonb_build_object('created_at', v_row.created_at, 'name', v_row.name, 'phone', v_row.phone,
      'line_id', v_row.line_id, 'email', v_row.email, 'detail', v_row.detail, 'items', v_row.items));
end;
$f$;

-- ============================================================================
-- 9. mark (ระบบ: รูป + สถานะอีเมล) · update (แอดมิน: สถานะคำขอ + ผูกใบเสนอราคา)
-- ============================================================================
create or replace function analytics.oem_web_request_mark(p_shop_id uuid, p_id uuid, p_email_status text default null, p_photos jsonb default null)
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  v_prefix text := p_shop_id::text || '/' || p_id::text || '/';
begin
  if p_shop_id is null or p_id is null then
    raise exception 'oem_web_request_mark: p_shop_id และ p_id ต้องมีค่า' using errcode = '22023';
  end if;
  if p_email_status is not null and p_email_status not in ('sent', 'skipped', 'failed') then
    raise exception 'oem_web_request_mark: email_status ไม่ถูกต้อง' using errcode = '22023';
  end if;
  if p_photos is not null then
    if jsonb_typeof(p_photos) <> 'array' then
      raise exception 'oem_web_request_mark: photos ต้องเป็น array' using errcode = '22023';
    end if;
    if jsonb_array_length(p_photos) > 3 or exists (
      select 1 from jsonb_array_elements(p_photos) e
      where jsonb_typeof(e) <> 'string' or (e #>> '{}') not in (v_prefix || '1.jpg', v_prefix || '2.jpg', v_prefix || '3.jpg')) then
      raise exception 'oem_web_request_mark: path รูปไม่ถูกต้อง' using errcode = '22023';
    end if;
  end if;
  update analytics.oem_web_request r set
    email_status = case when r.email_status = 'sent' then r.email_status else coalesce(p_email_status, r.email_status) end,
    photos = case when p_photos is not null and r.photos = '[]'::jsonb then p_photos else r.photos end,
    updated_at = now()
  where r.id = p_id and r.shop_id = p_shop_id;
end;
$f$;

create or replace function analytics.oem_web_request_update(
  p_shop_id uuid, p_id uuid, p_status text default null, p_quote_id uuid default null, p_actor_id uuid default null)
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
begin
  if p_shop_id is null or p_id is null then
    raise exception 'oem_web_request_update: p_shop_id และ p_id ต้องมีค่า' using errcode = '22023';
  end if;
  perform analytics.crm_require_owner_admin(p_shop_id);
  if p_status is not null and p_status not in ('new', 'closed', 'spam') then
    raise exception 'oem_web_request_update: สถานะไม่ถูกต้อง' using errcode = '22023';
  end if;
  -- crm_require_owner_admin ปล่อย service_role ผ่าน ⇒ ต้องกรอง shop_id เองทุกจุด
  if p_quote_id is not null and not exists (select 1 from analytics.oem_quote q where q.id = p_quote_id and q.shop_id = p_shop_id) then
    raise exception 'oem_web_request_update: ไม่พบใบเสนอราคาของร้านนี้' using errcode = '22023';
  end if;
  -- ผูกใบ: ทับใบเดิมได้เฉพาะเมื่อใบเดิมยังเป็นร่าง (ใบที่ออกแล้วห้ามทับ) · ห้ามผูกกับแถวที่ถูกจองไว้ลบ
  update analytics.oem_web_request r set
    status = coalesce(p_status, r.status), quote_id = coalesce(p_quote_id, r.quote_id),
    updated_by = coalesce(auth.uid(), p_actor_id), updated_at = now()
  where r.id = p_id and r.shop_id = p_shop_id
    and (p_quote_id is null or (r.purge_claimed_at is null and (r.quote_id is null or r.quote_id = p_quote_id
         or exists (select 1 from analytics.oem_quote q where q.id = r.quote_id and q.status = 'draft'))));
  if not found then
    if exists (select 1 from analytics.oem_web_request r where r.id = p_id and r.shop_id = p_shop_id) then
      raise exception 'oem_web_request_update: คำขอนี้ผูกใบที่ออกแล้วหรือกำลังถูกลบ' using errcode = '22023';
    end if;
    raise exception 'oem_web_request_update: ไม่พบคำขอ' using errcode = 'P0002';
  end if;
end;
$f$;

-- ============================================================================
-- 9b. ลบข้อมูลตามกำหนด (มติเจ้าของ: เก็บ 180 วัน) — หมดอายุ = เก่ากว่า 180 วันและไม่มีใบเสนอราคาผูก
--     ลำดับ (lib/oem-estimate/purge.ts): จองแถว → ลบรูปผ่าน Storage API → ลบแถว · แถวที่จองแล้วผูกใบไม่ได้
-- ============================================================================
-- p_id = null: จองแถวหมดอายุ · ระบุ p_id: จองแถวนั้น (ลบรายตัวตามคำขอ ไม่จำกัดอายุ)
create or replace function analytics.oem_web_request_claim(p_shop_id uuid, p_id uuid default null, p_limit int default 20)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  v_ids jsonb;
begin
  if p_shop_id is null then
    raise exception 'oem_web_request_claim: ต้องระบุ p_shop_id' using errcode = '22023';
  end if;
  perform analytics.crm_require_owner_admin(p_shop_id);
  with c as (
    select r.id from analytics.oem_web_request r
     where r.shop_id = p_shop_id
       and case when p_id is null then r.quote_id is null and r.created_at < now() - interval '180 days' else r.id = p_id end
     order by r.purge_claimed_at nulls first, r.created_at
     limit least(greatest(coalesce(p_limit, 20), 1), 100)
       for update
  ), u as (
    update analytics.oem_web_request r set purge_claimed_at = now() from c where r.id = c.id returning r.id
  )
  select coalesce(jsonb_agg(u.id), '[]'::jsonb) into v_ids from u;
  return v_ids;
end;
$f$;

-- p_expired_only = true (ค่าเริ่มต้น): ตรวจเงื่อนไขหมดอายุซ้ำตอนลบ · false = ลบรายตัวตามที่เจ้าของข้อมูลขอ
create or replace function analytics.oem_web_request_delete(p_shop_id uuid, p_ids uuid[], p_expired_only boolean default true)
 returns int
 language plpgsql
 security definer
 set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $f$
declare
  v_n int;
begin
  if p_shop_id is null or p_ids is null or p_expired_only is null then
    raise exception 'oem_web_request_delete: ต้องระบุ p_shop_id, p_ids, p_expired_only' using errcode = '22023';
  end if;
  perform analytics.crm_require_owner_admin(p_shop_id);
  delete from analytics.oem_web_request r
   where r.shop_id = p_shop_id and r.id = any (p_ids) and r.purge_claimed_at is not null
     and (not p_expired_only or (r.quote_id is null and r.created_at < now() - interval '180 days'));
  get diagnostics v_n = row_count;
  return v_n;
end;
$f$;

-- ============================================================================
-- 10. สิทธิ์ (ข้อ 2 + 18) — ภายใน: ไม่ให้ใครเลย · RPC: service_role เท่านั้น
-- ============================================================================
revoke execute on function analytics.oem_web_calc_input(jsonb) from public, anon, authenticated;
grant execute on function analytics.oem_web_calc_input(jsonb) to service_role;
revoke execute on function analytics.oem_web_round_up(numeric) from public, anon, authenticated, service_role;
revoke execute on function analytics.oem_web_price_items(uuid, jsonb) from public, anon, authenticated, service_role;
revoke execute on function analytics.oem_web_rate_ok(uuid, text, text, int, int) from public, anon, authenticated, service_role;

revoke execute on function analytics.oem_setting_set_web(uuid, jsonb, boolean, uuid) from public, anon, authenticated;
grant execute on function analytics.oem_setting_set_web(uuid, jsonb, boolean, uuid) to service_role;
revoke execute on function analytics.oem_web_estimate(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function analytics.oem_web_estimate(uuid, text, jsonb) to service_role;
revoke execute on function analytics.oem_web_request_submit(uuid, uuid, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function analytics.oem_web_request_submit(uuid, uuid, text, jsonb, jsonb) to service_role;
revoke execute on function analytics.oem_web_request_mark(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function analytics.oem_web_request_mark(uuid, uuid, text, jsonb) to service_role;
revoke execute on function analytics.oem_web_request_update(uuid, uuid, text, uuid, uuid) from public, anon, authenticated;
grant execute on function analytics.oem_web_request_update(uuid, uuid, text, uuid, uuid) to service_role;
revoke execute on function analytics.oem_web_request_claim(uuid, uuid, int) from public, anon, authenticated;
grant execute on function analytics.oem_web_request_claim(uuid, uuid, int) to service_role;
revoke execute on function analytics.oem_web_daily_take(text, int, int) from public, anon, authenticated, service_role;
revoke execute on function analytics.oem_web_photo_take(uuid, text, int) from public, anon, authenticated;
grant execute on function analytics.oem_web_photo_take(uuid, text, int) to service_role;
revoke execute on function analytics.oem_web_request_delete(uuid, uuid[], boolean) from public, anon, authenticated;
grant execute on function analytics.oem_web_request_delete(uuid, uuid[], boolean) to service_role;

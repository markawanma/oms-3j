-- 0202_gem_balance.sql
-- GEM BALANCE (แบบเต็ม) phase 5-6: เก็บผลแบบไม่ระบุตัวตน + สถิติหลังบ้าน
-- design: docs/3j-jewelry/analytics/design-gem-balance.md ข้อ 3 และ 6
--
-- ทำไมตารางใหม่: คำถาม/สูตรต่างจาก gem_quiz_response (เกมเร็ว) ห้ามปนตัวเลขกัน
-- 🔴 ห้ามเพิ่มคอลัมน์ วันเกิด/เวลา/จังหวัด/ชื่อ/IP/UA/cookie id — ข้อความบนฟอร์มสัญญาว่าไม่เก็บข้อมูลที่ระบุตัวตน
--
-- ของเดิมที่แตะมี 2 แถว: label_th ของ blue_topaz ("โทแพซ") และ peridot ("เพริดอต" ตาม GIT) — สะกดให้ตรงกันทั้งระบบ
-- grant: service_role เท่านั้น (สคีมา analytics ปิด anon/authenticated ตั้งแต่ 0123) · รันซ้ำได้

update analytics.gem_quiz_stone
   set label_th = 'บลูโทแพซ'
 where code = 'blue_topaz'
   and label_th = 'บลูโทพาส';

update analytics.gem_quiz_stone
   set label_th = 'เพริดอต'
 where code = 'peridot'
   and label_th = 'เพอริดอท';

create table if not exists analytics.gem_balance_result (
  id             uuid primary key default gen_random_uuid(),
  shop_id        uuid not null references public.shop (id) on delete cascade,
  created_at     timestamptz not null default now(),
  engine_version text not null check (engine_version ~ '^gb-[0-9]{1,3}\.[0-9]{1,3}$'),
  goal           text not null check (goal in ('balance', 'love', 'wealth', 'career', 'expression', 'learning', 'confidence', 'focus')),
  dm_element     text not null check (dm_element in ('wood', 'fire', 'earth', 'metal', 'water')),
  strength_level text not null check (strength_level in ('strong', 'balanced', 'weak')),
  -- cardinality ไม่ใช่ array_length: array_length ของ {} เป็น null ⇒ CHECK ผ่าน · รหัสซ้ำตรวจใน RPC (CHECK ใช้ subquery ไม่ได้)
  natal_top      text[] not null check (
    cardinality(natal_top) between 1 and 6 and array_ndims(natal_top) = 1 and array_position(natal_top, null) is null
    and natal_top <@ array['peridot', 'garnet', 'amethyst', 'citrine', 'white_topaz', 'blue_topaz']::text[]),
  goal_top       text[] not null check (
    cardinality(goal_top) between 1 and 6 and array_ndims(goal_top) = 1 and array_position(goal_top, null) is null
    and goal_top <@ array['peridot', 'garnet', 'amethyst', 'citrine', 'white_topaz', 'blue_topaz']::text[]),
  src            text not null check (src in ('card', 'share', 'live', 'direct')),
  is_repeat      boolean not null default false
);

comment on table analytics.gem_balance_result is
  'GEM BALANCE แบบเต็ม — 1 แถว/การกดดูผล. เก็บเฉพาะรหัสหยาบ ไม่มีข้อมูลเกิดหรือตัวระบุตัวตน. '
  'ทางเขียนทางเดียวคือ analytics.gem_balance_submit.';

create index if not exists idx_gem_balance_result_shop_created
  on analytics.gem_balance_result (shop_id, created_at desc);

alter table analytics.gem_balance_result enable row level security;

drop policy if exists tenant_isolation_select on analytics.gem_balance_result;
create policy tenant_isolation_select on analytics.gem_balance_result
  for select
  using (shop_id in (select shop_id from public.shop_member where user_id = auth.uid()));

-- default privileges ของสคีมาแจกสิทธิ์ให้ service_role เอง (บทเรียน 0155/0156 รวม MAINTAIN) ⇒ revoke all ก่อน
revoke all on analytics.gem_balance_result from public, anon, authenticated, service_role;
grant select on analytics.gem_balance_result to service_role;

-- ---------------------------------------------------------------------------
-- เขียนผล — สาธารณะผ่าน app/api/gem-balance/submit (service role) จึงไม่มีด่าน owner/admin
-- errcode: ค่าผิด = 22023 · เกินเพดาน = P0001
-- ---------------------------------------------------------------------------
create or replace function analytics.gem_balance_submit(
  p_shop_id uuid,
  p_engine_version text,
  p_goal text,
  p_dm text,
  p_level text,
  p_natal_top text[],
  p_goal_top text[],
  p_src text,
  p_is_repeat boolean
) returns void
  language plpgsql
  security definer
  set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $$
declare
  c_cap constant int := 100; -- ต่อ 10 นาที (ไม่ lock: เกินได้ไม่กี่แถว ไม่ใช่เงิน)
  c_gems constant text[] := array['peridot', 'garnet', 'amethyst', 'citrine', 'white_topaz', 'blue_topaz'];
begin
  if p_shop_id is null or p_engine_version is null or p_goal is null or p_dm is null or p_level is null
     or p_natal_top is null or p_goal_top is null or p_src is null or p_is_repeat is null then
    raise exception 'gem_balance_submit: ทุกพารามิเตอร์เป็นค่าจำเป็น' using errcode = '22023';
  end if;
  if p_engine_version !~ '^gb-[0-9]{1,3}\.[0-9]{1,3}$'
     or p_goal not in ('balance', 'love', 'wealth', 'career', 'expression', 'learning', 'confidence', 'focus')
     or p_dm not in ('wood', 'fire', 'earth', 'metal', 'water')
     or p_level not in ('strong', 'balanced', 'weak')
     or p_src not in ('card', 'share', 'live', 'direct') then
    raise exception 'gem_balance_submit: ค่าไม่อยู่ในรายการที่อนุญาต' using errcode = '22023';
  end if;

  -- แยก if: array_position error กับ array หลายมิติ และ or ไม่รับประกันลำดับประเมิน
  if coalesce(array_ndims(p_natal_top), 0) <> 1 or coalesce(array_ndims(p_goal_top), 0) <> 1 then
    raise exception 'gem_balance_submit: รายการพลอยไม่ถูกต้อง' using errcode = '22023';
  end if;
  if cardinality(p_natal_top) > 6 or cardinality(p_goal_top) > 6
     or array_position(p_natal_top, null) is not null or array_position(p_goal_top, null) is not null
     or not (p_natal_top <@ c_gems) or not (p_goal_top <@ c_gems)
     or cardinality(p_natal_top) <> (select count(distinct x) from unnest(p_natal_top) x)
     or cardinality(p_goal_top) <> (select count(distinct x) from unnest(p_goal_top) x) then
    raise exception 'gem_balance_submit: รายการพลอยไม่ถูกต้อง' using errcode = '22023';
  end if;

  if (select count(*) from analytics.gem_balance_result
       where shop_id = p_shop_id and created_at > now() - interval '10 minutes') >= c_cap then
    raise exception 'gem_balance_submit: เกินจำนวนที่รับได้ใน 10 นาที' using errcode = 'P0001';
  end if;

  insert into analytics.gem_balance_result
    (shop_id, engine_version, goal, dm_element, strength_level, natal_top, goal_top, src, is_repeat)
  values
    (p_shop_id, p_engine_version, p_goal, p_dm, p_level, p_natal_top, p_goal_top, p_src, p_is_repeat);
end;
$$;

revoke execute on function analytics.gem_balance_submit(uuid, text, text, text, text, text[], text[], text, boolean)
  from public, anon, authenticated;
grant execute on function analytics.gem_balance_submit(uuid, text, text, text, text, text[], text[], text, boolean)
  to service_role;

-- ---------------------------------------------------------------------------
-- สถิติหลังบ้าน — คืน jsonb ก้อนเดียว (PostgREST ตัด 1000 แถวเงียบ) · วันเป็นเวลาไทย
-- เสมอครบ 6 ชนิด = กลุ่ม "เท่ากันทุกชนิด" ไม่นับเข้าพลอย/ธาตุใด
-- ---------------------------------------------------------------------------
create or replace function analytics.gem_balance_stats(
  p_shop_id uuid,
  p_from date,
  p_to date,
  p_include_repeat boolean
) returns jsonb
  language plpgsql
  security definer
  set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $$
declare
  v_result jsonb;
begin
  if p_shop_id is null or p_from is null or p_to is null or p_include_repeat is null then
    raise exception 'gem_balance_stats: ทุกพารามิเตอร์เป็นค่าจำเป็น' using errcode = '22023';
  end if;

  perform analytics.crm_require_owner_admin(p_shop_id);

  if p_from > p_to or (p_to - p_from) > 366 then
    raise exception 'gem_balance_stats: ช่วงวันที่ไม่ถูกต้อง (สูงสุด 366 วัน)' using errcode = '22023';
  end if;

  with scoped as (
    select *, (created_at at time zone 'Asia/Bangkok')::date as d
    from analytics.gem_balance_result r
    where r.shop_id = p_shop_id
      and r.created_at >= p_from::timestamp at time zone 'Asia/Bangkok'
      and r.created_at < (p_to + 1)::timestamp at time zone 'Asia/Bangkok'
      and (p_include_repeat or not r.is_repeat)
  )
  select jsonb_build_object(
    'respondents', (select count(*) from scoped),
    'all_tied', (select count(*) from scoped where cardinality(natal_top) = 6),
    'gems', (
      select coalesce(jsonb_agg(jsonb_build_object('code', t.code, 'count', t.cnt) order by t.cnt desc, t.code), '[]'::jsonb)
      from (
        select x.code, count(*) as cnt
        from scoped s cross join lateral unnest(s.natal_top) as x(code)
        where cardinality(s.natal_top) < 6
        group by x.code
      ) t
    ),
    -- ธาตุเดียว: อันดับต้นทุกชนิดเป็นธาตุเดียวกัน (โกเมน+อเมทิสต์ = ไฟ)
    'elements', (
      select coalesce(jsonb_agg(jsonb_build_object('code', t.element, 'count', t.cnt) order by t.cnt desc, t.element), '[]'::jsonb)
      from (
        select e.element, count(*) as cnt
        from scoped s
        cross join lateral (
          select min(case x.code
                       when 'peridot' then 'wood' when 'garnet' then 'fire' when 'amethyst' then 'fire'
                       when 'citrine' then 'earth' when 'white_topaz' then 'metal' else 'water' end) as element,
                 count(distinct case x.code
                       when 'peridot' then 'wood' when 'garnet' then 'fire' when 'amethyst' then 'fire'
                       when 'citrine' then 'earth' when 'white_topaz' then 'metal' else 'water' end) as n
          from unnest(s.natal_top) as x(code)
        ) e
        where e.n = 1
        group by e.element
      ) t
    ),
    'goals', (
      select coalesce(jsonb_agg(jsonb_build_object('code', t.goal, 'count', t.cnt) order by t.cnt desc, t.goal), '[]'::jsonb)
      from (select goal, count(*) as cnt from scoped group by goal) t
    ),
    'goal_gems', (
      select coalesce(jsonb_agg(jsonb_build_object('goal', t.goal, 'code', t.code, 'count', t.cnt) order by t.goal, t.cnt desc, t.code), '[]'::jsonb)
      from (
        select s.goal, x.code, count(*) as cnt
        from scoped s cross join lateral unnest(s.goal_top) as x(code)
        where cardinality(s.goal_top) < 6
        group by s.goal, x.code
      ) t
    ),
    'goal_all_tied', (
      select coalesce(jsonb_agg(jsonb_build_object('code', t.goal, 'count', t.cnt) order by t.goal), '[]'::jsonb)
      from (select goal, count(*) as cnt from scoped where cardinality(goal_top) = 6 group by goal) t
    ),
    'dm_levels', (
      select coalesce(jsonb_agg(jsonb_build_object('dm', t.dm_element, 'level', t.strength_level, 'count', t.cnt)
               order by t.dm_element, t.strength_level), '[]'::jsonb)
      from (select dm_element, strength_level, count(*) as cnt from scoped group by dm_element, strength_level) t
    ),
    'by_src', (
      select coalesce(jsonb_agg(jsonb_build_object('code', t.src, 'count', t.cnt) order by t.cnt desc, t.src), '[]'::jsonb)
      from (select src, count(*) as cnt from scoped group by src) t
    ),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('code', to_char(t.d, 'YYYY-MM-DD'), 'count', t.cnt) order by t.d), '[]'::jsonb)
      from (select d, count(*) as cnt from scoped group by d) t
    )
  )
  into v_result;

  return v_result;
end;
$$;

revoke execute on function analytics.gem_balance_stats(uuid, date, date, boolean)
  from public, anon, authenticated;
grant execute on function analytics.gem_balance_stats(uuid, date, date, boolean)
  to service_role;

notify pgrst, 'reload schema';

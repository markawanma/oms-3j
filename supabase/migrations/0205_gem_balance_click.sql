-- 0205_gem_balance_click.sql — นับการกดปุ่มบนหน้าผลดวง (LINE / เลือกแบบแหวน) แบบไม่ระบุตัวตน
-- เก็บเฉพาะรหัสหยาบ ไม่มีข้อมูลเกิดหรือตัวระบุตัวตน · แยกตารางจาก gem_balance_result (ไม่ปนยอดผู้ทำและเพดานของเดิม)
-- รันซ้ำได้

create table if not exists analytics.gem_balance_click (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shop (id) on delete cascade,
  created_at  timestamptz not null default now(),
  target      text not null check (target in ('line', 'ring')),
  gem         text not null check (gem in ('peridot', 'garnet', 'amethyst', 'citrine', 'white_topaz', 'blue_topaz')),
  gem_status  text not null check (gem_status in ('recommended', 'suitable', 'caution', 'not_recommended')),
  src         text not null check (src in ('card', 'share', 'live', 'direct'))
);

create index if not exists idx_gem_balance_click_shop_created
  on analytics.gem_balance_click (shop_id, created_at desc);

alter table analytics.gem_balance_click enable row level security;

drop policy if exists tenant_isolation_select on analytics.gem_balance_click;
create policy tenant_isolation_select on analytics.gem_balance_click
  for select
  using (shop_id in (select shop_id from public.shop_member where user_id = auth.uid()));

revoke all on analytics.gem_balance_click from public, anon, authenticated, service_role;
grant select on analytics.gem_balance_click to service_role;

-- errcode: ค่าผิด = 22023 · เกินเพดาน = P0001
create or replace function analytics.gem_balance_click(
  p_shop_id uuid,
  p_target text,
  p_gem text,
  p_status text,
  p_src text
) returns void
  language plpgsql
  security definer
  set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $$
declare
  c_cap constant int := 200; -- ต่อ 10 นาที (ไม่ lock: เกินได้ไม่กี่แถว ไม่ใช่เงิน)
begin
  if p_shop_id is null or p_target is null or p_gem is null or p_status is null or p_src is null then
    raise exception 'gem_balance_click: ทุกพารามิเตอร์เป็นค่าจำเป็น' using errcode = '22023';
  end if;
  if p_target not in ('line', 'ring')
     or p_gem not in ('peridot', 'garnet', 'amethyst', 'citrine', 'white_topaz', 'blue_topaz')
     or p_status not in ('recommended', 'suitable', 'caution', 'not_recommended')
     or p_src not in ('card', 'share', 'live', 'direct') then
    raise exception 'gem_balance_click: ค่าไม่อยู่ในรายการที่อนุญาต' using errcode = '22023';
  end if;
  if (select count(*) from analytics.gem_balance_click
       where shop_id = p_shop_id and created_at > now() - interval '10 minutes') >= c_cap then
    raise exception 'gem_balance_click: เกินจำนวนที่รับได้ใน 10 นาที' using errcode = 'P0001';
  end if;
  insert into analytics.gem_balance_click (shop_id, target, gem, gem_status, src)
  values (p_shop_id, p_target, p_gem, p_status, p_src);
end;
$$;

revoke execute on function analytics.gem_balance_click(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function analytics.gem_balance_click(uuid, text, text, text, text) to service_role;

-- สถิติหลังบ้าน · วันเป็นเวลาไทย · คืน jsonb ก้อนเดียว
create or replace function analytics.gem_balance_click_stats(
  p_shop_id uuid,
  p_from date,
  p_to date
) returns jsonb
  language plpgsql
  security definer
  set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $$
declare
  v_result jsonb;
begin
  if p_shop_id is null or p_from is null or p_to is null then
    raise exception 'gem_balance_click_stats: ทุกพารามิเตอร์เป็นค่าจำเป็น' using errcode = '22023';
  end if;

  perform analytics.crm_require_owner_admin(p_shop_id);

  if p_from > p_to or (p_to - p_from) > 366 then
    raise exception 'gem_balance_click_stats: ช่วงวันที่ไม่ถูกต้อง (สูงสุด 366 วัน)' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('target', t.target, 'gem', t.gem, 'status', t.gem_status, 'count', t.cnt)
                            order by t.target, t.cnt desc, t.gem, t.gem_status), '[]'::jsonb)
    into v_result
  from (
    select target, gem, gem_status, count(*) as cnt
    from analytics.gem_balance_click
    where shop_id = p_shop_id
      and created_at >= p_from::timestamp at time zone 'Asia/Bangkok'
      and created_at < (p_to + 1)::timestamp at time zone 'Asia/Bangkok'
    group by target, gem, gem_status
  ) t;

  return v_result;
end;
$$;

revoke execute on function analytics.gem_balance_click_stats(uuid, date, date) from public, anon, authenticated;
grant execute on function analytics.gem_balance_click_stats(uuid, date, date) to service_role;

notify pgrst, 'reload schema';

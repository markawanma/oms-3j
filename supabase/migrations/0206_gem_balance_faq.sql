-- 0206_gem_balance_faq.sql — นับการเปิดคำตอบ "ถามบ่อย" ของ GEM BALANCE แบบไม่ระบุตัวตน
-- เก็บแค่รหัสคำถาม + ช่องทาง ไม่มีข้อมูลเกิด ผลดวง หรือตัวระบุตัวตน
-- แยกตารางจาก gem_balance_click: ไม่ต้องใส่พลอยปลอม และเพดานไม่กินโควตาปุ่ม LINE/แหวน
-- ตัวนับรายวัน (วันไทย) หนึ่งแถวต่อ ร้าน/วัน/คำถาม/ช่องทาง: ยิงรัวแค่ไหนตารางก็โตไม่เกิน 64 แถว/วัน/ร้าน
-- 🔴 รายการรหัสต้องตรงกับ FAQ_IDS ใน lib/gem-balance/faq-ids.ts (vitest เทียบ) · เพิ่มคำถาม = migration ใหม่
-- รันซ้ำได้

create table if not exists analytics.gem_balance_faq (
  shop_id     uuid not null references public.shop (id) on delete cascade,
  day         date not null,
  question    text not null check (question in (
    'day_best', 'day_today', 'day_months', 'day_chong',
    'work_outlook', 'money_outlook', 'work_career',
    'love_partner', 'love_outlook',
    'self_strength', 'self_decade',
    'gem_wear', 'gem_liked', 'gem_colour', 'gem_finger', 'gem_order'
  )),
  src         text not null check (src in ('card', 'share', 'live', 'direct')),
  cnt         int  not null check (cnt > 0),
  primary key (shop_id, day, question, src)
);

alter table analytics.gem_balance_faq enable row level security;

drop policy if exists tenant_isolation_select on analytics.gem_balance_faq;
create policy tenant_isolation_select on analytics.gem_balance_faq
  for select
  using (shop_id in (select shop_id from public.shop_member where user_id = auth.uid()));

revoke all on analytics.gem_balance_faq from public, anon, authenticated, service_role;
grant select on analytics.gem_balance_faq to service_role;

-- errcode: ค่าผิด = 22023 · เกินเพดาน = P0001
create or replace function analytics.gem_balance_faq_open(
  p_shop_id uuid,
  p_question text,
  p_src text
) returns void
  language plpgsql
  security definer
  set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $$
declare
  c_cap constant int := 5000; -- ต่อ วัน/คำถาม/ช่องทาง
begin
  if p_shop_id is null or p_question is null or p_src is null then
    raise exception 'gem_balance_faq_open: ทุกพารามิเตอร์เป็นค่าจำเป็น' using errcode = '22023';
  end if;
  if p_question not in (
       'day_best', 'day_today', 'day_months', 'day_chong',
       'work_outlook', 'money_outlook', 'work_career',
       'love_partner', 'love_outlook',
       'self_strength', 'self_decade',
       'gem_wear', 'gem_liked', 'gem_colour', 'gem_finger', 'gem_order'
     )
     or p_src not in ('card', 'share', 'live', 'direct') then
    raise exception 'gem_balance_faq_open: ค่าไม่อยู่ในรายการที่อนุญาต' using errcode = '22023';
  end if;
  insert into analytics.gem_balance_faq as f (shop_id, day, question, src, cnt)
  values (p_shop_id, (now() at time zone 'Asia/Bangkok')::date, p_question, p_src, 1)
  on conflict (shop_id, day, question, src) do update set cnt = f.cnt + 1 where f.cnt < c_cap;
  if not found then
    raise exception 'gem_balance_faq_open: เกินเพดานของวันนี้' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function analytics.gem_balance_faq_open(uuid, text, text) from public, anon, authenticated;
grant execute on function analytics.gem_balance_faq_open(uuid, text, text) to service_role;

-- สถิติหลังบ้าน · วันเป็นเวลาไทย · คืน jsonb [{code, count}]
create or replace function analytics.gem_balance_faq_stats(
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
    raise exception 'gem_balance_faq_stats: ทุกพารามิเตอร์เป็นค่าจำเป็น' using errcode = '22023';
  end if;

  perform analytics.crm_require_owner_admin(p_shop_id);

  if p_from > p_to or (p_to - p_from) > 366 then
    raise exception 'gem_balance_faq_stats: ช่วงวันที่ไม่ถูกต้อง (สูงสุด 366 วัน)' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('code', t.question, 'count', t.cnt)
                            order by t.cnt desc, t.question), '[]'::jsonb)
    into v_result
  from (
    select question, sum(cnt) as cnt
    from analytics.gem_balance_faq
    where shop_id = p_shop_id
      and day between p_from and p_to
    group by question
  ) t;

  return v_result;
end;
$$;

revoke execute on function analytics.gem_balance_faq_stats(uuid, date, date) from public, anon, authenticated;
grant execute on function analytics.gem_balance_faq_stats(uuid, date, date) to service_role;

notify pgrst, 'reload schema';

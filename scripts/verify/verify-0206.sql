-- verify-0206.sql — ชุดทดสอบ 0206_gem_balance_faq.sql (ต้องมี 0205 อยู่แล้ว)
-- ซ้อมก่อน apply: ต่อไฟล์ 0206 + 0206 + ไฟล์นี้ เป็นไฟล์ชั่วคราวใน scratchpad แล้วรันแบบไม่ใส่ --commit
-- ทุกอย่างอยู่ใน do-block ที่จบด้วย raise ⇒ rollback เสมอ · LF

do $v0206$
declare
  v_log   text := E'\n=== verify-0206 ===\n';
  v_fail  int := 0;
  v_shop  uuid;
  v_n     int;
  v_state text;
  v_stats jsonb;
  v_args  text[];
  v_role  text;
  v_sql   text;
  v_before bigint;
  v_rows  int;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  c_ids constant text[] := array['day_best', 'day_today', 'day_months', 'day_chong', 'work_outlook', 'money_outlook', 'work_career',
    'love_partner', 'love_outlook', 'self_strength', 'self_decade', 'gem_wear', 'gem_liked', 'gem_colour', 'gem_finger', 'gem_order'];
  c_open constant text := 'select analytics.gem_balance_faq_open(%L::uuid, %L, %L)';
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  select id into v_shop from public.shop order by id limit 1;
  if v_shop is null then raise exception 'SETUP FAIL: ไม่มีแถวใน public.shop'; end if;

  select count(*) into v_n from pg_proc
   where pronamespace = 'analytics'::regnamespace and proname in ('gem_balance_faq_open', 'gem_balance_faq_stats') and pronargdefaults = 0;
  if v_n <> 2 then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T1 signature = %s (คาด 2)', v_n) || E'\n';

  select count(*) into v_n from pg_class c cross join lateral aclexplode(c.relacl) a
   where c.oid = 'analytics.gem_balance_faq'::regclass and a.grantee <> c.relowner
     and not (a.grantee = 'service_role'::regrole::oid and a.privilege_type = 'SELECT');
  if v_n <> 0 or not (select relrowsecurity from pg_class where oid = 'analytics.gem_balance_faq'::regclass) then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T2 สิทธิ์ตารางเกิน = %s (คาด 0) + RLS', v_n) || E'\n';

  select count(*) into v_n from pg_proc p cross join lateral aclexplode(p.proacl) a
   where p.pronamespace = 'analytics'::regnamespace and p.proname in ('gem_balance_faq_open', 'gem_balance_faq_stats')
     and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid);
  if v_n <> 0 then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T3 EXECUTE ของ PUBLIC/anon/authenticated = %s (คาด 0)', v_n) || E'\n';

  -- T4 ค่าที่ห้ามผ่าน → 22023
  foreach v_args slice 1 in array array[
    array['day_bad', 'direct'],
    array['', 'direct'],
    array[null, 'direct'],
    array['gem_wear', 'tiktok'],
    array['gem_wear', null],
    array['DAY_BEST', 'direct']
  ] loop
    begin
      execute format(c_open, v_shop, v_args[1], v_args[2]);
      v_state := 'ผ่าน';
    exception when others then v_state := sqlstate;
    end;
    if v_state <> '22023' then v_fail := v_fail + 1; v_log := v_log || format('T4 FAIL %s → %s', v_args, v_state) || E'\n'; end if;
  end loop;
  v_log := v_log || 'T4 ค่าผิด 6 เคส ตรวจแล้ว' || E'\n';

  -- T5 ค่าถูกต้องทั้ง 16 รหัสต้องเข้า · เรียกซ้ำ = แถวเดิม cnt เพิ่ม · day = วันไทย
  select coalesce(sum(cnt), 0) into v_before from analytics.gem_balance_faq where shop_id = v_shop and day = v_today;
  foreach v_sql in array c_ids loop
    execute format(c_open, v_shop, v_sql, 'direct');
  end loop;
  execute format(c_open, v_shop, 'gem_wear', 'direct');
  select coalesce(sum(cnt), 0) - v_before into v_n from analytics.gem_balance_faq where shop_id = v_shop and day = v_today;
  select count(*) into v_rows from analytics.gem_balance_faq where shop_id = v_shop and day = v_today and question = 'gem_wear' and src = 'direct';
  if v_n <> 17 or v_rows <> 1 then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T5 เพิ่ม %s (คาด 17) · แถว gem_wear/direct = %s (คาด 1)', v_n, v_rows) || E'\n';

  -- T5b สถิติ: sum(cnt) ตามช่วง day รวมทุกช่องทาง · วันนอกช่วงไม่นับ (ใช้ปี 2000 ไม่ชนแถวจริง)
  insert into analytics.gem_balance_faq (shop_id, day, question, src, cnt) values
    (v_shop, date '2000-01-01', 'gem_wear', 'direct', 3),
    (v_shop, date '2000-01-01', 'gem_wear', 'live', 4),
    (v_shop, date '2000-01-02', 'day_best', 'direct', 2),
    (v_shop, date '1999-12-31', 'gem_wear', 'direct', 50),
    (v_shop, date '2000-01-03', 'gem_wear', 'direct', 50);
  v_stats := analytics.gem_balance_faq_stats(v_shop, date '2000-01-01', date '2000-01-02');
  if v_stats <> '[{"code":"gem_wear","count":7},{"code":"day_best","count":2}]'::jsonb then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T5b สถิติ = %s (คาด gem_wear 7, day_best 2)', v_stats) || E'\n';

  -- T6 เพดาน 5000 ต่อ วัน/คำถาม/ช่องทาง
  update analytics.gem_balance_faq set cnt = 4999 where shop_id = v_shop and day = v_today and question = 'gem_wear' and src = 'direct';
  execute format(c_open, v_shop, 'gem_wear', 'direct');
  begin
    execute format(c_open, v_shop, 'gem_wear', 'direct');
    v_state := 'ผ่าน';
  exception when others then v_state := sqlstate;
  end;
  select cnt into v_n from analytics.gem_balance_faq where shop_id = v_shop and day = v_today and question = 'gem_wear' and src = 'direct';
  if v_state <> 'P0001' or v_n <> 5000 then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T6 เกินเพดาน → %s cnt = %s (คาด P0001, 5000)', v_state, v_n) || E'\n';
  -- ช่องทางอื่น/คำถามอื่นยังนับได้
  execute format(c_open, v_shop, 'gem_wear', 'live');
  execute format(c_open, v_shop, 'gem_order', 'direct');

  -- T7 คำถามเต็มเพดาน ปุ่ม LINE/แหวนยังนับได้
  begin
    perform analytics.gem_balance_click(v_shop, 'line', 'garnet', 'suitable', 'direct');
    v_state := 'ผ่าน';
  exception when others then v_state := sqlstate;
  end;
  if v_state <> 'ผ่าน' then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T7 คำถามเต็มเพดาน ปุ่มยังนับได้ → %s', v_state) || E'\n';

  -- T8 ปุ่มเต็มเพดาน คำถามยังนับได้
  insert into analytics.gem_balance_click (shop_id, target, gem, gem_status, src)
  select v_shop, 'ring', 'citrine', 'suitable', 'direct' from generate_series(1, 200);
  begin
    execute format(c_open, v_shop, 'day_best', 'direct');
    v_state := 'ผ่าน';
  exception when others then v_state := sqlstate;
  end;
  if v_state <> 'ผ่าน' then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T8 ปุ่มเต็มเพดาน คำถามยังนับได้ → %s', v_state) || E'\n';

  -- T9 anon/authenticated เรียกไม่ได้ แม้มี usage บน schema
  grant usage on schema analytics to anon, authenticated;
  foreach v_role in array array['anon', 'authenticated'] loop
    foreach v_sql in array array[
      format(c_open, v_shop, 'gem_wear', 'direct'),
      format('select analytics.gem_balance_faq_stats(%L::uuid, date ''2000-01-01'', date ''2000-01-02'')', v_shop),
      'select count(*) from analytics.gem_balance_faq'
    ] loop
      execute format('set local role %I', v_role);
      begin
        execute v_sql;
        v_state := 'ผ่าน';
      exception when others then v_state := sqlstate;
      end;
      reset role;
      if v_state <> '42501' then v_fail := v_fail + 1; v_log := v_log || format('T9 FAIL %s → %s', v_role, v_state) || E'\n'; end if;
    end loop;
  end loop;
  v_log := v_log || 'T9 anon/authenticated ตรวจแล้ว' || E'\n';

  raise exception '% RESULT: fail = % (rollback เสมอ)', v_log, v_fail;
end;
$v0206$;

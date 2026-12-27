-- verify-0205.sql — ชุดทดสอบ 0205_gem_balance_click.sql
-- ซ้อมก่อน apply: ต่อไฟล์ 0205 + 0205 + ไฟล์นี้ เป็นไฟล์ชั่วคราวใน scratchpad แล้วรันแบบไม่ใส่ --commit
-- ทุกอย่างอยู่ใน do-block ที่จบด้วย raise ⇒ rollback เสมอ · LF

do $v0205$
declare
  v_log   text := E'\n=== verify-0205 ===\n';
  v_fail  int := 0;
  v_shop  uuid;
  v_n     int;
  v_state text;
  v_stats jsonb;
  v_args  text[];
  v_role  text;
  v_sql   text;
  c_click constant text := 'select analytics.gem_balance_click(%L::uuid, %L, %L, %L, %L)';
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  select id into v_shop from public.shop order by id limit 1;
  if v_shop is null then raise exception 'SETUP FAIL: ไม่มีแถวใน public.shop'; end if;

  select count(*) into v_n from pg_proc
   where pronamespace = 'analytics'::regnamespace and proname in ('gem_balance_click', 'gem_balance_click_stats') and pronargdefaults = 0;
  if v_n <> 2 then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T1 signature = %s (คาด 2)', v_n) || E'\n';

  select count(*) into v_n from pg_class c cross join lateral aclexplode(c.relacl) a
   where c.oid = 'analytics.gem_balance_click'::regclass and a.grantee <> c.relowner
     and not (a.grantee = 'service_role'::regrole::oid and a.privilege_type = 'SELECT');
  if v_n <> 0 or not (select relrowsecurity from pg_class where oid = 'analytics.gem_balance_click'::regclass) then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T2 สิทธิ์ตารางเกิน = %s (คาด 0) + RLS', v_n) || E'\n';

  select count(*) into v_n from pg_proc p cross join lateral aclexplode(p.proacl) a
   where p.pronamespace = 'analytics'::regnamespace and p.proname in ('gem_balance_click', 'gem_balance_click_stats')
     and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid);
  if v_n <> 0 then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T3 EXECUTE ของ PUBLIC/anon/authenticated = %s (คาด 0)', v_n) || E'\n';

  -- T4 ค่าที่ห้ามผ่าน → 22023
  foreach v_args slice 1 in array array[
    array['buy', 'garnet', 'suitable', 'direct'],
    array['line', 'ruby', 'suitable', 'direct'],
    array['line', 'garnet', 'bad', 'direct'],
    array['line', 'garnet', 'suitable', 'tiktok'],
    array['line', '', 'suitable', 'direct'],
    array['line', null, 'suitable', 'direct']
  ] loop
    begin
      execute format(c_click, v_shop, v_args[1], v_args[2], v_args[3], v_args[4]);
      v_state := 'ผ่าน';
    exception when others then v_state := sqlstate;
    end;
    if v_state <> '22023' then v_fail := v_fail + 1; v_log := v_log || format('T4 FAIL %s → %s', v_args, v_state) || E'\n'; end if;
  end loop;
  v_log := v_log || 'T4 ค่าผิด 6 เคส ตรวจแล้ว' || E'\n';

  -- T5 ค่าถูกต้องต้องเข้า + สถิตินับตรง (ย้อนไปปี 2000 ไม่ชนแถวจริง)
  execute format(c_click, v_shop, 'line', 'garnet', 'not_recommended', 'live');
  execute format(c_click, v_shop, 'line', 'garnet', 'not_recommended', 'direct');
  execute format(c_click, v_shop, 'ring', 'blue_topaz', 'recommended', 'direct');
  update analytics.gem_balance_click set created_at = timestamptz '2000-01-01 12:00+07' where shop_id = v_shop and created_at = now(); -- เฉพาะแถวของเทสต์นี้
  v_stats := analytics.gem_balance_click_stats(v_shop, date '2000-01-01', date '2000-01-01');
  if v_stats <> '[{"gem":"garnet","count":2,"status":"not_recommended","target":"line"},{"gem":"blue_topaz","count":1,"status":"recommended","target":"ring"}]'::jsonb then
    v_fail := v_fail + 1;
  end if;
  v_log := v_log || format('T5 สถิติ = %s', v_stats) || E'\n';

  -- T6 เพดาน 200 ครั้ง / 10 นาที
  insert into analytics.gem_balance_click (shop_id, target, gem, gem_status, src)
  select v_shop, 'ring', 'citrine', 'suitable', 'direct' from generate_series(1, 200);
  begin
    execute format(c_click, v_shop, 'line', 'garnet', 'suitable', 'direct');
    v_state := 'ผ่าน';
  exception when others then v_state := sqlstate;
  end;
  if v_state <> 'P0001' then v_fail := v_fail + 1; end if;
  v_log := v_log || format('T6 ครั้งที่ 201 → %s (คาด P0001)', v_state) || E'\n';

  -- T7 anon/authenticated เรียกไม่ได้ แม้มี usage บน schema
  grant usage on schema analytics to anon, authenticated;
  foreach v_role in array array['anon', 'authenticated'] loop
    foreach v_sql in array array[
      format(c_click, v_shop, 'line', 'garnet', 'suitable', 'direct'),
      format('select analytics.gem_balance_click_stats(%L::uuid, date ''2000-01-01'', date ''2000-01-02'')', v_shop),
      'select count(*) from analytics.gem_balance_click'
    ] loop
      execute format('set local role %I', v_role);
      begin
        execute v_sql;
        v_state := 'ผ่าน';
      exception when others then v_state := sqlstate;
      end;
      reset role;
      if v_state <> '42501' then v_fail := v_fail + 1; v_log := v_log || format('T7 FAIL %s → %s', v_role, v_state) || E'\n'; end if;
    end loop;
  end loop;
  v_log := v_log || 'T7 anon/authenticated ตรวจแล้ว' || E'\n';

  raise exception '% RESULT: fail = % (rollback เสมอ)', v_log, v_fail;
end;
$v0205$;

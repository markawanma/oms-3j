-- verify-0202.sql — ชุดทดสอบ 0202_gem_balance.sql
-- หลัง apply: node scripts/run-sql.mjs scripts/verify/verify-0202.sql
-- ซ้อมก่อน apply: ต่อไฟล์ 0202 + 0202 (พิสูจน์รันซ้ำได้) + ไฟล์นี้ เป็นไฟล์ชั่วคราวใน scratchpad แล้วรันแบบไม่ใส่ --commit
-- ทุกอย่างอยู่ใน do-block ที่จบด้วย raise ⇒ rollback เสมอ (ไม่เหลือแถวทดสอบ)
-- ข้อมูลสถิติใช้ปี 2000 เพื่อไม่ชนแถวจริง · LF

do $v0202$
declare
  v_log   text := E'\n=== verify-0202 ===\n';
  v_fail  int := 0;
  v_ok    boolean;
  v_shop  uuid;
  v_n     int;
  v_n2    int;
  v_state text;
  v_stats jsonb;
  v_case  record;
  v_role  text;
  v_sql   text;
  c_submit constant text := 'select analytics.gem_balance_submit(%L::uuid, %L, %L, %L, %L, %L::text[], %L::text[], %L, %L::boolean)';
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  select id into v_shop from public.shop order by id limit 1;
  if v_shop is null then raise exception 'SETUP FAIL: ไม่มีแถวใน public.shop'; end if;

  -- T1 signature เดียว ไม่มี default
  select count(*), coalesce(sum(pronargdefaults), 0) into v_n, v_n2 from pg_proc
   where pronamespace = 'analytics'::regnamespace and proname in ('gem_balance_submit', 'gem_balance_stats');
  v_ok := v_n = 2 and v_n2 = 0;
  v_log := v_log || format('T1 %s signature = %s (คาด 2), default = %s', case when v_ok then 'PASS' else 'FAIL' end, v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T2 ACL ตาราง (aclexplode เห็น MAINTAIN): นอกจากเจ้าของ มีแค่ service_role SELECT
  select count(*) into v_n from pg_class c cross join lateral aclexplode(c.relacl) a
   where c.oid = 'analytics.gem_balance_result'::regclass and a.grantee <> c.relowner
     and not (a.privilege_type = 'SELECT' and a.grantee = 'service_role'::regrole);
  v_ok := v_n = 0 and has_table_privilege('service_role', 'analytics.gem_balance_result', 'select');
  v_log := v_log || format('T2 %s สิทธิ์ตารางส่วนเกิน = %s', case when v_ok then 'PASS' else 'FAIL' end, v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T3 RLS + policy
  select count(*) into v_n from pg_policy where polrelid = 'analytics.gem_balance_result'::regclass;
  v_ok := v_n = 1 and (select relrowsecurity from pg_class where oid = 'analytics.gem_balance_result'::regclass);
  v_log := v_log || format('T3 %s RLS เปิด + policy', case when v_ok then 'PASS' else 'FAIL' end) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T4 X10: ACL ฟังก์ชัน
  select count(*) into v_n from pg_proc p cross join lateral aclexplode(p.proacl) a
   where p.pronamespace = 'analytics'::regnamespace and p.proname in ('gem_balance_submit', 'gem_balance_stats')
     and a.grantee in (0, 'anon'::regrole::oid, 'authenticated'::regrole::oid);
  v_ok := v_n = 0;
  v_log := v_log || format('T4 %s EXECUTE ของ PUBLIC/anon/authenticated = %s', case when v_ok then 'PASS' else 'FAIL' end, v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T5 X10: ยิงจริงในวันที่กำแพง schema หลุด (rollback ท้ายบล็อก)
  grant usage on schema analytics to anon, authenticated;
  foreach v_role in array array['anon', 'authenticated'] loop
    foreach v_sql in array array[
      format(c_submit, v_shop, 'gb-0.5', 'balance', 'wood', 'weak', '{peridot}', '{peridot}', 'direct', false),
      format('select analytics.gem_balance_stats(%L::uuid, date ''2000-01-01'', date ''2000-01-02'', false)', v_shop),
      'select count(*) from analytics.gem_balance_result'
    ] loop
      v_state := 'ผ่านได้';
      begin
        execute format('set local role %I', v_role);
        execute v_sql;
      exception when others then v_state := sqlstate; end;
      reset role;
      v_ok := v_state = '42501';
      v_log := v_log || format('T5 %s %s -> %s', case when v_ok then 'PASS' else 'FAIL' end, v_role, v_state) || E'\n';
      if not v_ok then v_fail := v_fail + 1; end if;
    end loop;
  end loop;
  revoke usage on schema analytics from anon, authenticated;

  -- T6 ต้องไม่พัง: ค่าถูกต้องเขียนได้ (เสมอ 1 ชนิด และครบ 6)
  begin
    execute format(c_submit, v_shop, 'gb-0.5', 'wealth', 'wood', 'weak', '{peridot,blue_topaz}', '{blue_topaz}', 'card', false);
    execute format(c_submit, v_shop, 'gb-0.5', 'balance', 'fire', 'balanced',
      '{peridot,garnet,amethyst,citrine,white_topaz,blue_topaz}', '{peridot,garnet,amethyst,citrine,white_topaz,blue_topaz}', 'direct', true);
    v_log := v_log || E'T6 PASS เขียนผลถูกต้องได้\n';
  exception when others then
    v_log := v_log || format('T6 FAIL %s %s', sqlstate, sqlerrm) || E'\n'; v_fail := v_fail + 1;
  end;

  -- T7 X5/X8: ค่าผิดต้องถูก RPC ปฏิเสธ 22023
  for v_case in
    select * from (values
      ('engine', 'x', 'balance', 'wood', 'weak', '{peridot}', '{peridot}', 'direct', 'false'),
      ('goal', 'gb-0.5', '__proto__', 'wood', 'weak', '{peridot}', '{peridot}', 'direct', 'false'),
      ('dm', 'gb-0.5', 'balance', 'air', 'weak', '{peridot}', '{peridot}', 'direct', 'false'),
      ('level', 'gb-0.5', 'balance', 'wood', 'mid', '{peridot}', '{peridot}', 'direct', 'false'),
      ('src', 'gb-0.5', 'balance', 'wood', 'weak', '{peridot}', '{peridot}', 'ads', 'false'),
      ('natal ว่าง', 'gb-0.5', 'balance', 'wood', 'weak', '{}', '{peridot}', 'direct', 'false'),
      ('goal_top ว่าง', 'gb-0.5', 'balance', 'wood', 'weak', '{peridot}', '{}', 'direct', 'false'),
      ('7 ชนิด', 'gb-0.5', 'balance', 'wood', 'weak', '{peridot,garnet,amethyst,citrine,white_topaz,blue_topaz,peridot}', '{peridot}', 'direct', 'false'),
      ('ซ้ำ', 'gb-0.5', 'balance', 'wood', 'weak', '{peridot,peridot}', '{peridot}', 'direct', 'false'),
      ('null ใน array', 'gb-0.5', 'balance', 'wood', 'weak', '{peridot,NULL}', '{peridot}', 'direct', 'false'),
      ('รหัสแปลก', 'gb-0.5', 'balance', 'wood', 'weak', '{peridot}', '{ruby}', 'direct', 'false'),
      ('2 มิติ', 'gb-0.5', 'balance', 'wood', 'weak', '{{peridot},{garnet}}', '{peridot}', 'direct', 'false'),
      ('null dm', 'gb-0.5', 'balance', null, 'weak', '{peridot}', '{peridot}', 'direct', 'false'),
      ('null repeat', 'gb-0.5', 'balance', 'wood', 'weak', '{peridot}', '{peridot}', 'direct', null)
    ) t(name, ver, goal, dm, lvl, natal, gtop, src, rep)
  loop
    v_state := 'ผ่านได้';
    begin
      execute format(c_submit, v_shop, v_case.ver, v_case.goal, v_case.dm, v_case.lvl, v_case.natal, v_case.gtop, v_case.src, v_case.rep);
    exception when others then v_state := sqlstate; end;
    v_ok := v_state = '22023';
    v_log := v_log || format('T7 %s ปฏิเสธ %s -> %s', case when v_ok then 'PASS' else 'FAIL' end, v_case.name, v_state) || E'\n';
    if not v_ok then v_fail := v_fail + 1; end if;
  end loop;

  -- T8 X8: CHECK กันแม้เขียนตรงด้วยเจ้าของตาราง
  foreach v_sql in array array['{}', '{peridot,NULL}', '{ruby}'] loop
    v_state := 'ผ่านได้';
    begin
      insert into analytics.gem_balance_result (shop_id, engine_version, goal, dm_element, strength_level, natal_top, goal_top, src)
      values (v_shop, 'gb-0.5', 'balance', 'wood', 'weak', v_sql::text[], '{peridot}', 'direct');
    exception when others then v_state := sqlstate; end;
    v_ok := v_state = '23514';
    v_log := v_log || format('T8 %s CHECK %s -> %s', case when v_ok then 'PASS' else 'FAIL' end, v_sql, v_state) || E'\n';
    if not v_ok then v_fail := v_fail + 1; end if;
  end loop;

  -- T9 สถิติ (ปี 2000): เสมอครบ 6 · ธาตุเดียว · เสมอข้ามธาตุ · ทำซ้ำ · ขอบวันเวลาไทย
  insert into analytics.gem_balance_result
    (shop_id, created_at, engine_version, goal, dm_element, strength_level, natal_top, goal_top, src, is_repeat)
  values
    (v_shop, '2000-01-01 03:00+00', 'gb-0.5', 'balance', 'wood', 'weak', '{garnet,amethyst}', '{garnet,amethyst}', 'card', false),
    (v_shop, '2000-01-01 03:00+00', 'gb-0.5', 'focus', 'wood', 'weak', '{peridot,blue_topaz}', '{blue_topaz}', 'live', false),
    (v_shop, '2000-01-01 17:30+00', 'gb-0.5', 'balance', 'fire', 'balanced',
     '{peridot,garnet,amethyst,citrine,white_topaz,blue_topaz}', '{peridot,garnet,amethyst,citrine,white_topaz,blue_topaz}', 'direct', false),
    (v_shop, '2000-01-01 03:00+00', 'gb-0.5', 'balance', 'metal', 'strong', '{citrine}', '{citrine}', 'share', true);

  v_stats := analytics.gem_balance_stats(v_shop, '2000-01-01', '2000-01-02', false);
  v_ok := (v_stats ->> 'respondents') = '3' and (v_stats ->> 'all_tied') = '1'
    and jsonb_array_length(v_stats -> 'gems') = 4
    and v_stats -> 'elements' = '[{"code":"fire","count":1}]'::jsonb
    and v_stats -> 'goal_all_tied' = '[{"code":"balance","count":1}]'::jsonb
    and jsonb_array_length(v_stats -> 'goal_gems') = 3
    and v_stats -> 'daily' = '[{"code":"2000-01-01","count":2},{"code":"2000-01-02","count":1}]'::jsonb;
  v_log := v_log || format('T9 %s สถิติ %s', case when v_ok then 'PASS' else 'FAIL' end, v_stats) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  v_stats := analytics.gem_balance_stats(v_shop, '2000-01-01', '2000-01-02', true);
  v_ok := (v_stats ->> 'respondents') = '4';
  v_log := v_log || format('T9b %s รวมทำซ้ำ = %s (คาด 4)', case when v_ok then 'PASS' else 'FAIL' end, v_stats ->> 'respondents') || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T10 ช่วงวันที่ผิด
  foreach v_sql in array array['''2000-01-02'', ''2000-01-01''', '''2000-01-01'', ''2001-01-03'''] loop
    v_state := 'ผ่านได้';
    begin
      execute format('select analytics.gem_balance_stats(%L::uuid, %s, false)', v_shop, v_sql);
    exception when others then v_state := sqlstate; end;
    v_ok := v_state = '22023';
    v_log := v_log || format('T10 %s ช่วง %s -> %s', case when v_ok then 'PASS' else 'FAIL' end, v_sql, v_state) || E'\n';
    if not v_ok then v_fail := v_fail + 1; end if;
  end loop;

  -- T10b X11: ผู้ใช้ที่ login แต่ไม่ใช่ owner/admin ถูกด่านในฟังก์ชันปฏิเสธ (ยังไม่เปลี่ยน DB role)
  perform set_config('request.jwt.claims', format('{"role":"authenticated","sub":"%s"}', gen_random_uuid()), true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  v_state := 'ผ่านได้';
  begin
    perform analytics.gem_balance_stats(v_shop, '2000-01-01', '2000-01-02', false);
  exception when others then v_state := sqlstate || ' ' || sqlerrm; end;
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('request.jwt.claim.role', '', true);
  v_ok := v_state like '42501 %owner/admin%';
  v_log := v_log || format('T10b %s non-admin -> %s', case when v_ok then 'PASS' else 'FAIL' end, v_state) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T11 X9: เพดาน 100/10 นาที (นับรวมแถวจริงที่อยู่ในหน้าต่าง)
  v_state := 'ไม่ตัด';
  begin
    for i in 1..101 loop
      execute format(c_submit, v_shop, 'gb-0.5', 'balance', 'wood', 'weak', '{peridot}', '{peridot}', 'direct', false);
    end loop;
  exception when others then v_state := sqlstate; end;
  -- subtransaction ของ loop ถูก rollback แล้ว จึงยิงซ้ำโดยเติมแถวให้ครบ 100 ตรงๆ
  insert into analytics.gem_balance_result (shop_id, engine_version, goal, dm_element, strength_level, natal_top, goal_top, src)
  select v_shop, 'gb-0.5', 'balance', 'wood', 'weak', '{peridot}', '{peridot}', 'direct'
    from generate_series(1, 100 - (select count(*)::int from analytics.gem_balance_result
                                    where shop_id = v_shop and created_at > now() - interval '10 minutes'));
  v_n2 := 0;
  begin
    execute format(c_submit, v_shop, 'gb-0.5', 'balance', 'wood', 'weak', '{peridot}', '{peridot}', 'direct', false);
    v_n2 := 1;
  exception when sqlstate 'P0001' then null; end;
  v_ok := v_state = 'P0001' and v_n2 = 0;
  v_log := v_log || format('T11 %s เพดาน -> %s', case when v_ok then 'PASS' else 'FAIL' end, v_state) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T12b เรื่องความรักเขียนได้ (ลบแถวเพดานของ T11 ก่อน · ทั้งบล็อกถูก rollback)
  delete from analytics.gem_balance_result where shop_id = v_shop and created_at > now() - interval '10 minutes';
  v_state := 'ผ่าน';
  begin
    execute format(c_submit, v_shop, 'gb-0.5', 'love', 'wood', 'weak', '{peridot}', '{peridot}', 'direct', false);
  exception when others then v_state := sqlstate || ' ' || sqlerrm; end;
  v_ok := v_state = 'ผ่าน';
  v_log := v_log || format('T12b %s goal love -> %s', case when v_ok then 'PASS' else 'FAIL' end, v_state) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T12 สะกด + ต้องไม่พัง: แถวอื่นของ lookup คงเดิม
  select count(*) into v_n from analytics.gem_quiz_stone
   where (code, label_th) in (('blue_topaz', 'บลูโทแพซ'), ('garnet', 'โกเมน'), ('amethyst', 'อเมทิสต์'), ('citrine', 'ซิทริน'), ('peridot', 'เพริดอต'));
  select count(*) into v_n2 from analytics.gem_quiz_stone where label_th like '%โทพาส%' or label_th = 'เพอริดอท';
  v_ok := v_n = 5 and v_n2 = 0;
  v_log := v_log || format('T12 %s label ตรง %s/5 · สะกดเก่าเหลือ %s', case when v_ok then 'PASS' else 'FAIL' end, v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T13 ต้องไม่พัง: สถิติเกมเร็วยังใช้ได้และเหลือ 5 พลอย
  v_stats := analytics.gem_quiz_stats(v_shop, '2000-01-01', '2000-01-02', false);
  v_ok := jsonb_array_length(v_stats -> 'liked') = 5 and position('บลูโทแพซ' in (v_stats -> 'liked')::text) > 0;
  v_log := v_log || format('T13 %s gem_quiz_stats', case when v_ok then 'PASS' else 'FAIL' end) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  v_log := v_log || format('=== สรุป FAIL=%s ===', v_fail);
  raise exception '%', v_log;
end;
$v0202$;

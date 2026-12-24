-- verify-0204.sql — ชุดทดสอบ 0204_oem_web_estimate.sql
-- รัน: node scripts/run-sql.mjs scripts/verify/verify-0204.sql   (ห้ามใส่ --commit — ผลออกทาง error message แล้ว rollback เสมอ)
-- ซ้อมก่อน apply: ไฟล์ชั่วคราวนอกรีโป = (snapshot md5 ลง temp table _v204_base) + 0204 + ไฟล์นี้
-- ใช้ร้านปลอม + เรต/ราคา/margin ปลอมทั้งหมด (สร้างในทรานแซกชันแล้ว rollback) — ไม่แตะและไม่พิมพ์ตัวเลขของร้านจริง

do $v0204$
declare
  v_log   text := E'\n=== verify-0204 ===\n';
  v_fail  int := 0;
  v_shop  uuid;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_ip    text := repeat('a', 64);
  v_item  jsonb := jsonb_build_object('kind','แหวน','metal','silver','qty',100,'weightG',5,'polish','เรียบ','plating',null,'gemTier',null,'gemCount',0);
  v_brass jsonb;
  v_contact jsonb := jsonb_build_object('name','ทดสอบ','phone','000-000-0000','lineId',null,'email',null,'detail',E'บรรทัด1\nบรรทัด2');
  v_r     jsonb;
  v_r2    jsonb;
  v_bad   jsonb;
  v_key   uuid := gen_random_uuid();
  v_id    uuid;
  v_total numeric;
  v_raw   numeric;
  v_n     int;
  v_n2    int;
  v_txt   text;
  v_i     int;
  v_path  text;
  v_role  text;
  v_sig   text;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  v_brass := v_item || '{"metal":"brass"}';

  -- ---------- fixture ----------
  insert into public.shop (name) values ('verify-0204') returning id into v_shop;
  insert into analytics.oem_cost_rate (shop_id, rate_key, scope, effective_from, value)
  select v_shop, d.rate_key, coalesce(o.scope_value, '-'), v_today - 60,
         case when d.input_unit = 'pct' then 0.01
              when d.input_unit = 'hours_per_day' then 8
              when d.input_unit = 'thb_per_day' then 100
              when d.input_unit in ('pieces_per_day', 'pieces_per_hour', 'pieces_per_batch', 'seeds_per_hour') then 50
              when d.rate_key = 'moq_pieces' then 10
              else 1 end
    from analytics.oem_rate_def d
    left join analytics.oem_rate_scope_option o on o.rate_key = d.rate_key;
  insert into analytics.oem_setting (shop_id, min_job_value_thb, nre_max_share_pct) values (v_shop, 100, 0.9);
  insert into analytics.oem_metal_price (shop_id, metal, as_of_date, price_thb_per_gram) values
    (v_shop, 'silver', v_today, 30), (v_shop, 'brass', v_today, 0.3);

  -- T1 ค่าเริ่มต้น = ปิดโชว์ราคา
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  if v_r ->> 'status' = 'ok' and v_r #>> '{items,0,estimate_thb}' is null and v_r ->> 'total_thb' is null then v_log := v_log || E'T1 PASS ปิดอยู่ = ไม่มีราคา\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T1 FAIL %s\n', v_r); end if;

  -- T2 เปิดแล้วได้ราคา · ปัดขึ้นไม่เกิน 5% · ยอดรวม = ผลบวก · ไม่มี key อื่นหลุด
  perform analytics.oem_setting_set_web(v_shop, 0.4, true);
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item, v_brass));
  v_raw := (analytics.oem_price_calc(v_shop, jsonb_build_object('metal','silver','item_kind','แหวน','qty',100,'weight_g',5,'polish_tier','เรียบ',
             'gem_count',0,'margin_pct',0.4,'is_new_design',true)) #>> '{breakdown,quote_total}')::numeric;
  v_total := (v_r #>> '{items,0,estimate_thb}')::numeric;
  if v_total >= v_raw and v_total <= v_raw * 1.05
     and (v_r ->> 'total_thb')::numeric = v_total + (v_r #>> '{items,1,estimate_thb}')::numeric
     and (select string_agg(k, ',' order by k) from jsonb_object_keys(v_r) k) = 'items,status,total_thb'
     and (select string_agg(k, ',' order by k) from jsonb_object_keys(v_r #> '{items,0}') k) = 'estimate_thb'
  then v_log := v_log || E'T2 PASS ได้ราคา ปัด+ผลบวกถูก ไม่มี field ภายใน\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T2 FAIL %s\n', v_r); end if;

  -- T3 ขอบการปัด
  select string_agg(analytics.oem_web_round_up(x)::float8::text, ',' order by ord) into v_txt
    from unnest(array[9999.99, 10000, 10000.01, 99999, 100000, 100001, 7]::numeric[]) with ordinality u(x, ord);
  if v_txt = '10000,10000,10500,100000,100000,105000,7' and analytics.oem_web_round_up('NaN') is null
     and analytics.oem_web_round_up('Infinity') is null and analytics.oem_web_round_up(0) is null
  then v_log := v_log || E'T3 PASS ปัดขึ้น\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T3 FAIL %s\n', v_txt); end if;

  -- T4 ความสดของราคา: เงิน 7 ผ่าน / 8 ตก · ทองเหลือง 30 ผ่าน / 31 ตก · อนาคตล้วน/ไม่มีแถว (มี silver_spot) = ตก
  insert into analytics.shop_setting (shop_id, silver_spot_thb_per_gram, silver_spot_updated_at) values (v_shop, 30, now());
  v_txt := '';
  foreach v_i in array array[7, 8, 30, 31, -1] loop
    delete from analytics.oem_metal_price where shop_id = v_shop;
    insert into analytics.oem_metal_price (shop_id, metal, as_of_date, price_thb_per_gram) values
      (v_shop, 'silver', v_today - v_i, 30), (v_shop, 'brass', v_today - v_i, 0.3);
    v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
    v_r2 := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_brass));
    v_txt := v_txt || v_i || ':' || (v_r ->> 'total_thb' is not null)::int || (v_r2 ->> 'total_thb' is not null)::int || ' ';
  end loop;
  delete from analytics.oem_metal_price where shop_id = v_shop;
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  v_txt := v_txt || 'none:' || (v_r ->> 'total_thb' is not null)::int;
  if v_txt = '7:11 8:01 30:01 31:00 -1:00 none:0' then v_log := v_log || E'T4 PASS ราคาเก่า/fallback ไม่โชว์\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T4 FAIL %s\n', v_txt); end if;
  insert into analytics.oem_metal_price (shop_id, metal, as_of_date, price_thb_per_gram) values
    (v_shop, 'silver', v_today, 30), (v_shop, 'brass', v_today, 0.3);

  -- T5 floors: MOQ · job value · margin ต่ำกว่า floor · แบบหนึ่งไม่ได้ราคา = ยอดรวม null
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item, v_item || '{"qty":9}'));
  update analytics.oem_setting set min_job_value_thb = 99999999 where shop_id = v_shop;
  v_r2 := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  update analytics.oem_setting set min_job_value_thb = 100 where shop_id = v_shop;
  perform analytics.oem_setting_set_web(v_shop, 0.1, true);
  v_bad := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  perform analytics.oem_setting_set_web(v_shop, null, true);
  if v_r #>> '{items,0,estimate_thb}' is not null and v_r #>> '{items,1,estimate_thb}' is null and v_r ->> 'total_thb' is null
     and v_r2 ->> 'total_thb' is null and v_bad ->> 'total_thb' is null
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item)) ->> 'total_thb' is not null
  then v_log := v_log || E'T5 PASS floors + margin null = ใช้ target\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T5 FAIL %s %s %s\n', v_r, v_r2, v_bad); end if;

  -- T6 input ต้องถูกปฏิเสธ (ล้างถัง rate limit ก่อนไม่ให้ชนเพดาน)
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_n := 0; v_txt := '';
  for v_bad in
    select v_item || p::jsonb from unnest(array[
      '{"metal":"gold"}', '{"metal":"silver999"}', '{"metal":"product"}', '{"productId":"x"}', '{"marginPct":0}', '{"margin_pct":0}',
      '{"asOfDate":"2020-01-01"}', '{"override":1}', '{"qty":0}', '{"qty":-1}', '{"qty":10001}', '{"qty":1.5}', '{"qty":"10"}',
      '{"qty":1e400}', '{"weightG":0}', '{"weightG":-1}', '{"weightG":true}', '{"weightG":""}', '{"weightG":"null"}', '{"weightG":{}}', '{"weightG":"5"}', '{"weightG":"NaN"}', '{"weightG":500.01}', '{"weightG":1.234}',
      '{"gemCount":1}', '{"gemTier":"เล็ก"}', '{"gemTier":"เล็ก","gemCount":201}', '{"kind":"เข็มกลัด"}', '{"polish":null}',
      '{"plating":"เงิน"}']) p
    union all select '[]'::jsonb union all select '"x"'::jsonb
  loop
    v_r := analytics.oem_web_estimate(v_shop, repeat('b', 64), jsonb_build_array(v_bad));
    if v_r ->> 'status' <> 'invalid' then v_n := v_n + 1; v_txt := v_txt || v_bad::text || ' '; end if;
    delete from analytics.worker_rate_limit where key like 'oemw:%';
  end loop;
  if analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item,v_item,v_item,v_item,v_item,v_item)) ->> 'status' <> 'invalid'
     or analytics.oem_web_estimate(v_shop, v_ip, '[]') ->> 'status' <> 'invalid'
     or analytics.oem_web_estimate(v_shop, v_ip, null) ->> 'status' <> 'invalid' then v_n := v_n + 1; v_txt := v_txt || 'count '; end if;
  if analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item - 'weightG')) ->> 'status' <> 'invalid' then v_n := v_n + 1; v_txt := v_txt || 'no-weight-key '; end if;
  if v_n = 0 then v_log := v_log || E'T6 PASS input ผิดถูกปฏิเสธครบ\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T6 FAIL หลุด: %s\n', v_txt); end if;

  -- T6b ไม่ทราบน้ำหนัก: แบบนั้น = null · แบบอื่นยังได้ราคา · ยอดรวม null · submit ยังบันทึกได้
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item, v_item || '{"weightG":null}'));
  v_r2 := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_item || '{"weightG":null}'));
  select (items #> '{0,weightG}')::text || ' ' || coalesce(shown_total::text, '-') || ' ' || price_note into v_txt
    from analytics.oem_web_request where id = (v_r2 ->> 'id')::uuid;
  if v_r ->> 'status' = 'ok' and v_r #>> '{items,0,estimate_thb}' is not null and v_r #>> '{items,1,estimate_thb}' is null
     and v_r ->> 'total_thb' is null and v_r2 ->> 'status' = 'ok' and v_r2 ->> 'total_thb' is null and v_txt = 'null - 1:no_weight'
  then v_log := v_log || E'T6b PASS ไม่ทราบน้ำหนัก\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T6b FAIL %s %s %s\n', v_r, v_r2 ->> 'status', v_txt); end if;
  delete from analytics.oem_web_request where shop_id = v_shop;

  -- T6c ต่างหู: qty = คู่ → คิด qty*2 ชิ้น · เพดาน 5,000 คู่ · เก็บตามที่กรอก
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_bad := v_item || '{"kind":"ต่างหู","qty":50,"gemTier":"เล็ก","gemCount":3}';
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad));
  v_raw := (analytics.oem_price_calc(v_shop, jsonb_build_object('metal','silver','item_kind','ต่างหู','qty',100,'weight_g',5,'polish_tier','เรียบ',
             'gem_tier','เล็ก','gem_count',3,'margin_pct',coalesce((select web_margin_pct from analytics.oem_setting where shop_id = v_shop), 0.30),
             'is_new_design',true)) #>> '{breakdown,quote_total}')::numeric;
  v_r2 := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_bad));
  select items #>> '{0,qty}' into v_txt from analytics.oem_web_request where id = (v_r2 ->> 'id')::uuid;
  if (v_r #>> '{items,0,estimate_thb}')::numeric = analytics.oem_web_round_up(v_raw) and v_txt = '50'
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad || '{"qty":5000}')) ->> 'status' = 'ok'
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad || '{"qty":5001}')) ->> 'status' = 'invalid'
     -- MOQ ปลอม = 10 ชิ้น: ต่างหู 5 คู่ผ่าน แหวน 5 วงไม่ผ่าน
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad || '{"qty":5}')) ->> 'total_thb' is not null
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item || '{"qty":5}')) ->> 'total_thb' is null
  then v_log := v_log || E'T6c PASS ต่างหูเป็นคู่\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T6c FAIL %s qty=%s\n', v_r ->> 'status', v_txt); end if;
  delete from analytics.oem_web_request where shop_id = v_shop;

  -- T7 rate limit ประเมินราคา: 30/IP · IP ที่เกินไม่กินโควตาร้าน · ร้าน 600 · คืนสถานะ ไม่ raise
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  for v_i in 1..30 loop v_r := analytics.oem_web_estimate(v_shop, v_ip, '[]'); end loop;
  v_r2 := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  perform analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  select hits into v_n from analytics.worker_rate_limit where key = 'oemw:p:s:' || v_shop;
  update analytics.worker_rate_limit set hits = 600 where key = 'oemw:p:s:' || v_shop;
  v_bad := analytics.oem_web_estimate(v_shop, repeat('c', 64), jsonb_build_array(v_item));
  if v_r ->> 'status' = 'invalid' and v_r2 = '{"status":"rate_limited"}'::jsonb and v_n = 30 and v_bad ->> 'status' = 'rate_limited'
  then v_log := v_log || E'T7 PASS rate limit price\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T7 FAIL %s %s shop=%s %s\n', v_r, v_r2, v_n, v_bad); end if;

  -- T8 submit: บันทึก + ราคาคิดใหม่ฝั่ง DB · กดซ้ำ = 1 แถว ยอดเดิมแม้ราคาเปลี่ยน
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_r := analytics.oem_web_request_submit(v_shop, v_key, v_ip, v_contact, jsonb_build_array(v_item));
  v_id := (v_r ->> 'id')::uuid;
  update analytics.oem_metal_price set price_thb_per_gram = price_thb_per_gram * 2 where shop_id = v_shop;
  v_r2 := analytics.oem_web_request_submit(v_shop, v_key, v_ip, v_contact, jsonb_build_array(v_item));
  select count(*) into v_n from analytics.oem_web_request where shop_id = v_shop;
  if v_r ->> 'status' = 'ok' and (v_r ->> 'duplicate')::boolean = false and (v_r2 ->> 'duplicate')::boolean
     and v_n = 1 and v_r ->> 'total_thb' is not null and v_r2 ->> 'total_thb' = v_r ->> 'total_thb' and v_r2 ->> 'id' = v_id::text
  then v_log := v_log || E'T8 PASS idempotent\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T8 FAIL n=%s %s %s\n', v_n, v_r ->> 'status', v_r2 ->> 'status'); end if;

  -- T9 ข้อมูลติดต่อผิด = invalid ไม่มีแถวเพิ่ม
  v_n2 := 0; v_txt := '';
  for v_bad in select v_contact || p::jsonb from unnest(array[
    '{"name":""}', '{"name":null}', '{"name":"a\nb"}', '{"name":"a\u200bb"}', '{"phone":null}', '{"phone":"abc"}',
    '{"lineId":"a b"}', '{"email":"x"}', '{"email":"a@b.co,c@d.co"}', '{"shown_total":1}', '{"name":1}']) p
  loop
    delete from analytics.worker_rate_limit where key like 'oemw:%';
    v_r := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_bad, jsonb_build_array(v_item));
    if v_r ->> 'status' <> 'invalid' then v_n2 := v_n2 + 1; v_txt := v_txt || v_bad::text || ' '; end if;
  end loop;
  select count(*) into v_n from analytics.oem_web_request where shop_id = v_shop;
  if v_n2 = 0 and v_n = 1 then v_log := v_log || E'T9 PASS contact ผิดถูกปฏิเสธ\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T9 FAIL n=%s %s\n', v_n, v_txt); end if;

  -- T10 rate limit submit 5/IP (กดซ้ำ key เดิมยังได้) · 60/ร้าน
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  for v_i in 1..5 loop perform analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_item)); end loop;
  v_r := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_item));
  v_r2 := analytics.oem_web_request_submit(v_shop, v_key, v_ip, v_contact, jsonb_build_array(v_item));
  update analytics.worker_rate_limit set hits = 60 where key = 'oemw:s:s:' || v_shop;
  v_bad := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), repeat('d', 64), v_contact, jsonb_build_array(v_item));
  select count(*) into v_n from analytics.oem_web_request where shop_id = v_shop;
  if v_r = '{"status":"rate_limited"}'::jsonb and v_r2 ->> 'status' = 'ok' and v_bad ->> 'status' = 'rate_limited' and v_n = 6
  then v_log := v_log || E'T10 PASS rate limit submit\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T10 FAIL n=%s %s %s\n', v_n, v_r, v_bad); end if;

  -- T11 mark: path ต้องอยู่ใต้ request นั้น · รูปเขียนได้ครั้งเดียว · sent ไม่ถูกถอย
  v_path := v_shop || '/' || v_id || '/1.jpg';
  v_n2 := 0;
  begin perform analytics.oem_web_request_mark(v_shop, v_id, null, jsonb_build_array(v_shop || '/x/1.jpg')); v_n2 := v_n2 + 1; exception when others then null; end;
  begin perform analytics.oem_web_request_mark(v_shop, v_id, 'pending', null); v_n2 := v_n2 + 1; exception when others then null; end;
  perform analytics.oem_web_request_mark(v_shop, v_id, 'sent', jsonb_build_array(v_path));
  perform analytics.oem_web_request_mark(v_shop, v_id, 'failed', jsonb_build_array(v_shop || '/' || v_id || '/2.jpg'));
  select email_status || ' ' || photos::text into v_txt from analytics.oem_web_request where id = v_id;
  if v_n2 = 0 and v_txt = 'sent ["' || v_path || '"]' then v_log := v_log || E'T11 PASS mark\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T11 FAIL %s %s\n', v_n2, v_txt); end if;

  -- T12 update: สถานะ · ใบของร้านอื่น/ร้านอื่นแก้ไม่ได้ · role staff ที่ไม่ใช่สมาชิก = 42501
  v_n2 := 0;
  perform analytics.oem_web_request_update(v_shop, v_id, 'closed');
  begin perform analytics.oem_web_request_update(gen_random_uuid(), v_id, 'spam'); v_n2 := v_n2 + 1; exception when others then null; end;
  begin perform analytics.oem_web_request_update(v_shop, v_id, 'junk'); v_n2 := v_n2 + 1; exception when others then null; end;
  begin perform analytics.oem_web_request_update(v_shop, v_id, null, gen_random_uuid()); v_n2 := v_n2 + 1; exception when others then null; end;
  begin
    perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}', true);
    perform analytics.oem_web_request_update(v_shop, v_id, 'spam'); v_n2 := v_n2 + 1;
  exception when others then if sqlstate <> '42501' then v_n2 := v_n2 + 1; end if; end;
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  select status into v_txt from analytics.oem_web_request where id = v_id;
  if v_n2 = 0 and v_txt = 'closed' then v_log := v_log || E'T12 PASS update\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T12 FAIL %s %s\n', v_n2, v_txt); end if;

  -- T13 ช่องตั้งค่า: ค่านอกช่วง · oem_setting_upsert เดิมไม่ล้างค่า web
  v_n2 := 0;
  foreach v_raw in array array[0, -0.1, 0.91, 'NaN']::numeric[] loop
    begin perform analytics.oem_setting_set_web(v_shop, v_raw, true); v_n2 := v_n2 + 1; exception when others then null; end;
  end loop;
  perform analytics.oem_setting_set_web(v_shop, 0.45, true);
  perform analytics.oem_setting_upsert(v_shop, p_min_job_value_thb => 200);
  select web_margin_pct::float8::text || ' ' || web_price_enabled into v_txt from analytics.oem_setting where shop_id = v_shop;
  if v_n2 = 0 and v_txt = '0.45 true' then v_log := v_log || E'T13 PASS setter\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T13 FAIL %s %s\n', v_n2, v_txt); end if;

  -- T14 สิทธิ์: ACL + เรียกจริงด้วย role (จำลองวันที่ usage ของสคีมาหลุด) · ไม่มี overload
  v_n2 := 0; v_txt := '';
  for v_sig in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'analytics'::regnamespace
               and (p.proname like 'oem\_web\_%' or p.proname = 'oem_setting_set_web') loop
    if has_function_privilege('anon', v_sig::regprocedure, 'execute') or has_function_privilege('authenticated', v_sig::regprocedure, 'execute') then
      v_n2 := v_n2 + 1; v_txt := v_txt || v_sig || ' '; end if;
    if has_function_privilege('service_role', v_sig::regprocedure, 'execute')
       <> (v_sig !~ 'oem_web_(price_items|rate_ok|round_up)') then v_n2 := v_n2 + 1; v_txt := v_txt || 'sr:' || v_sig || ' '; end if;
  end loop;
  select count(*) into v_n from pg_proc p where p.pronamespace = 'analytics'::regnamespace and (p.proname like 'oem\_web\_%' or p.proname = 'oem_setting_set_web');
  if has_table_privilege('anon', 'analytics.oem_web_request', 'select') or has_table_privilege('authenticated', 'analytics.oem_web_request', 'select')
     or has_table_privilege('service_role', 'analytics.oem_web_request', 'insert,update,delete')
     or not has_table_privilege('service_role', 'analytics.oem_web_request', 'select') then v_n2 := v_n2 + 1; v_txt := v_txt || 'table '; end if;
  grant usage on schema analytics to anon, authenticated;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    foreach v_sig in array array[
      'select analytics.oem_web_estimate(null,null,null)',
      'select analytics.oem_web_request_submit(null,null,null,null,null)',
      'select analytics.oem_web_request_mark(null,null)',
      'select analytics.oem_web_request_update(null,null)',
      'select analytics.oem_setting_set_web(null,null,null)',
      'select analytics.oem_web_price_items(null,null)'] loop
      if v_role = 'service_role' and v_sig not like '%price_items%' then continue; end if;
      begin
        execute format('set local role %I', v_role);
        execute v_sig;
        execute 'reset role';
        v_n2 := v_n2 + 1; v_txt := v_txt || v_role || ':' || v_sig || ' ';
      exception when others then
        execute 'reset role';
        if sqlstate <> '42501' then v_n2 := v_n2 + 1; v_txt := v_txt || v_role || ':' || sqlstate || ' '; end if;
      end;
    end loop;
  end loop;
  revoke usage on schema analytics from anon, authenticated;
  if v_n2 = 0 and v_n = 9 then v_log := v_log || E'T14 PASS สิทธิ์ + ไม่มี overload\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T14 FAIL n=%s %s\n', v_n, v_txt); end if;

  -- T15 bucket private
  if exists (select 1 from storage.buckets where id = 'oem-request-photos' and not public and file_size_limit = 1048576 and allowed_mime_types = array['image/jpeg'])
  then v_log := v_log || E'T15 PASS bucket\n';
  else v_fail := v_fail + 1; v_log := v_log || E'T15 FAIL bucket\n'; end if;

  -- T16 ฟังก์ชันใบเสนอราคาเดิมไม่ถูกแตะ (เฉพาะรอบซ้อมที่ต่อ snapshot ไว้หน้าไฟล์)
  if to_regclass('pg_temp._v204_base') is null then
    v_log := v_log || E'T16 SKIP ไม่มี snapshot ก่อน apply\n';
  else
    execute $q$select count(*) from _v204_base b
      left join pg_proc p on p.oid::regprocedure::text = b.sig
      where p.oid is null or md5(pg_get_functiondef(p.oid)) <> b.h$q$ into v_n;
    execute 'select count(*) from _v204_base' into v_n2;
    if v_n = 0 and v_n2 >= 4 then v_log := v_log || format(E'T16 PASS md5 เดิม %s ฟังก์ชัน\n', v_n2);
    else v_fail := v_fail + 1; v_log := v_log || format(E'T16 FAIL changed=%s of %s\n', v_n, v_n2); end if;
  end if;

  raise exception '%', v_log || format('รวม FAIL = %s', v_fail);
end;
$v0204$;

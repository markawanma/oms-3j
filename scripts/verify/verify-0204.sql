-- verify-0204.sql — ชุดทดสอบ 0204_oem_web_estimate.sql
-- รัน: node scripts/run-sql.mjs scripts/verify/verify-0204.sql   (ห้ามใส่ --commit — ผลออกทาง error message แล้ว rollback เสมอ)
-- ซ้อมก่อน apply: ไฟล์ชั่วคราวนอกรีโป = (snapshot md5 ลง temp table _v204_base) + 0204 + ไฟล์นี้
-- ใช้ร้านปลอม + เรต/ราคา/margin/ค่ากำเหน็จปลอมทั้งหมด (สร้างในทรานแซกชันแล้ว rollback) — ไม่แตะและไม่พิมพ์ตัวเลขของร้านจริง

do $v0204$
declare
  v_log   text := E'\n=== verify-0204 ===\n';
  v_fail  int := 0;
  v_shop  uuid;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
  v_ip    text := repeat('a', 64);
  v_item  jsonb := jsonb_build_object('kind','แหวน','metal','silver','qty',100,'weightG',5,'polish','เรียบ','plating',null,'gemTier',null,'gemCount',0,'hasGems',false);
  -- ค่าปลอมสำหรับทดสอบเท่านั้น
  v_tiers jsonb := '[{"minQty":10,"makingThbPerGram":100},{"minQty":50,"makingThbPerGram":80}]';
  v_brass jsonb;
  v_base  jsonb := jsonb_build_object('metal','silver','item_kind','แหวน','qty',100,'weight_g',5,'polish_tier','เรียบ','gem_count',0,'is_new_design',true);
  v_metal_pp numeric;
  v_pp    numeric;
  v_fail_txt text;
  v_ids   uuid[];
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

  -- T2 เปิดแล้วได้ราคา = (เนื้อเงิน + น้ำหนัก x ค่ากำเหน็จขั้น) x ชิ้น ปัดขึ้น · ทองเหลืองไม่มีราคา · ไม่มี key อื่นหลุด
  perform analytics.oem_setting_set_web(v_shop, v_tiers, true);
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item, v_item));
  v_metal_pp := (analytics.oem_price_calc(v_shop, v_base) #>> '{breakdown,metal,per_piece}')::numeric;
  v_raw := (v_metal_pp + 5 * 80) * 100;
  v_total := (v_r #>> '{items,0,estimate_thb}')::numeric;
  v_r2 := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item, v_brass));
  if v_metal_pp > 0 and v_total >= v_raw and v_total <= v_raw * 1.05 and v_total = analytics.oem_web_round_up(v_raw)
     and (v_r ->> 'total_thb')::numeric = v_total * 2
     and v_r2 #>> '{items,0,estimate_thb}' is not null and v_r2 #>> '{items,1,estimate_thb}' is null and v_r2 ->> 'total_thb' is null
     and (select string_agg(k, ',' order by k) from jsonb_object_keys(v_r) k) = 'items,status,total_thb'
     and (select string_agg(k, ',' order by k) from jsonb_object_keys(v_r #> '{items,0}') k) = 'estimate_thb'
  then v_log := v_log || E'T2 PASS สูตรราคาเว็บ + ทองเหลืองไม่มีราคา + ไม่มี field ภายใน\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T2 FAIL %s %s raw=%s\n', v_r, v_r2, v_raw); end if;

  -- T3 ขอบการปัด
  select string_agg(analytics.oem_web_round_up(x)::float8::text, ',' order by ord) into v_txt
    from unnest(array[9999.99, 10000, 10000.01, 99999, 100000, 100001, 7]::numeric[]) with ordinality u(x, ord);
  if v_txt = '10000,10000,10500,100000,100000,105000,7' and analytics.oem_web_round_up('NaN') is null
     and analytics.oem_web_round_up('Infinity') is null and analytics.oem_web_round_up(0) is null
  then v_log := v_log || E'T3 PASS ปัดขึ้น\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T3 FAIL %s\n', v_txt); end if;

  -- T4 ความสดของราคาเงิน: 7 วันผ่าน / 8 ตก · อนาคตล้วน/ไม่มีแถว (มี silver_spot) = ตก
  insert into analytics.shop_setting (shop_id, silver_spot_thb_per_gram, silver_spot_updated_at) values (v_shop, 30, now());
  v_txt := '';
  foreach v_i in array array[7, 8, -1] loop
    delete from analytics.oem_metal_price where shop_id = v_shop;
    insert into analytics.oem_metal_price (shop_id, metal, as_of_date, price_thb_per_gram) values
      (v_shop, 'silver', v_today - v_i, 30), (v_shop, 'brass', v_today - v_i, 0.3);
    v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
    v_txt := v_txt || v_i || ':' || (v_r ->> 'total_thb' is not null)::int || ' ';
  end loop;
  delete from analytics.oem_metal_price where shop_id = v_shop;
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  v_txt := v_txt || 'none:' || (v_r ->> 'total_thb' is not null)::int;
  if v_txt = '7:1 8:0 -1:0 none:0' then v_log := v_log || E'T4 PASS ราคาเก่า/fallback ไม่โชว์\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T4 FAIL %s\n', v_txt); end if;
  insert into analytics.oem_metal_price (shop_id, metal, as_of_date, price_thb_per_gram) values
    (v_shop, 'silver', v_today, 30), (v_shop, 'brass', v_today, 0.3);

  -- T5 ขั้นจำนวน: ต่ำกว่าขั้นแรก = ไม่มีราคา · ขอบขั้นเลือกเรตถูก · ไม่มี tiers = ไม่มีราคา
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_txt := '';
  foreach v_i in array array[9, 10, 49, 50] loop
    v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item || jsonb_build_object('qty', v_i)));
    v_pp := case when v_i >= 50 then 80 when v_i >= 10 then 100 end;
    v_txt := v_txt || v_i || ':' || case
      when v_r #>> '{items,0,estimate_thb}' is null then 'none'
      when (v_r #>> '{items,0,estimate_thb}')::numeric = analytics.oem_web_round_up((v_metal_pp + 5 * v_pp) * v_i) then 'ok'
      else 'wrong' end || ' ';
  end loop;
  update analytics.oem_setting set web_price_tiers = null where shop_id = v_shop;
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  v_txt := v_txt || 'notiers:' || coalesce(v_r ->> 'total_thb', 'none');
  perform analytics.oem_setting_set_web(v_shop, v_tiers, true);
  if v_txt = '9:none 10:ok 49:ok 50:ok notiers:none' then v_log := v_log || E'T5 PASS ขั้นจำนวน\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T5 FAIL %s\n', v_txt); end if;

  -- T5b ด่านกันต่ำกว่าทุน · มูลค่างานขั้นต่ำเทียบยอดเว็บ · ชุบ = บวกส่วนต่างจาก engine · ขั้นแรกต่ำกว่า MOQ ได้ราคา
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_txt := '';
  perform analytics.oem_setting_set_web(v_shop, '[{"minQty":1,"makingThbPerGram":0.01}]', true);
  v_r := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_item));
  select price_note into v_fail_txt from analytics.oem_web_request where id = (v_r ->> 'id')::uuid;
  v_txt := v_txt || coalesce(v_r ->> 'total_thb', 'none') || '/' || v_fail_txt || ' ';
  perform analytics.oem_setting_set_web(v_shop, v_tiers, true);
  -- มูลค่างานขั้นต่ำตัดสินจากยอดค่าหยาบ (qty = minQty 50 ของขั้น ไม่ใช่ 100 ที่กรอก)
  v_raw := (v_metal_pp + 5 * 80) * 100;
  v_pp := ((analytics.oem_price_calc(v_shop, v_base || '{"qty":50,"polish_tier":"ละเอียด"}') #>> '{breakdown,metal,per_piece}')::numeric + 5 * 80) * 50;
  update analytics.oem_setting set min_job_value_thb = round(v_pp + 1, 2) where shop_id = v_shop;
  v_r := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_item));
  select price_note into v_fail_txt from analytics.oem_web_request where id = (v_r ->> 'id')::uuid;
  v_txt := v_txt || case when v_raw > v_pp + 1 then 'exact-higher ' else 'fixture-bad ' end || coalesce(v_fail_txt, '-') || ' ';
  update analytics.oem_setting set min_job_value_thb = round(v_pp - 1, 2) where shop_id = v_shop;
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item));
  v_txt := v_txt || (v_r ->> 'total_thb' is not null)::text;
  update analytics.oem_setting set min_job_value_thb = 100 where shop_id = v_shop;
  if v_txt = 'none/1:below_floor exact-higher 1:floor_job_value true' then v_log := v_log || E'T5b PASS ต่ำกว่าทุน/ขั้นต่ำมูลค่างาน\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T5b FAIL %s\n', v_txt); end if;

  -- T5d oracle: มี/ไม่มีราคา ต้องไม่ขึ้นกับระดับขัด การชุบ จำนวนจริงในขั้นเดียวกัน หรือน้ำหนักในช่วง 0.5 ก. เดียวกัน
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  update analytics.oem_cost_rate set value = case scope when 'ละเอียด' then 5 else 500 end
   where shop_id = v_shop and rate_key = 'polish_pieces_per_day';
  v_txt := ''; v_n := 0; v_n2 := 0;
  foreach v_pp in array array[0.01, 0.5, 1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 50, 100, 500]::numeric[] loop
    perform analytics.oem_setting_set_web(v_shop, jsonb_build_array(jsonb_build_object('minQty', 10, 'makingThbPerGram', v_pp)), true);
    select count(distinct (analytics.oem_web_price_items(v_shop, jsonb_build_array(
             v_item || jsonb_build_object('qty', q, 'weightG', w, 'polish', po, 'plating', pl))) #>> '{items,0,estimate}') is not null),
           bool_or((analytics.oem_web_price_items(v_shop, jsonb_build_array(
             v_item || jsonb_build_object('qty', q, 'weightG', w, 'polish', po, 'plating', pl))) #>> '{items,0,estimate}') is not null)::int
      into v_n, v_i
      from unnest(array[10, 11, 137]) q, unnest(array[5, 5.01, 5.49]::numeric[]) w,
           unnest(array['เรียบ', 'ปานกลาง', 'ละเอียด']) po, unnest(array[null, 'ทอง']) pl;
    if v_n <> 1 then v_txt := v_txt || 'differs@' || v_pp || ' '; end if;
    v_n2 := v_n2 + v_i;
  end loop;
  if (analytics.oem_price_calc(v_shop, v_base || '{"polish_tier":"ละเอียด","margin_pct":0.2}') #>> '{breakdown,quote_total}')::numeric
     <= (analytics.oem_price_calc(v_shop, v_base || '{"margin_pct":0.2}') #>> '{breakdown,quote_total}')::numeric then
    v_txt := v_txt || 'fixture-polish-flat ';
  end if;
  update analytics.oem_cost_rate set value = 50 where shop_id = v_shop and rate_key = 'polish_pieces_per_day';
  perform analytics.oem_setting_set_web(v_shop, v_tiers, true);
  if v_txt = '' and v_n2 between 1 and 15
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item || '{"weightG":0.49}')) ->> 'total_thb' is null
  then v_log := v_log || E'T5d PASS ไม่มี oracle จากการมี/ไม่มีราคา\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T5d FAIL shown=%s %s\n', v_n2, v_txt); end if;

  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item || '{"plating":"ทอง"}'));
  v_pp := (analytics.oem_price_calc(v_shop, v_base || '{"plating_type":"ทอง"}') #>> '{breakdown,quote_total}')::numeric
          - (analytics.oem_price_calc(v_shop, v_base) #>> '{breakdown,quote_total}')::numeric;
  perform analytics.oem_setting_set_web(v_shop, '[{"minQty":1,"makingThbPerGram":500}]', true);
  v_r2 := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item || '{"qty":9}'));
  perform analytics.oem_setting_set_web(v_shop, v_tiers, true);
  if v_pp > 0 and (v_r #>> '{items,0,estimate_thb}')::numeric = analytics.oem_web_round_up(v_raw + v_pp)
     and v_r2 ->> 'total_thb' is not null
  then v_log := v_log || E'T5c PASS ค่าชุบ + MOQ เดิมไม่บล็อก\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T5c FAIL delta=%s %s %s\n', v_pp, v_r, v_r2); end if;
  delete from analytics.oem_web_request where shop_id = v_shop;

  -- T6 input ต้องถูกปฏิเสธ (ล้างถัง rate limit ก่อนไม่ให้ชนเพดาน)
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_n := 0; v_txt := '';
  for v_bad in
    select v_item || p::jsonb from unnest(array[
      '{"metal":"gold"}', '{"metal":"silver999"}', '{"metal":"product"}', '{"productId":"x"}', '{"marginPct":0}', '{"margin_pct":0}',
      '{"asOfDate":"2020-01-01"}', '{"override":1}', '{"qty":0}', '{"qty":-1}', '{"qty":10001}', '{"qty":1.5}', '{"qty":"10"}',
      '{"qty":1e400}', '{"weightG":0}', '{"weightG":-1}', '{"weightG":true}', '{"weightG":""}', '{"weightG":"null"}', '{"weightG":{}}', '{"weightG":"5"}', '{"weightG":"NaN"}', '{"weightG":500.01}', '{"weightG":1.234}',
      '{"gemCount":1}', '{"gemTier":"เล็ก"}', '{"gemTier":"เล็ก","gemCount":3}', '{"gemCount":-1}', '{"hasGems":"true"}', '{"hasGems":null}', '{"hasGems":1}',
      '{"unitPriceThb":1}', '{"estimateThb":1}', '{"kind":"เข็มกลัด"}', '{"polish":null}',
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
  if analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item - 'hasGems')) ->> 'status' <> 'invalid' then v_n := v_n + 1; v_txt := v_txt || 'no-gems-key '; end if;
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

  -- T6c ต่างหู: qty = คู่ → ขั้นและราคาคิดจาก qty*2 ชิ้น · เพดาน 5,000 คู่ · unitPriceThb = ต่อข้าง · พลอยไม่เปลี่ยนราคา
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_bad := v_item || '{"kind":"ต่างหู","qty":25,"hasGems":true}';
  v_pp := (analytics.oem_price_calc(v_shop, v_base || '{"item_kind":"ต่างหู","qty":50}') #>> '{breakdown,metal,per_piece}')::numeric;
  v_raw := (v_pp + 5 * 80) * 50; -- 25 คู่ < 50 แต่ 50 ชิ้นถึงขั้นสอง
  v_r := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad));
  v_r2 := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_bad, v_item || '{"weightG":null,"hasGems":true}'));
  select (items #>> '{0,qty}') || ' ' || (items #>> '{0,hasGems}') || ' '
         || ((items #>> '{0,unitPriceThb}')::numeric = round((items #>> '{0,estimateThb}')::numeric / 50, 2))::text || ' '
         || coalesce(items #>> '{1,unitPriceThb}', 'null') || ' ' || (items #>> '{1,hasGems}')
    into v_txt from analytics.oem_web_request where id = (v_r2 ->> 'id')::uuid;
  if (v_r #>> '{items,0,estimate_thb}')::numeric = analytics.oem_web_round_up(v_raw) and v_txt = '25 true true null true'
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad || '{"hasGems":false}')) #>> '{items,0,estimate_thb}' = v_r #>> '{items,0,estimate_thb}'
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad || '{"qty":5000}')) ->> 'status' = 'ok'
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad || '{"qty":5001}')) ->> 'status' = 'invalid'
     -- ขั้นแรก = 10 ชิ้น: ต่างหู 5 คู่ได้ราคา แหวน 5 วงไม่ได้
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_bad || '{"qty":5}')) ->> 'total_thb' is not null
     and analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item || '{"qty":5}')) ->> 'total_thb' is null
  then v_log := v_log || E'T6c PASS ต่างหูเป็นคู่ + hasGems + unitPriceThb\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T6c FAIL %s raw=%s %s\n', v_r, v_raw, v_txt); end if;

  -- T6d เติมราคาเว็บกลับเข้าใบเสนอราคา (ไม่ใช่แบบใหม่): ยอด = ราคาต่อชิ้น x ชิ้น ไม่มีค่าแบบบวกซ้ำ
  select analytics.oem_web_calc_input(items -> 0) || jsonb_build_object('unit_price_override_thb', items #> '{0,unitPriceThb}',
           'price_override_reason', 'ราคาจากหน้าเว็บ', 'is_new_design', false)
    into v_bad from analytics.oem_web_request where id = (v_r2 ->> 'id')::uuid;
  v_r := analytics.oem_price_calc(v_shop, v_bad);
  if (v_r #>> '{breakdown,quote_total}')::numeric = round((v_bad ->> 'unit_price_override_thb')::numeric * 50, 2)
  then v_log := v_log || E'T6d PASS prefill ไม่คิดค่าแบบซ้ำ\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T6d FAIL %s\n', v_r #> '{breakdown,nre}'); end if;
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

  -- T7b เพดานรายวัน: ประเมินราคา 150/IP (คนละหน้าต่าง 10 นาที) · รูป 150/ร้าน ให้เท่าที่เหลือ
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  v_txt := '';
  for v_i in 1..150 loop
    perform analytics.oem_web_estimate(v_shop, v_ip, '[]');
    delete from analytics.worker_rate_limit where key like 'oemw:p:%';
  end loop;
  v_txt := analytics.oem_web_estimate(v_shop, v_ip, jsonb_build_array(v_item)) ->> 'status'
           || ' ' || (analytics.oem_web_estimate(v_shop, repeat('e', 64), jsonb_build_array(v_item)) ->> 'status');
  -- รูป: 15/IP (ครั้งที่ 6 ได้ 0 ไม่กินโควตาร้าน) · ร้าน 150 ให้เท่าที่เหลือ
  for v_i in 1..5 loop perform analytics.oem_web_photo_take(v_shop, v_ip, 3); end loop;
  v_txt := v_txt || ' ' || analytics.oem_web_photo_take(v_shop, v_ip, 3) || ' ' || analytics.oem_web_photo_take(v_shop, v_ip, -5);
  select hits into v_n from analytics.worker_rate_limit where key = 'oemw:day:ph:' || v_shop;
  v_txt := v_txt || ' ' || v_n;
  update analytics.worker_rate_limit set hits = 148 where key = 'oemw:day:ph:' || v_shop;
  v_txt := v_txt || ' ' || analytics.oem_web_photo_take(v_shop, repeat('f', 64), 3)
           || ' ' || analytics.oem_web_photo_take(v_shop, repeat('1', 64), 3);
  -- submit 30/วัน/IP (ล้างถัง 10 นาทีระหว่างรอบ) · IP อื่นยังส่งได้
  for v_i in 1..30 loop
    v_r := analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_item));
    delete from analytics.worker_rate_limit where key like 'oemw:s:%';
  end loop;
  v_txt := v_txt || ' ' || (v_r ->> 'status') || ' '
           || (analytics.oem_web_request_submit(v_shop, gen_random_uuid(), v_ip, v_contact, jsonb_build_array(v_item)) ->> 'status') || ' '
           || (analytics.oem_web_request_submit(v_shop, gen_random_uuid(), repeat('e', 64), v_contact, jsonb_build_array(v_item)) ->> 'status');
  delete from analytics.oem_web_request where shop_id = v_shop;
  if v_txt = 'rate_limited ok 0 0 15 2 0 ok rate_limited ok' then v_log := v_log || E'T7b PASS เพดานรายวัน\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T7b FAIL %s\n', v_txt); end if;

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

  -- T12b ส่ง clientKey เดิมซ้ำเกิน 5 ครั้ง/10 นาที = rate_limited · ใบที่ผูกแล้วถูกเขียนทับไม่ได้
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  for v_i in 1..5 loop v_r := analytics.oem_web_request_submit(v_shop, v_key, v_ip, v_contact, jsonb_build_array(v_item)); end loop;
  v_txt := (v_r ->> 'status') || ' ' || (analytics.oem_web_request_submit(v_shop, v_key, v_ip, v_contact, jsonb_build_array(v_item)) ->> 'status');
  -- ร่าง A → ร่าง B ทับได้ · B ออกแล้ว → C ทับไม่ได้
  v_bad := to_jsonb(analytics.oem_quote_save(v_shop, jsonb_build_array(jsonb_build_object('input', v_base))));
  perform analytics.oem_web_request_update(v_shop, v_id, null, (v_bad #>> '{}')::uuid);
  v_bad := to_jsonb(analytics.oem_quote_save(v_shop, jsonb_build_array(jsonb_build_object('input', v_base))));
  perform analytics.oem_web_request_update(v_shop, v_id, null, (v_bad #>> '{}')::uuid);
  select (quote_id = (v_bad #>> '{}')::uuid)::text into v_fail_txt from analytics.oem_web_request where id = v_id;
  v_txt := v_txt || ' ' || v_fail_txt;
  update analytics.oem_quote set status = 'quoted' where id = (v_bad #>> '{}')::uuid;
  perform analytics.oem_web_request_update(v_shop, v_id, null, (v_bad #>> '{}')::uuid);
  begin
    perform analytics.oem_web_request_update(v_shop, v_id, null, analytics.oem_quote_save(v_shop, jsonb_build_array(jsonb_build_object('input', v_base))));
    v_txt := v_txt || ' overwritten';
  exception when others then v_txt := v_txt || ' ' || sqlstate; end;
  if v_txt = 'ok rate_limited true 22023' and exists (select 1 from analytics.oem_web_request where id = v_id and quote_id = (v_bad #>> '{}')::uuid)
  then v_log := v_log || E'T12b PASS จำกัดส่งซ้ำ + ทับได้เฉพาะใบร่าง\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T12b FAIL %s\n', v_txt); end if;

  -- T13 ช่องตั้งค่า: tiers ผิดทุกแบบต้องถูกปฏิเสธ (22023) · ค่าเดิมไม่เปลี่ยน · oem_setting_upsert เดิมไม่ล้างค่า web
  v_n2 := 0; v_txt := '';
  for v_bad in
    select t::jsonb from unnest(array[
      '[]', '{}', '"x"', 'null', '[1]', '[null]',
      '[{"minQty":1,"makingThbPerGram":1},{"minQty":2,"makingThbPerGram":1},{"minQty":3,"makingThbPerGram":1},{"minQty":4,"makingThbPerGram":1},{"minQty":5,"makingThbPerGram":1},{"minQty":6,"makingThbPerGram":1}]',
      '[{"minQty":1}]', '[{"makingThbPerGram":1}]', '[{"minQty":1,"makingThbPerGram":1,"x":1}]',
      '[{"minQty":"1","makingThbPerGram":1}]', '[{"minQty":1,"makingThbPerGram":"1"}]', '[{"minQty":1,"makingThbPerGram":null}]',
      '[{"minQty":0,"makingThbPerGram":1}]', '[{"minQty":1.5,"makingThbPerGram":1}]', '[{"minQty":10001,"makingThbPerGram":1}]',
      '[{"minQty":1,"makingThbPerGram":0}]', '[{"minQty":1,"makingThbPerGram":-1}]', '[{"minQty":1,"makingThbPerGram":1.234}]',
      '[{"minQty":1,"makingThbPerGram":100001}]',
      '[{"minQty":5,"makingThbPerGram":1},{"minQty":5,"makingThbPerGram":1}]',
      '[{"minQty":10,"makingThbPerGram":1},{"minQty":5,"makingThbPerGram":1}]']) t
  loop
    begin perform analytics.oem_setting_set_web(v_shop, v_bad, true); v_n2 := v_n2 + 1; v_txt := v_txt || v_bad::text || ' ';
    exception when others then if sqlstate <> '22023' then v_n2 := v_n2 + 1; v_txt := v_txt || sqlstate || ':' || v_bad::text || ' '; end if; end;
  end loop;
  begin perform analytics.oem_setting_set_web(v_shop, null, true); v_n2 := v_n2 + 1; v_txt := v_txt || 'sqlnull '; exception when others then null; end;
  perform analytics.oem_setting_upsert(v_shop, p_min_job_value_thb => 200);
  if v_n2 = 0 and exists (select 1 from analytics.oem_setting where shop_id = v_shop and web_price_tiers = v_tiers and web_price_enabled)
  then v_log := v_log || E'T13 PASS setter\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T13 FAIL %s %s\n', v_n2, v_txt); end if;

  -- T17 เก็บ 180 วัน: ลบเฉพาะเก่าเกินและไม่มีใบ · ร้านอื่นลบไม่ได้ · ลบรายตัวตามคำขอได้ · staff ที่ไม่ใช่สมาชิก = 42501
  delete from analytics.worker_rate_limit where key like 'oemw:%';
  delete from analytics.oem_web_request where shop_id = v_shop;
  insert into analytics.oem_web_request (shop_id, client_key, name, phone, items, created_at)
  select v_shop, gen_random_uuid(), 'ret-' || d, '000-000-0000', '[]', now() - make_interval(days => d)
    from unnest(array[181, 179, 0]) d;
  select jsonb_agg(id) into v_r from analytics.oem_web_request where shop_id = v_shop and name = 'ret-181';
  select array_agg(id) into v_ids from analytics.oem_web_request where shop_id = v_shop;
  -- ยังไม่จอง = ลบไม่ได้
  v_txt := analytics.oem_web_request_delete(v_shop, v_ids, false)::text;
  v_r2 := analytics.oem_web_request_claim(v_shop);
  begin
    perform analytics.oem_web_request_update(v_shop, (v_r ->> 0)::uuid, null, analytics.oem_quote_save(v_shop, jsonb_build_array(jsonb_build_object('input', v_base))));
    v_txt := v_txt || ' linked';
  exception when others then v_txt := v_txt || ' ' || sqlstate; end;
  v_n := analytics.oem_web_request_delete(gen_random_uuid(), v_ids, false);
  v_n2 := analytics.oem_web_request_delete(v_shop, v_ids);
  v_txt := v_txt || ' ' || (v_r2 = v_r)::text || ' ' || v_n || ' ' || v_n2;
  select string_agg(name, ',' order by name) into v_fail_txt from analytics.oem_web_request where shop_id = v_shop;
  v_txt := v_txt || ' ' || v_fail_txt || ' ' || analytics.oem_web_request_claim(v_shop)::text;
  perform analytics.oem_web_request_claim(v_shop, t.id) from analytics.oem_web_request t where t.shop_id = v_shop;
  begin
    perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}', true);
    perform analytics.oem_web_request_delete(v_shop, v_ids, false); v_txt := v_txt || ' staff-deleted';
  exception when others then v_txt := v_txt || ' ' || sqlstate; end;
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  v_n := analytics.oem_web_request_delete(v_shop, v_ids, false);
  if v_txt = '0 22023 true 0 1 ret-0,ret-179 [] 42501' and v_n = 2 then v_log := v_log || E'T17 PASS retention + ลบรายตัว\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T17 FAIL %s %s\n', v_txt, v_n); end if;

  -- T17b แถวเก่าที่ผูกใบเสนอราคาแล้ว: ไม่ถูกลบตามอายุ · ลบรายตัวตามคำขอได้และใบยังอยู่
  v_key := analytics.oem_quote_save(v_shop, jsonb_build_array(jsonb_build_object('input', v_base)));
  insert into analytics.oem_web_request (shop_id, client_key, name, phone, items, created_at, quote_id)
  values (v_shop, gen_random_uuid(), 'quoted', '000-000-0000', '[]', now() - interval '400 days', v_key)
  returning id into v_id;
  v_txt := analytics.oem_web_request_claim(v_shop)::text || ' ' || jsonb_array_length(analytics.oem_web_request_claim(v_shop, v_id))
           || ' ' || analytics.oem_web_request_delete(v_shop, array[v_id])
           || ' ' || analytics.oem_web_request_delete(v_shop, array[v_id], false)
           || ' ' || (select count(*) from analytics.oem_quote where id = v_key);
  if v_txt = '[] 1 0 1 1' then v_log := v_log || E'T17b PASS ใบผูกแล้วไม่ถูกลบตามอายุ\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T17b FAIL %s\n', v_txt); end if;

  -- T14 สิทธิ์: ACL + เรียกจริงด้วย role (จำลองวันที่ usage ของสคีมาหลุด) · ไม่มี overload
  v_n2 := 0; v_txt := '';
  for v_sig in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'analytics'::regnamespace
               and (p.proname like 'oem\_web\_%' or p.proname = 'oem_setting_set_web') loop
    if has_function_privilege('anon', v_sig::regprocedure, 'execute') or has_function_privilege('authenticated', v_sig::regprocedure, 'execute') then
      v_n2 := v_n2 + 1; v_txt := v_txt || v_sig || ' '; end if;
    if has_function_privilege('service_role', v_sig::regprocedure, 'execute')
       <> (v_sig !~ 'oem_web_(price_items|rate_ok|round_up|daily_take)') then v_n2 := v_n2 + 1; v_txt := v_txt || 'sr:' || v_sig || ' '; end if;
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
      'select analytics.oem_web_request_claim(null)',
      'select analytics.oem_web_photo_take(null,null,null)',
      'select analytics.oem_web_request_delete(null,null)',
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
  if v_n2 = 0 and v_n = 13 then v_log := v_log || E'T14 PASS สิทธิ์ + ไม่มี overload\n';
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

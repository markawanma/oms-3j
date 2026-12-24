-- verify-0203.sql — ชุดทดสอบ 0203_oem_quote_issue_checked.sql
-- รัน: node scripts/run-sql.mjs scripts/verify/verify-0203.sql   (ห้ามใส่ --commit — ผลออกทาง error message แล้ว rollback เสมอ)
-- ซ้อมก่อน apply: ต่อไฟล์ 0203 + ไฟล์นี้ในทรานแซกชันเดียว (ไฟล์ชั่วคราวนอกรีโป)
-- ไม่มีตัวเลขต้นทุน/margin ของจริงในไฟล์นี้

do $v0203$
declare
  v_shop  uuid := 'a7c850ee-6776-4c3e-ba72-ba9e8caba2b7';
  v_log   text := E'\n=== verify-0203 ===\n';
  v_fail  int := 0;
  v_items jsonb;
  v_calc  jsonb;
  v_total numeric;
  v_total2 numeric;
  v_id    uuid;
  v_draft uuid;
  v_n0    int;
  v_n     int;
  v_txt   text;
  v_disc  constant numeric := 101.37;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

  v_items := jsonb_build_array(
    jsonb_build_object('input', jsonb_build_object('metal','silver','purity',0.925,'item_kind','แหวน','qty',100,'weight_g',5,
      'gem_count',0,'polish_tier','ปานกลาง','margin_pct',0.3,'is_new_design',true)),
    jsonb_build_object('input', jsonb_build_object('metal','silver','purity',0.925,'item_kind','สร้อยข้อมือ','qty',133,'weight_g',2.7,
      'gem_count',0,'polish_tier','เรียบ','margin_pct',0.3,'is_new_design',false)));

  -- ยอดแบบที่จอคิด: บวก quote_total ของแต่ละรายการ แล้วหักส่วนลด
  select sum((analytics.oem_price_calc(v_shop, e -> 'input') -> 'breakdown' ->> 'quote_total')::numeric) - v_disc
    into v_total from jsonb_array_elements(v_items) e;
  if v_total is null then raise exception 'verify-0203: fixture คำนวณราคาไม่ได้'; end if;

  select count(*) into v_n0 from analytics.oem_quote where shop_id = v_shop;

  -- T1 ยอดตรง = ออกใบได้
  begin
    v_id := analytics.oem_quote_issue_checked(p_shop_id => v_shop, p_items => v_items, p_expected_total => v_total,
      p_discount_thb => v_disc, p_discount_reason => 'verify', p_approval_note => 'verify 0203');
    select status || ' ' || (abs(grand_total - v_total) < 0.01)::text into v_txt from analytics.oem_quote where id = v_id;
    if v_txt = 'quoted true' then v_log := v_log || E'T1 PASS ยอดตรง ออกใบได้\n';
    else v_fail := v_fail + 1; v_log := v_log || format(E'T1 FAIL %s\n', v_txt); end if;
  exception when others then v_fail := v_fail + 1; v_log := v_log || format(E'T1 FAIL %s %s\n', sqlstate, sqlerrm); end;

  -- T2 ยอดคลาด (บาทเดียว) / null / NaN = OQ001 และไม่เกิดแถวใหม่
  select count(*) into v_n0 from analytics.oem_quote where shop_id = v_shop;
  foreach v_total2 in array array[v_total + 1, v_total - 0.02, null, 'NaN'::numeric, 'Infinity'::numeric] loop
    begin
      perform analytics.oem_quote_issue_checked(p_shop_id => v_shop, p_items => v_items, p_expected_total => v_total2,
        p_discount_thb => v_disc, p_approval_note => 'verify 0203');
      v_fail := v_fail + 1; v_log := v_log || format(E'T2 FAIL ออกใบได้ด้วยยอด %s\n', coalesce(v_total2::text,'null'));
    exception when others then
      if sqlstate = 'OQ001' then v_log := v_log || format(E'T2 PASS ปฏิเสธยอด %s\n', coalesce(v_total2::text,'null'));
      else v_fail := v_fail + 1; v_log := v_log || format(E'T2 FAIL %s %s\n', sqlstate, sqlerrm); end if;
    end;
  end loop;
  select count(*) into v_n from analytics.oem_quote where shop_id = v_shop;
  if v_n = v_n0 then v_log := v_log || E'T2b PASS ไม่มีใบใหม่ค้าง\n';
  else v_fail := v_fail + 1; v_log := v_log || format(E'T2b FAIL ใบเพิ่ม %s\n', v_n - v_n0); end if;

  -- T3 ร่างเดิมถูกปฏิเสธ = ยังเป็นร่าง รายการเดิมอยู่ครบ (รวม id เดิม) · แล้วออกด้วยยอดถูกได้
  v_draft := analytics.oem_quote_save(p_shop_id => v_shop, p_items => v_items, p_discount_thb => v_disc);
  select string_agg(id::text, ',' order by seq) into v_txt from analytics.oem_quote_item where quote_id = v_draft;
  begin
    perform analytics.oem_quote_issue_checked(p_shop_id => v_shop, p_items => jsonb_build_array(v_items -> 0),
      p_expected_total => 1, p_quote_id => v_draft, p_approval_note => 'verify 0203');
    v_fail := v_fail + 1; v_log := v_log || E'T3 FAIL ออกใบได้\n';
  exception when others then
    if sqlstate = 'OQ001'
       and (select status from analytics.oem_quote where id = v_draft) = 'draft'
       and (select string_agg(id::text, ',' order by seq) from analytics.oem_quote_item where quote_id = v_draft) = v_txt
    then v_log := v_log || E'T3 PASS ร่างเดิมไม่ถูกแตะ\n';
    else v_fail := v_fail + 1; v_log := v_log || format(E'T3 FAIL %s %s\n', sqlstate, sqlerrm); end if;
  end;
  begin
    perform analytics.oem_quote_issue_checked(p_shop_id => v_shop, p_items => v_items, p_expected_total => v_total,
      p_quote_id => v_draft, p_discount_thb => v_disc, p_approval_note => 'verify 0203');
    if (select status from analytics.oem_quote where id = v_draft) = 'quoted' then v_log := v_log || E'T3b PASS ร่างออกใบได้\n';
    else v_fail := v_fail + 1; v_log := v_log || E'T3b FAIL สถานะไม่ใช่ quoted\n'; end if;
  exception when others then v_fail := v_fail + 1; v_log := v_log || format(E'T3b FAIL %s %s\n', sqlstate, sqlerrm); end;

  -- T4 ราคาเงินเปลี่ยนจริงหลังจอคำนวณ = ถูกปฏิเสธ
  begin
    select (analytics.oem_price_calc(v_shop, v_items -> 0 -> 'input') -> 'breakdown' -> 'metal' ->> 'per_piece') into v_txt;
    perform analytics.oem_metal_price_set(v_shop, 'silver',
      (select price_thb_per_gram * 1.2 from analytics.oem_metal_price where shop_id = v_shop and metal = 'silver' order by as_of_date desc limit 1),
      (now() at time zone 'Asia/Bangkok')::date, 'manual');
    select sum((analytics.oem_price_calc(v_shop, e -> 'input') -> 'breakdown' ->> 'quote_total')::numeric) - v_disc
      into v_total2 from jsonb_array_elements(v_items) e;
    if v_total2 is not distinct from v_total then
      v_fail := v_fail + 1; v_log := v_log || E'T4 FAIL เปลี่ยนราคาเงินแล้วยอดไม่ขยับ (ทดสอบไม่ได้ผล)\n';
    else
      perform analytics.oem_quote_issue_checked(p_shop_id => v_shop, p_items => v_items, p_expected_total => v_total,
        p_discount_thb => v_disc, p_approval_note => 'verify 0203');
      v_fail := v_fail + 1; v_log := v_log || E'T4 FAIL ออกใบด้วยยอดเก่าได้\n';
    end if;
  exception when others then
    if sqlstate = 'OQ001' then v_log := v_log || E'T4 PASS ราคาเงินเปลี่ยน = ไม่ออกใบ\n';
    else v_fail := v_fail + 1; v_log := v_log || format(E'T4 FAIL %s %s\n', sqlstate, sqlerrm); end if;
  end;

  -- T5 ด่านเดิมยังส่งข้อความของตัวเอง (22023) ไม่ถูกกลบ
  begin
    perform analytics.oem_quote_issue_checked(p_shop_id => v_shop, p_items => v_items, p_expected_total => v_total,
      p_discount_thb => 99999999, p_approval_note => 'verify 0203');
    v_fail := v_fail + 1; v_log := v_log || E'T5 FAIL\n';
  exception when others then
    if sqlstate = '22023' then v_log := v_log || E'T5 PASS ด่านเดิมทำงาน\n';
    else v_fail := v_fail + 1; v_log := v_log || format(E'T5 FAIL %s %s\n', sqlstate, sqlerrm); end if;
  end;

  -- T6 สิทธิ์ + ไม่มี overload
  select count(*) into v_n from pg_proc where pronamespace = 'analytics'::regnamespace and proname = 'oem_quote_issue_checked';
  select p.oid::regprocedure::text into v_txt from pg_proc p where pronamespace = 'analytics'::regnamespace and proname = 'oem_quote_issue_checked' limit 1;
  if v_n = 1
     and not has_function_privilege('anon', v_txt::regprocedure, 'execute')
     and not has_function_privilege('authenticated', v_txt::regprocedure, 'execute')
     and has_function_privilege('service_role', v_txt::regprocedure, 'execute')
  then v_log := v_log || E'T6 PASS สิทธิ์เฉพาะ service_role\n';
  else v_fail := v_fail + 1; v_log := v_log || E'T6 FAIL สิทธิ์/overload\n'; end if;

  raise exception '%', v_log || format('รวม FAIL = %s', v_fail);
end;
$v0203$;

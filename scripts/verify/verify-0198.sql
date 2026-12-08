-- verify-0198.sql — ชุดทดสอบ 0198_seed_content_calendar_2027q1.sql (seed ปฏิทิน content 38 ชิ้น)
-- รัน: node scripts/run-sql.mjs scripts/verify/verify-0198.sql   (ไม่ใส่ --commit — ผลออกทาง error message แล้ว rollback เสมอ)
--
-- สองโหมด:
--   (ก) หลัง apply จริง — รันไฟล์นี้เดี่ยวๆ: ตรวจ 38 ชิ้น/วัน/สถานะ/ประเภท/ด่าน + ชิ้นเก่าไม่ถูกแตะ (เทียบเฉพาะสิ่งที่ตรวจได้ย้อนหลัง)
--   (ข) ซ้อมก่อน apply — ต่อไฟล์เป็น  before-snapshot + 0198 + 0198 (รันซ้ำ) + ไฟล์นี้  ในทรานแซกชันเดียว:
--       before-snapshot เก็บ hash ของแถวที่ไม่ใช่ของ 0198 ลง GUC q1.before แล้วไฟล์นี้เทียบหลัง seed สองรอบ
--       (นี่คือเคส "ของใหม่เจอของเก่า" ข้อ 17 — migration ที่ไม่ UPDATE ย่อมผ่านเทียบ snapshot ง่ายๆ จึงตรวจเพิ่มว่า
--        trigger guard ยังกัน approved ตรงได้ และไม่มี GUC ค้าง)
-- ไม่มีตัวเลขต้นทุน/margin ในไฟล์นี้ · LF

drop table if exists pg_temp._q1_exp;
create temp table _q1_exp (code text, d date) on commit drop;
insert into _q1_exp values
    ('D01', date '2026-12-08'),
    ('D02', date '2026-12-09'),
    ('D03', date '2026-12-10'),
    ('D04', date '2026-12-11'),
    ('D05', date '2026-12-12'),
    ('D06', date '2026-12-12'),
    ('D07', date '2026-12-15'),
    ('D08', date '2026-12-16'),
    ('D09', date '2026-12-16'),
    ('D10', date '2026-12-17'),
    ('D11', date '2026-12-18'),
    ('D12', date '2026-12-19'),
    ('D13', date '2026-12-21'),
    ('D14', date '2026-12-23'),
    ('D15', date '2026-12-25'),
    ('D16', date '2026-12-28'),
    ('D17', date '2026-12-30'),
    ('D18', date '2026-12-30'),
    ('D19', date '2026-12-31'),
    ('J01', date '2027-01-02'),
    ('J02', date '2027-01-05'),
    ('J03', date '2027-01-07'),
    ('J04', date '2027-01-08'),
    ('J05', date '2027-01-09'),
    ('J06', date '2027-01-12'),
    ('J07', date '2027-01-14'),
    ('J08', date '2027-01-15'),
    ('J09', date '2027-01-15'),
    ('J10', date '2027-01-16'),
    ('J11', date '2027-01-18'),
    ('J12', date '2027-01-20'),
    ('J13', date '2027-01-21'),
    ('J14', date '2027-01-22'),
    ('J15', date '2027-01-23'),
    ('J16', date '2027-01-26'),
    ('J17', date '2027-01-28'),
    ('J18', date '2027-01-28'),
    ('J19', date '2027-01-30')
  ;

do $v0198$
declare
  v_log   text := E'\n=== verify-0198 ===\n';
  v_fail  int := 0;
  v_ok    boolean;
  v_shop  uuid := 'a7c850ee-6776-4c3e-ba72-ba9e8caba2b7'::uuid;
  c_names constant text[] := array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)'];
  v_n     int;
  v_n2    int;
  v_txt   text;
  v_before text := current_setting('q1.before', true);
  v_after  text;
  v_step   uuid;
  v_gate_n int;
begin
  -- T1 แคมเปญ 2 ตัว (ชื่อตรง · scheduled · anchor ตรง · content_task/manual)
  select count(*) into v_n from analytics.campaign c
   where c.shop_id = v_shop and c.status = 'scheduled' and c.campaign_type = 'content_task' and c.trigger_kind = 'manual'
     and ((c.name = c_names[1] and c.anchor_date = date '2026-12-08') or (c.name = c_names[2] and c.anchor_date = date '2027-01-02'));
  v_ok := v_n = 2;
  v_log := v_log || case when v_ok then 'T1 PASS' else 'T1 FAIL' end || format(' แคมเปญแผน Q1 = %s (คาด 2 · ไม่ซ้ำ)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T2 step 38 แถว (ธ.ค. 19 + ม.ค. 19) · รหัสชิ้นไม่ซ้ำ
  select count(*), count(distinct left(s.title, 3)) into v_n, v_n2
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names);
  v_ok := v_n = 38 and v_n2 = 38;
  v_log := v_log || case when v_ok then 'T2 PASS' else 'T2 FAIL' end || format(' step=%s รหัสไม่ซ้ำ=%s (คาด 38/38)', v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_names[1];
  select count(*) into v_n2 from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_names[2];
  v_ok := v_n = 19 and v_n2 = 19;
  v_log := v_log || case when v_ok then 'T2b PASS' else 'T2b FAIL' end || format(' ธ.ค.=%s ม.ค.=%s (คาด 19/19)', v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T3 วันที่: anchor + offset ตรงตารางแผน §6.1/§6.2 ทุกชิ้น (รายการคาดสร้างจาก parse ตารางใน md ไม่ใช่พิมพ์มือ)
  select count(*) filter (where c.anchor_date + s.offset_start_days = e.d), count(*) into v_n, v_n2
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
    join _q1_exp e on e.code = left(s.title, 3)
   where c.shop_id = v_shop and c.name = any (c_names);
  v_ok := v_n = 38 and v_n2 = 38;
  v_log := v_log || case when v_ok then 'T3 PASS' else 'T3 FAIL' end || format(' วันที่ตรงแผน %s/%s (คาด 38/38)', v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names)
     and (c.anchor_date + s.offset_start_days <> c.anchor_date + coalesce(s.offset_end_days, s.offset_start_days)
          or extract(dow from c.anchor_date + s.offset_start_days) = 0);
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T3b PASS' else 'T3b FAIL' end || format(' ชิ้นที่ลงวันอาทิตย์/ช่วงวันไม่ใช่วันเดียว = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T4 ไม่มีชิ้นไหนเกิน planned (ไม่ approved/produced/posted/drafting/in_review/cancelled/idea) · projection ตรง
  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names) and s.piece_status is distinct from 'planned';
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T4 PASS' else 'T4 FAIL' end || format(' ชิ้นที่ piece_status <> planned = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names)
     and not ((s.hold_reason is null and s.status = 'scheduled' and s.blocked_reason is null)
           or (s.hold_reason is not null and s.status = 'blocked' and s.blocked_reason = s.hold_reason));
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T4b PASS' else 'T4b FAIL' end || format(' status ไม่ตรง projection (planned→scheduled · hold→blocked) = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T5 artifact: 1 ต่อ step · todo · ไม่มี content_body · clip_brief เฉพาะคลิป และผ่าน validator กลาง
  select count(*), count(*) filter (where a.status = 'todo'), count(*) filter (where a.content_body is not null) into v_n, v_n2, v_gate_n
    from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names);
  v_ok := v_n = 38 and v_n2 = 38 and v_gate_n = 0;
  v_log := v_log || case when v_ok then 'T5 PASS' else 'T5 FAIL' end || format(' artifact=%s todo=%s มี content_body=%s (คาด 38/38/0)', v_n, v_n2, v_gate_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from (select a.step_id from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id
     join analytics.campaign c on c.id = s.campaign_id where c.shop_id = v_shop and c.name = any (c_names)
     group by a.step_id having count(*) <> 1) x;
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T5b PASS' else 'T5b FAIL' end || format(' step ที่ artifact ไม่เท่ากับ 1 = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  v_n := 0; v_n2 := 0;
  for v_step in
    select a.id from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
     where c.shop_id = v_shop and c.name = any (c_names) and a.clip_brief is not null
  loop
    v_n := v_n + 1;
    begin
      perform analytics.assert_clip_brief_valid((select clip_brief from analytics.step_artifact where id = v_step));
    exception when others then v_n2 := v_n2 + 1; end;
  end loop;
  select count(*) into v_gate_n from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names)
     and ((a.artifact_type = 'short_form_clip') <> (a.clip_brief is not null)
          or (a.clip_brief is not null and (a.clip_brief #>> '{shots,0,desc}' is null or btrim(a.clip_brief #>> '{shots,0,desc}') = ''
              or a.clip_brief #>> '{segments,0,line}' is null or a.clip_brief #>> '{segments,2,line}' is null)));
  v_ok := v_n = 31 and v_n2 = 0 and v_gate_n = 0;
  v_log := v_log || case when v_ok then 'T5c PASS' else 'T5c FAIL' end
    || format(' clip_brief=%s ตกวาลิเดเตอร์=%s รูปไม่ครบ/ผิดชนิด=%s (คาด 31/0/0)', v_n, v_n2, v_gate_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T6 event: create 38 + hold 6 · actor system · ไม่มีเหตุการณ์ที่ไปถึง approved/produced/posted
  select count(*) filter (where e.event_kind = 'create'), count(*) filter (where e.event_kind = 'hold'), count(*) into v_n, v_n2, v_gate_n
    from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names);
  v_ok := v_n = 38 and v_n2 = 6 and v_gate_n = 44;
  v_log := v_log || case when v_ok then 'T6 PASS' else 'T6 FAIL' end || format(' event create=%s hold=%s รวม=%s (คาด 38/6/44)', v_n, v_n2, v_gate_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names)
     and (e.actor_role <> 'system' or e.to_status in ('approved', 'produced', 'posted') or e.payload ->> 'seed' is distinct from '0198');
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T6b PASS' else 'T6b FAIL' end || format(' event ที่ actor<>system / ไปถึง approved+ / ไม่มี seed tag = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T7 ไม่มีผลด่านทีมที่ "ผ่าน" ติดมา (ด่านยังไม่ได้รัน = ไม่มีแถว step_gate เลย)
  select count(*) into v_n from analytics.step_gate g join analytics.campaign_step s on s.id = g.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names);
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T7 PASS' else 'T7 FAIL' end || format(' step_gate ของชิ้นแผน Q1 = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T8 ชิ้นเงื่อนไข hold ตรง §6.3 พอดี 6 ชิ้น
  select string_agg(left(s.title, 3), ',' order by left(s.title, 3)) into v_txt
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names) and s.hold_reason is not null and btrim(s.hold_reason) <> '';
  v_ok := v_txt = 'D06,D12,D19,J03,J13,J18';
  v_log := v_log || case when v_ok then 'T8 PASS' else 'T8 FAIL' end || format(' ชิ้น hold = %s (คาด D06,D12,D19,J03,J13,J18)', v_txt) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T9 สัดส่วนตามแผน: หมวด 9/8/8/2/6/5 · ชนิด 31/3/4 · ช่อง · กลุ่มลูกค้า · format §6.3 (F1×7 F2×8 F3×3 F4..F12)
  select string_agg(x.k || '=' || x.n, ' ' order by x.k) into v_txt from (
    select s.content_type_code k, count(*) n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
     where c.shop_id = v_shop and c.name = any (c_names) group by 1) x;
  v_ok := v_txt = 'announce=5 craft=2 customer=6 drive_live=8 knowledge=8 show=9';
  v_log := v_log || case when v_ok then 'T9 PASS' else 'T9 FAIL' end || format(' หมวด: %s', v_txt) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select string_agg(x.k || '/' || x.ch || '/' || x.cg || '=' || x.n, ' ' order by x.k, x.ch, x.cg) into v_txt from (
    select s.piece_kind k, s.channel ch, s.customer_group cg, count(*) n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
     where c.shop_id = v_shop and c.name = any (c_names) group by 1, 2, 3) x;
  v_ok := v_txt = 'ig_fb_post/facebook/jewelry_925=3 line_message/line_oa/jewelry_925=4 short_clip/tiktok/jewelry_925=29 short_clip/tiktok/silver_bar=2';
  v_log := v_log || case when v_ok then 'T9b PASS' else 'T9b FAIL' end || format(' ชนิด/ช่อง/กลุ่ม: %s', v_txt) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select string_agg(x.f || '=' || x.n, ' ' order by x.f) into v_txt from (
    select substring(a.note from ' · (F[0-9]+) · ') f, count(*) n from analytics.step_artifact a
      join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
     where c.shop_id = v_shop and c.name = any (c_names) and substring(a.note from ' · (F[0-9]+) · ') is not null group by 1) x;
  v_ok := v_txt = 'F1=7 F10=1 F11=2 F12=1 F2=8 F3=3 F4=2 F5=2 F6=2 F7=2 F8=2 F9=2';
  v_log := v_log || case when v_ok then 'T9c PASS' else 'T9c FAIL' end || format(' format: %s (คาด 34 คลิป/โพสต์ + LINE 4)', v_txt) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T10 kind↔channel ตามตารางของ 0159 ทุกชิ้น · LINE ส่งทุกคน (all) · ชิ้นอื่นไม่มี line_audience
  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names)
     and (not analytics.content_piece_kind_channel_ok_(s.piece_kind, s.channel)
          or (s.piece_kind = 'line_message') is distinct from coalesce(s.line_audience = 'all', false)
          or (s.piece_kind <> 'line_message' and s.line_audience is not null)
          or s.metric_code is distinct from 'none' or s.customer_group is null or s.start_time is null or s.drafted_by_ai is distinct from true);
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T10 PASS' else 'T10 FAIL' end || format(' ชิ้นที่เกณฑ์ idea→planned ไม่ครบ/ kind-channel ผิด = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T10b โควตา LINE: 28 วันใดๆ ไม่เกิน 2 ครั้งในแผน (§6.3) · รวม 4
  select count(*) into v_n from (
    select c.anchor_date + s.offset_start_days d from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
     where c.shop_id = v_shop and c.name = any (c_names) and s.piece_kind = 'line_message') l1
   where (select count(*) from (
            select c.anchor_date + s.offset_start_days d from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
             where c.shop_id = v_shop and c.name = any (c_names) and s.piece_kind = 'line_message') l2
           where l2.d between l1.d - 27 and l1.d) > 2;
  select count(*) into v_n2 from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names) and s.piece_kind = 'line_message';
  v_ok := v_n = 0 and v_n2 = 4;
  v_log := v_log || case when v_ok then 'T10b PASS' else 'T10b FAIL' end || format(' LINE=%s หน้าต่าง 28 วันเกิน 2 ครั้ง=%s (คาด 4/0)', v_n2, v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T11 content_type: ของเดิม 5 แถวเหมือนเดิมเป๊ะ (ห้าม re-palette) + show ใหม่ สีไม่ชน
  select string_agg(t.code || '|' || t.label_th || '|' || t.color_hex || '|' || t.sort_order || '|' || t.is_active, ' ; ' order by t.sort_order) into v_txt
    from analytics.content_type t where t.code not in ('show', 'story');
  v_ok := v_txt = 'drive_live|พาเข้าไลฟ์|#a2191d|10|true ; knowledge|ความรู้|#1f3a5f|20|true ; craft|ช่าง/โรงงาน|#6b4a2e|30|true ; customer|ลูกค้า/ความสัมพันธ์|#4f7f6a|40|true ; announce|เทศกาล/ประกาศ|#8a8f94|50|true';
  v_log := v_log || case when v_ok then 'T11 PASS' else 'T11 FAIL' end || ' content_type เดิม 5 แถวไม่เปลี่ยน (code/label/สี/ลำดับ/active)' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.content_type t
   where t.code = 'show' and t.is_active and t.label_th = 'โชว์ลาย/การใส่' and t.color_hex ~ '^#[0-9a-f]{6}$'
     and not exists (select 1 from analytics.content_type o where o.code <> 'show' and o.color_hex = t.color_hex);
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T11b PASS' else 'T11b FAIL' end || ' content_type show มี 1 แถว active สีไม่ชนของเดิม' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T12 มองเห็นบนปฏิทินจริง (v_content_piece_calendar) 38 ชิ้น · ไม่มีชิ้นไหนอนุมัติได้ (can_approve) · ไม่มีธง posted
  select count(*), count(*) filter (where p.can_approve), count(*) filter (where p.piece_status <> 'planned') into v_n, v_n2, v_gate_n
    from analytics.v_content_piece_calendar p join analytics.campaign c on c.id = p.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names);
  v_ok := v_n = 38 and v_n2 = 0 and v_gate_n = 0;
  v_log := v_log || case when v_ok then 'T12 PASS' else 'T12 FAIL' end || format(' ปฏิทินเห็น=%s อนุมัติได้=%s ไม่ใช่ planned=%s (คาด 38/0/0)', v_n, v_n2, v_gate_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T13 trigger guard ยังทำงาน: แก้ piece_status เป็น approved ตรงๆ (ไม่ผ่าน RPC) ต้องถูกปฏิเสธ 55000 · GUC ไม่ค้าง
  select s.id into v_step from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_names) order by s.title limit 1;
  begin
    update analytics.campaign_step set piece_status = 'approved' where id = v_step;
    v_ok := false;
  exception when sqlstate '55000' then v_ok := true; end;
  v_log := v_log || case when v_ok then 'T13 PASS' else 'T13 FAIL' end || ' UPDATE piece_status=approved ตรงถูก guard ปฏิเสธ (55000)' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  begin
    insert into analytics.campaign_step (campaign_id, shop_id, seq, step_kind, title, offset_start_days, origin, piece_status)
    select s.campaign_id, s.shop_id, 99, 'content_task', 'x', 0, 'manual', 'approved' from analytics.campaign_step s where s.id = v_step;
    v_ok := false;
  exception when sqlstate '55000' then v_ok := true; end;
  v_log := v_log || case when v_ok then 'T13b PASS' else 'T13b FAIL' end || ' INSERT step ที่ piece_status=approved ตรงถูก guard ปฏิเสธ (55000)' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  v_ok := coalesce(current_setting('c2.piece_rpc', true), '') = '';
  v_log := v_log || case when v_ok then 'T13c PASS' else 'T13c FAIL' end || ' GUC c2.piece_rpc ไม่ค้างหลัง seed' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T14 ข้อความทุกช่องของชิ้นแผน: ไม่มีคำของตัวเลขภายใน / ลิงก์ (TikTok-Shopee ห้ามพาออกนอกแพลตฟอร์ม)
  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
    left join analytics.step_artifact a on a.step_id = s.id
   where c.shop_id = v_shop and c.name = any (c_names)
     and (coalesce(s.title, '') || ' ' || coalesce(s.goal_kpi, '') || ' ' || coalesce(s.hold_reason, '') || ' ' || coalesce(a.note, '') || ' ' || coalesce(a.clip_brief::text, ''))
         ~* '(ต้นทุน|margin|กำเหน็จ|รับซื้อคืน|MOQ|ราคาส่ง|https?:|www\.|line\.me|@[a-z0-9_]{3,})';
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T14 PASS' else 'T14 FAIL' end || format(' ชิ้นที่ข้อความมีคำภายใน/ลิงก์ = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T15 ชิ้นเก่าไม่ถูกแตะ + ฟังก์ชัน/view/ตัวนับเท่าเดิม (โหมดซ้อม: เทียบกับ snapshot ก่อน seed · โหมดหลัง apply: ข้าม + บอกตรงๆ)
  if v_before is null or v_before = '' then
    v_log := v_log || 'T15 SKIP โหมดหลัง apply ไม่มี snapshot ก่อน seed — ใช้ผลซ้อมก่อน apply เป็นหลักฐาน (ดูสรุปส่งมอบ)' || E'\n';
  else
    select (
    (select count(*)::text || ':' || md5(coalesce(string_agg(x, E'
' order by x), '')) from (
       select 'c|' || concat_ws('|', c.id, c.name, c.status, c.anchor_date, c.updated_at) x from analytics.campaign c where c.name <> all (array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)'])
       union all select 's|' || concat_ws('|', s.id, s.campaign_id, s.status, s.piece_status, s.hold_reason, s.title, s.updated_at) from analytics.campaign_step s where s.campaign_id not in (select c2.id from analytics.campaign c2 where c2.name = any (array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)']))
       union all select 'a|' || concat_ws('|', a.id, a.step_id, a.status, a.content_body, a.clip_brief::text, a.updated_at) from analytics.step_artifact a where a.step_id not in (select s2.id from analytics.campaign_step s2 where s2.campaign_id in (select c2.id from analytics.campaign c2 where c2.name = any (array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)'])))
       union all select 'g|' || concat_ws('|', g.step_id, g.gate_kind, g.status, g.passed_at, g.updated_at) from analytics.step_gate g where g.step_id not in (select s2.id from analytics.campaign_step s2 where s2.campaign_id in (select c2.id from analytics.campaign c2 where c2.name = any (array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)'])))
       union all select 'e|' || concat_ws('|', e.id, e.step_id, e.event_kind, e.to_status) from analytics.content_piece_event e where e.step_id not in (select s2.id from analytics.campaign_step s2 where s2.campaign_id in (select c2.id from analytics.campaign c2 where c2.name = any (array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)'])))
       union all select 'p|' || concat_ws('|', p.id, p.status, p.updated_at) from analytics.content_post p
       union all select 'h|' || concat_ws('|', h.id, h.text, h.step_id, h.updated_at) from analytics.content_hook h
       union all select 'sg|' || concat_ws('|', sg.id, sg.status, sg.picked_step_id, sg.updated_at) from analytics.content_signal sg
       union all select 't|' || concat_ws('|', t.code, t.label_th, t.color_hex, t.sort_order, t.is_active) from analytics.content_type t where t.code <> 'show'
     ) q)
    || '|' || (select count(distinct s.updated_at)::text from analytics.campaign_step s where s.campaign_id not in (select c2.id from analytics.campaign c2 where c2.name = any (array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)'])))
    || '|' || (select count(*)::text || ':' || md5(coalesce(string_agg(p.oid::regprocedure::text || '=' || pg_get_functiondef(p.oid), E'
' order by p.oid::regprocedure::text), ''))
                 from pg_proc p where p.pronamespace = 'analytics'::regnamespace and p.prokind = 'f')
    || '|' || (select count(*)::text || ':' || md5(coalesce(string_agg(c.relname || '=' || pg_get_viewdef(c.oid), E'
' order by c.relname), ''))
                 from pg_class c where c.relnamespace = 'analytics'::regnamespace and c.relkind = 'v')
  ) into v_after;
    v_ok := v_after = v_before;
    v_log := v_log || case when v_ok then 'T15 PASS' else 'T15 FAIL' end
      || ' แถวเดิมทุกตาราง content (campaign/step/artifact/gate/event/post/hook/signal/content_type เดิม) + count(distinct updated_at) + ฟังก์ชัน analytics + view analytics เท่าเดิม'
      || case when v_ok then '' else format(E'\n   ก่อน=%s\n   หลัง=%s', v_before, v_after) end || E'\n';
    if not v_ok then v_fail := v_fail + 1; end if;
  end if;

  v_log := v_log || format('=== สรุป FAIL=%s ===', v_fail);
  raise exception '%', v_log;   -- บังคับ rollback + รายงานผล (ข้อ 11)
end;
$v0198$;

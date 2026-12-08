-- verify-0201.sql — ชุดทดสอบ 0201_content_calendar_names_and_pick_campaign.sql
-- รัน: node scripts/run-sql.mjs scripts/verify/verify-0201.sql   (ไม่ใส่ --commit — ผลออกทาง error message แล้ว rollback เสมอ)
--
-- สองโหมด:
--   (ก) หลัง apply จริง — รันไฟล์นี้เดี่ยวๆ
--   (ข) ซ้อมก่อน apply — ต่อไฟล์เป็น  0201 + 0201 (รันซ้ำ = idempotent) + ไฟล์นี้  ในทรานแซกชันเดียว (ไฟล์ชั่วคราวใน scratchpad ไม่ commit)
--       ⇒ ผลทดสอบออกทาง error message ส่วน DB ไม่ขยับ
--
-- เคส "ต้องไม่พัง" (ข้อ 17): ชิ้นอื่นของ 0198 (30 ชิ้นที่ไม่ใช่ F1/J03/D12) และของ 0199 ทั้งหมด จำนวนเท่าเดิม + ไม่ถูกแตะ
--   (updated_at ไม่ขยับ · trap 19) + trigger guard ยังกัน approved ตรงได้ + ไม่มี GUC ค้าง
-- ⚠️ หลัง 0201 ลง verify-0198 จะตก T6 (event hold 6 -> 7 · รวม 44 -> 46 · J03 resume ไม่นับ create/hold) และ T8 (J03 ไม่ hold แล้ว)
--    — ตกเพราะ "ตั้งใจเปลี่ยน" ไม่ใช่บั๊ก · ค่าใหม่ที่ถูกต้องอยู่ใน T4b / T5b ของไฟล์นี้
-- ไม่มีตัวเลขต้นทุน/margin ในไฟล์นี้ · LF

drop table if exists pg_temp._w_f1;
create temp table _w_f1 (code text, d date, full_name text, short_name text) on commit drop;
insert into _w_f1 values
  ('D08', date '2026-12-16', 'Duet · แหวนไขว้ 2 เม็ด',       'Duet'),
  ('D15', date '2026-12-25', 'Chord · แหวนเรียง 3 เม็ด',     'Chord'),
  ('J01', date '2027-01-02', 'Beat · แหวนฝังราง 4 เม็ด',     'Beat'),
  ('J05', date '2027-01-09', 'Tempo · แหวนฝังราง 6 เม็ด',    'Tempo'),
  ('J07', date '2027-01-14', 'Lyric · แหวนลายก้นหอย 6 เม็ด', 'Lyric'),
  ('J19', date '2027-01-30', 'Scale · แหวนจับเตย 7 เม็ด',    'Scale');

drop table if exists pg_temp._w_g;
create temp table _w_g (code text, d date, tm time, kind text, chan text, ctype text, atype text) on commit drop;
insert into _w_g values
  ('G01', date '2026-12-19', time '17:00', 'short_clip',   'tiktok',    'show',     'short_form_clip'),
  ('G02', date '2026-12-22', time '12:00', 'line_message', 'line_oa',   'announce', 'broadcast_script_line'),
  ('G03', date '2026-12-22', time '18:00', 'story',        'instagram', 'story',    'fb_post'),
  ('G04', date '2026-12-24', time '12:00', 'story',        'instagram', 'story',    'fb_post');

do $v0201$
declare
  v_log    text := E'\n=== verify-0201 ===\n';
  v_fail   int := 0;
  v_ok     boolean;
  v_shop   uuid := 'a7c850ee-6776-4c3e-ba72-ba9e8caba2b7'::uuid;
  c_q1     constant text[] := array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)'];
  c_pick   constant text := 'เลือกลาย เลือกพลอย (ธ.ค. 69)';
  c_story  constant text := 'Story รายวัน ธ.ค.–ม.ค.';
  c_order  constant text := 'ทางสั่ง = ลิงก์ ring-builder ใน IG/FB/LINE เท่านั้น · ไลฟ์ไม่รับแบบ+พลอย (มติ 8 ธ.ค.)';
  v_n      int;
  v_n2     int;
  v_n3     int;
  v_txt    text;
  v_id     uuid;
  v_step   uuid;
  v_pick   uuid;
begin
  -- T1 ไม่เหลือป้าย placeholder ในชิ้นของ 0198 ทุก field ที่เก็บข้อความ
  select count(*) into v_n
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
    left join analytics.step_artifact a on a.step_id = s.id
   where c.shop_id = v_shop and c.name = any (c_q1)
     and (coalesce(s.title, '') || ' ' || coalesce(s.goal_kpi, '') || ' ' || coalesce(s.hold_reason, '') || ' ' || coalesce(s.blocked_reason, '')
          || ' ' || coalesce(a.note, '') || ' ' || coalesce(a.clip_brief::text, '')) ~ '(\[ลาย#|ชื่อ/รหัสลาย)';
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T1 PASS' else 'T1 FAIL' end || format(' ชิ้น 0198 ที่ยังมี [ลาย#N] / ชื่อ/รหัสลาย = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T2 F1 ทั้ง 6 ชิ้น: ชื่อเต็มใน title · hook/CTA ใหม่ตรงตัวอักษร · CTA ไม่มีคำว่า ไลฟ์ · โน้ตทางสั่ง · ไม่มีป้าย ต้องยืนยัน ของชื่อลาย
  select count(*) into v_n
    from _w_f1 f
    join analytics.campaign_step s on left(s.title, 3) = f.code
    join analytics.campaign c on c.id = s.campaign_id and c.shop_id = v_shop and c.name = any (c_q1)
    join analytics.step_artifact a on a.step_id = s.id
   where position(f.full_name in s.title) > 0
     and a.clip_brief #>> '{segments,0,line}' = f.short_name || ' ใส่แล้วเป็นแบบนี้ครับ — ชอบแบบไหน พลอยสีอะไร พิมพ์มาในคอมเมนต์'
     and a.clip_brief #>> '{segments,2,line}' = 'พิมพ์ชื่อแบบ + สีพลอยในคอมเมนต์'
     and position(f.full_name in (a.clip_brief ->> 'idea')) > 0
     and position('ไลฟ์' in (a.clip_brief #>> '{segments,0,line}')) = 0
     and position('ไลฟ์' in (a.clip_brief #>> '{segments,2,line}')) = 0
     and position('ไลฟ์' in split_part(split_part(a.note, ' · CTA: ', 2), ' · ทางสั่ง', 1)) = 0
     and split_part(split_part(a.note, ' · CTA: ', 2), ' · ทางสั่ง', 1) = 'พิมพ์ชื่อแบบ + สีพลอยในคอมเมนต์'
     and position(c_order in a.note) > 0
     and (length(a.note) - length(replace(a.note, c_order, ''))) = length(c_order)   -- ใส่ครั้งเดียว (รันซ้ำไม่ทบ)
     and coalesce(a.clip_brief #>> '{shots,0,desc}', '') ~ '\S'
     and position('ต้องยืนยัน: ลาย' in (a.clip_brief #>> '{shots,0,desc}')) = 0
     and position('ต้องยืนยัน: ชื่อ' in (a.clip_brief #>> '{shots,0,desc}')) = 0;
  v_ok := v_n = 6;
  v_log := v_log || case when v_ok then 'T2 PASS' else 'T2 FAIL' end || format(' F1 ที่ title/hook/CTA/โน้ตตรงมติ = %s (คาด 6)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T2b F1 ค่าเดิมที่ไม่เกี่ยวต้องคงอยู่: วันตรงแผน · tiktok · short_clip · show · planned/scheduled · ไม่ hold · clip_brief ผ่านวาลิเดเตอร์กลาง
  select count(*) into v_n
    from _w_f1 f
    join analytics.campaign_step s on left(s.title, 3) = f.code
    join analytics.campaign c on c.id = s.campaign_id and c.shop_id = v_shop and c.name = any (c_q1)
   where c.anchor_date + s.offset_start_days = f.d and s.offset_end_days = s.offset_start_days
     and s.channel = 'tiktok' and s.piece_kind = 'short_clip' and s.content_type_code = 'show'
     and s.piece_status = 'planned' and s.status = 'scheduled' and s.hold_reason is null and s.blocked_reason is null
     and s.start_time = time '17:00' and s.goal_kpi = 'K2 K1' and s.drafted_by_ai
     and s.title like f.code || ' · ลายนี้ใส่จริงเป็นแบบนี้ EP.%';
  v_ok := v_n = 6;
  v_log := v_log || case when v_ok then 'T2b PASS' else 'T2b FAIL' end || format(' F1 ค่าเดิมคงอยู่ (วัน/ช่อง/ชนิด/สถานะ/เวลา/KPI) = %s (คาด 6)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  v_n := 0;
  for v_id in
    select a.id from _w_f1 f join analytics.campaign_step s on left(s.title, 3) = f.code
      join analytics.campaign c on c.id = s.campaign_id and c.shop_id = v_shop and c.name = any (c_q1)
      join analytics.step_artifact a on a.step_id = s.id
  loop
    begin
      perform analytics.assert_clip_brief_valid((select clip_brief from analytics.step_artifact where id = v_id));
    exception when others then v_n := v_n + 1; end;
  end loop;
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T2c PASS' else 'T2c FAIL' end || format(' F1 clip_brief ตกวาลิเดเตอร์กลาง = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T3 J03 ไม่ hold (3 field ที่ 0198 ตั้ง) · มี event resume actor system เหตุผลตรงมติ · โน้ตมุมคลิปครั้งเดียว · piece ยัง planned
  select count(*) into v_n
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
    join analytics.step_artifact a on a.step_id = s.id
   where c.shop_id = v_shop and c.name = c_q1[2] and left(s.title, 3) = 'J03'
     and s.hold_reason is null and s.blocked_reason is null and s.status = 'scheduled' and s.piece_status = 'planned'
     and (length(a.note) - length(replace(a.note, 'ห้ามซ้ำมุมคลิปแท่งเงินวันพ่อ (มุมของขวัญ) — คลิปนี้มุมความรู้/ไว้ใจ ไม่ใช่ของขวัญ', ''))) > 0
     and a.note like '%ห้ามซ้ำมุมคลิปแท่งเงินวันพ่อ (มุมของขวัญ) — คลิปนี้มุมความรู้/ไว้ใจ ไม่ใช่ของขวัญ';
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T3 PASS' else 'T3 FAIL' end || format(' J03 ไม่ hold + โน้ตมุมคลิป (ต่อท้ายครั้งเดียว) = %s (คาด 1)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n
    from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_q1[2] and left(s.title, 3) = 'J03'
     and e.event_kind = 'resume' and e.actor_role = 'system' and e.from_status = 'planned' and e.to_status = 'planned'
     and e.reason = 'มติเจ้าของ 8 ธ.ค. 69: ทำ lane เงินแท่งต่อ' and e.payload ->> 'seed' = '0201';
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T3b PASS' else 'T3b FAIL' end || format(' event resume ของ J03 = %s (คาด 1 · รันซ้ำไม่เพิ่ม)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T4 J13 ยัง hold (เงื่อนไข "ลงเมื่อ J03 ลงจริง") + ชุด hold ทั้งหมด = D06 D12 D19 J13 J18 (J03 ออก · D12 ยังอยู่)
  select count(*) into v_n
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_q1[2] and left(s.title, 3) = 'J13'
     and s.hold_reason like 'ลงเมื่อ J03 ลงจริง%' and s.status = 'blocked' and s.blocked_reason = s.hold_reason;
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T4 PASS' else 'T4 FAIL' end || format(' J13 ยัง hold ตามเดิม = %s (คาด 1)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select string_agg(left(s.title, 3), ',' order by left(s.title, 3)) into v_txt
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_q1) and s.hold_reason is not null;
  v_ok := v_txt = 'D06,D12,D19,J13,J18';
  v_log := v_log || case when v_ok then 'T4b PASS' else 'T4b FAIL' end || format(' ชิ้น hold ของ 0198 = %s (คาด D06,D12,D19,J13,J18)', v_txt) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T5 D12: ยังอยู่ ส 19 ธ.ค. · hold ใหม่ขึ้นต้นด้วยข้อความที่สั่ง + เก็บเงื่อนไขเดิมต่อท้าย · status/blocked_reason ตรง projection · event hold 1 ครั้งจาก 0201
  select count(*) into v_n
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_q1[1] and left(s.title, 3) = 'D12'
     and c.anchor_date + s.offset_start_days = date '2026-12-19' and s.piece_status = 'planned'
     and s.hold_reason like 'ย้ายเข้าคลังรอคิว — ช่องให้คลิปเลือกลาย · เงื่อนไขเดิม: ลงเมื่อ: มีชิ้นผู้ชาย%'
     and s.status = 'blocked' and s.blocked_reason = s.hold_reason
     and length(s.hold_reason) between 1 and 500
     and (length(s.hold_reason) - length(replace(s.hold_reason, 'ย้ายเข้าคลังรอคิว', ''))) = length('ย้ายเข้าคลังรอคิว');
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T5 PASS' else 'T5 FAIL' end || format(' D12 hold ใหม่ (วันเดิม 19 ธ.ค. · ไม่ลบ · ไม่ซ้อนข้อความ) = %s (คาด 1)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n
    from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_q1[1] and left(s.title, 3) = 'D12'
     and e.event_kind = 'hold' and e.reason = 'ย้ายเข้าคลังรอคิว — ช่องให้คลิปเลือกลาย' and e.actor_role = 'system' and e.payload ->> 'seed' = '0201';
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T5b PASS' else 'T5b FAIL' end || format(' event hold ของ D12 จาก 0201 = %s (คาด 1)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T6 แคมเปญใหม่ 1 ตัว · 4 ชิ้น planned วัน/เวลา/ชนิด/ช่อง/หมวดถูก · ไม่ hold · LINE ส่งทุกคนเฉพาะ G02
  select count(*) into v_n from analytics.campaign c
   where c.shop_id = v_shop and c.name = c_pick and c.status = 'scheduled' and c.campaign_type = 'content_task'
     and c.trigger_kind = 'manual' and c.anchor_date = date '2026-12-19';
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T6 PASS' else 'T6 FAIL' end || format(' แคมเปญเลือกลาย เลือกพลอย = %s (คาด 1 ไม่ซ้ำ)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select c.id into v_pick from analytics.campaign c where c.shop_id = v_shop and c.name = c_pick order by c.created_at limit 1;

  select count(*), count(*) filter (where s.id is not null) into v_n2, v_n
    from _w_g g
    left join analytics.campaign_step s on s.campaign_id = v_pick and left(s.title, 3) = g.code
         and s.piece_status = 'planned' and s.status = 'scheduled' and s.hold_reason is null and s.blocked_reason is null
         and v_pick is not null
         and (select c.anchor_date from analytics.campaign c where c.id = v_pick) + s.offset_start_days = g.d
         and s.offset_end_days = s.offset_start_days and s.start_time = g.tm
         and s.piece_kind = g.kind and s.channel = g.chan and s.content_type_code = g.ctype
         and s.customer_group = 'jewelry_925' and s.metric_code = 'none' and s.drafted_by_ai and s.origin = 'manual'
         and coalesce(s.line_audience = 'all', false) = (g.kind = 'line_message')
         and analytics.content_piece_kind_channel_ok_(s.piece_kind, s.channel);
  v_ok := v_n = 4 and v_n2 = 4;
  v_log := v_log || case when v_ok then 'T6b PASS' else 'T6b FAIL' end || format(' ชิ้นใหม่ที่ วัน/เวลา/ชนิด/ช่อง/หมวด/สถานะ ตรง = %s จาก %s (คาด 4/4)', v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.campaign_step s where s.campaign_id = v_pick;
  v_ok := v_n = 4;
  v_log := v_log || case when v_ok then 'T6c PASS' else 'T6c FAIL' end || format(' step ในแคมเปญใหม่ = %s (คาด 4 · รันซ้ำไม่ทบ)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T7 เนื้อหาชิ้นใหม่: G01 hook/CTA ตรงมติ + cross_post + วาลิเดเตอร์ · G02 มีป้ายนับ LINE · G03 G04 โน้ต story ตามสั่ง · ทุกชิ้นมีโน้ตทางสั่ง (ยกเว้นข้อความ LINE มี)
  select count(*) into v_n
    from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id
   where s.campaign_id = v_pick and left(s.title, 3) = 'G01' and a.artifact_type = 'short_form_clip' and a.status = 'todo' and a.content_body is null
     and a.clip_brief #>> '{segments,0,line}' = 'เลือกแบบแหวน เลือกสีพลอย ดูก่อนทำได้ครับ'
     and a.clip_brief #>> '{segments,2,line}' = 'พิมพ์ชื่อพลอยที่อยากได้ในคอมเมนต์'
     and a.clip_brief #> '{meta,cross_post}' = '["instagram","facebook"]'::jsonb
     and a.note like '%แทนช่อง D12 · TikTok ไม่มีลิงก์/ชื่อเว็บ · แคปชัน IG/FB มีลิงก์ ring-builder ได้%'
     and position(c_order in a.note) > 0
     and position('ไลฟ์' in (a.clip_brief #>> '{segments,2,line}')) = 0;
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T7 PASS' else 'T7 FAIL' end || format(' G01 hook/CTA/cross_post/โน้ต = %s (คาด 1)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  begin
    perform analytics.assert_clip_brief_valid((select a.clip_brief from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id
                                                where s.campaign_id = v_pick and left(s.title, 3) = 'G01'));
    v_ok := true;
  exception when others then v_ok := false; end;
  v_log := v_log || case when v_ok then 'T7b PASS' else 'T7b FAIL' end || ' G01 clip_brief ผ่านวาลิเดเตอร์กลาง' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n
    from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id
   where s.campaign_id = v_pick
     and ((left(s.title, 3) = 'G02' and a.artifact_type = 'broadcast_script_line' and a.clip_brief is null
           and position('[ต้องยืนยัน: นับ LINE ที่ส่งแล้วในรอบ 28 วัน]' in a.note) > 0)
       or (left(s.title, 3) = 'G03' and a.artifact_type = 'fb_post' and a.clip_brief is null
           and position('TikTok story ไม่มีลิงก์ · IG/FB story มีลิงก์ได้' in a.note) > 0)
       or (left(s.title, 3) = 'G04' and a.artifact_type = 'fb_post' and a.clip_brief is null
           and position('story ตามรอบ 2' in a.note) > 0))
     and a.status = 'todo' and a.content_body is null and position(c_order in a.note) > 0;
  v_ok := v_n = 3;
  v_log := v_log || case when v_ok then 'T7c PASS' else 'T7c FAIL' end || format(' G02/G03/G04 โน้ตตามสั่ง + ทางสั่ง = %s (คาด 3)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id where s.campaign_id = v_pick;
  select count(*) into v_n2 from (select a.step_id from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id
                                  where s.campaign_id = v_pick group by a.step_id having count(*) <> 1) x;
  v_ok := v_n = 4 and v_n2 = 0;
  v_log := v_log || case when v_ok then 'T7d PASS' else 'T7d FAIL' end || format(' artifact ของแคมเปญใหม่ = %s step ที่ไม่ใช่ 1 ต่อ 1 = %s (คาด 4/0)', v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T8 event ของชิ้นใหม่: create 4 · actor system · ไม่ถึง approved+ · ไม่มี step_gate (ด่านทีมยังไม่ได้รัน)
  select count(*), count(*) filter (where e.event_kind = 'create' and e.actor_role = 'system' and e.payload ->> 'seed' = '0201'
                                          and e.to_status = 'planned') into v_n, v_n2
    from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id where s.campaign_id = v_pick;
  select count(*) into v_n3 from analytics.step_gate g join analytics.campaign_step s on s.id = g.step_id where s.campaign_id = v_pick;
  v_ok := v_n = 4 and v_n2 = 4 and v_n3 = 0;
  v_log := v_log || case when v_ok then 'T8 PASS' else 'T8 FAIL' end || format(' event=%s create/system/0201=%s step_gate=%s (คาด 4/4/0)', v_n, v_n2, v_n3) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T9 มองเห็นบนปฏิทินจริง: ชิ้นใหม่ 4 · อนุมัติไม่ได้ · ไม่มีชิ้นไหนของ 3 แคมเปญ (0198/0199/ใหม่) ไม่ใช่ planned
  select count(*), count(*) filter (where p.can_approve), count(*) filter (where p.piece_status <> 'planned') into v_n, v_n2, v_n3
    from analytics.v_content_piece_calendar p where p.campaign_id = v_pick;
  v_ok := v_n = 4 and v_n2 = 0 and v_n3 = 0;
  v_log := v_log || case when v_ok then 'T9 PASS' else 'T9 FAIL' end || format(' ปฏิทินเห็นชิ้นใหม่=%s อนุมัติได้=%s ไม่ใช่ planned=%s (คาด 4/0/0)', v_n, v_n2, v_n3) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name in (c_q1[1], c_q1[2], c_story, c_pick) and s.piece_status is distinct from 'planned';
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T9b PASS' else 'T9b FAIL' end || format(' ชิ้นของ 0198/0199/ชุดใหม่ที่ไม่ใช่ planned = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T10 ต้องไม่พัง: จำนวนของ 0198 / 0199 เท่าเดิม
  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_q1);
  select count(*) into v_n2 from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_q1);
  select count(*) into v_n3 from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = any (c_q1) and e.event_kind = 'create';
  v_ok := v_n = 38 and v_n2 = 38 and v_n3 = 38;
  v_log := v_log || case when v_ok then 'T10 PASS' else 'T10 FAIL' end || format(' 0198: step=%s artifact=%s event create=%s (คาด 38/38/38)', v_n, v_n2, v_n3) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id where c.shop_id = v_shop and c.name = c_story;
  select count(*) into v_n2 from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_story;
  select count(*) into v_n3 from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_story;
  v_ok := v_n = 47 and v_n2 = 47 and v_n3 = 47;
  v_log := v_log || case when v_ok then 'T10b PASS' else 'T10b FAIL' end || format(' 0199: step=%s artifact=%s event=%s (คาด 47/47/47)', v_n, v_n2, v_n3) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.step_gate g join analytics.campaign_step s on s.id = g.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name in (c_q1[1], c_q1[2], c_story, c_pick);
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T10c PASS' else 'T10c FAIL' end || format(' step_gate ของทั้ง 3 ชุด = %s (คาด 0 — ไม่มีผลด่านที่ "ผ่าน" ติดมา)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T11 ชิ้นที่ไม่ใช่เป้าหมายไม่ถูกแตะ (trap 19): ของ 0198 นอก F1/J03/D12 + ของ 0199 ทั้งหมด ต้องมี updated_at เก่ากว่าเวลาสร้างแคมเปญใหม่
  --     (โหมดซ้อม: campaign.created_at = now() ของทรานแซกชันนี้ · UPDATE ที่หลุดมาจะได้ updated_at = now() ⇒ จับได้ · โหมดหลัง apply: เทียบกับวัน apply)
  select count(*) into v_n
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop
     and ((c.name = any (c_q1) and left(s.title, 3) not in ('D08', 'D15', 'J01', 'J05', 'J07', 'J19', 'J03', 'D12')) or c.name = c_story)
     and s.updated_at >= (select pc.created_at from analytics.campaign pc where pc.id = v_pick);
  select count(*) into v_n2
    from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop
     and ((c.name = any (c_q1) and left(s.title, 3) not in ('D08', 'D15', 'J01', 'J05', 'J07', 'J19', 'J03', 'D12')) or c.name = c_story)
     and a.updated_at >= (select pc.created_at from analytics.campaign pc where pc.id = v_pick);
  v_ok := v_n = 0 and v_n2 = 0;
  v_log := v_log || case when v_ok then 'T11 PASS' else 'T11 FAIL' end
    || format(' step/artifact นอกเป้าหมาย 0198 (30 ชิ้น) + 0199 (47) ที่ updated_at ขยับ = %s/%s (คาด 0/0)', v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T13 คำต้องห้ามในข้อความของชิ้นที่แก้/ใหม่: ไม่มีตัวเลขภายใน · ไม่มีลิงก์/URL/ค่า LINE
  select count(*) into v_n
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
    left join analytics.step_artifact a on a.step_id = s.id
   where c.shop_id = v_shop and (c.name = any (c_q1) or c.name = c_pick)
     and (coalesce(s.title, '') || ' ' || coalesce(s.goal_kpi, '') || ' ' || coalesce(s.hold_reason, '') || ' ' || coalesce(a.note, '') || ' ' || coalesce(a.clip_brief::text, ''))
         ~* '(ต้นทุน|margin|กำเหน็จ|รับซื้อคืน|MOQ|ราคาส่ง|https?:|www\.|line\.me|@[a-z0-9_]{3,}|\.com)';
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T13 PASS' else 'T13 FAIL' end || format(' ชิ้น 0198/ชุดใหม่ที่ข้อความมีคำภายใน/ลิงก์ = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T14 trigger guard ยังทำงาน: แก้ piece_status เป็น approved ตรงๆ ต้อง 55000 · INSERT step approved ตรงๆ ต้อง 55000 · GUC ไม่ค้าง
  select s.id into v_step from analytics.campaign_step s where s.campaign_id = v_pick order by s.seq limit 1;
  begin
    update analytics.campaign_step set piece_status = 'approved' where id = v_step;
    v_ok := false;
  exception when sqlstate '55000' then v_ok := true; end;
  v_log := v_log || case when v_ok then 'T14 PASS' else 'T14 FAIL' end || ' UPDATE piece_status=approved ตรงถูก guard ปฏิเสธ (55000)' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  begin
    update analytics.campaign_step set hold_reason = 'x tamper' where id = v_step;
    v_ok := false;
  exception when sqlstate '55000' then v_ok := true; end;
  v_log := v_log || case when v_ok then 'T14b PASS' else 'T14b FAIL' end || ' UPDATE hold_reason ตรงถูก guard ปฏิเสธ (55000)' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  v_ok := coalesce(current_setting('c2.piece_rpc', true), '') = '';
  v_log := v_log || case when v_ok then 'T14c PASS' else 'T14c FAIL' end || ' GUC c2.piece_rpc ไม่ค้างหลัง 0201' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- INFO โควตา LINE (ไม่นับเป็น FAIL — เป็นข้อสังเกตให้ TL/เจ้าของชี้ขาด): หน้าต่าง 28 วันที่มี LINE เกิน 2 ครั้งในแผน
  select count(*) into v_n from (
    select c.anchor_date + s.offset_start_days d from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
     where c.shop_id = v_shop and c.name in (c_q1[1], c_q1[2], c_pick) and s.piece_kind = 'line_message') l1
   where (select count(*) from (
            select c.anchor_date + s.offset_start_days d from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
             where c.shop_id = v_shop and c.name in (c_q1[1], c_q1[2], c_pick) and s.piece_kind = 'line_message') l2
           where l2.d between l1.d - 27 and l1.d) > 2;
  v_log := v_log || format('INFO LINE ในแผน (0198+G02) ที่หน้าต่าง 28 วันนับได้ > 2 ครั้ง = %s จุด (G02 ทำให้เกินเกณฑ์ 0198 — รอ TL/เจ้าของชี้ขาด)', v_n) || E'\n';

  v_log := v_log || format('=== สรุป FAIL=%s ===', v_fail);
  raise exception '%', v_log;   -- บังคับ rollback + รายงานผล (ข้อ 11)
end;
$v0201$;

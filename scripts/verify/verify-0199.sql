-- verify-0199.sql — ชุดทดสอบ 0199_seed_daily_story_2027q1.sql (Story รายวัน 47 ชิ้น)
-- รัน: node scripts/run-sql.mjs scripts/verify/verify-0199.sql   (ไม่ใส่ --commit — ผลออกทาง error message แล้ว rollback เสมอ)
--
-- สองโหมด:
--   (ก) หลัง apply จริง — รันไฟล์นี้เดี่ยวๆ: ตรวจ 47 ชิ้น/วัน/สถานะ/สี + ชิ้น 0198 ยังเหมือนเดิม (ตามสิ่งที่ตรวจย้อนหลังได้)
--   (ข) ซ้อมก่อน apply — ต่อไฟล์เป็น  verify-0199-before.sql + 0199 + 0199 (รันซ้ำ) + ไฟล์นี้  ในทรานแซกชันเดียว:
--       T15 เทียบ snapshot แถวเดิมทุกตาราง content + ฟังก์ชัน/view หลัง seed สองรอบ (เคส "ของใหม่เจอของเก่า" ข้อ 17)
-- ไม่มีตัวเลขต้นทุน/margin ในไฟล์นี้ · LF

do $v0199$
declare
  v_log   text := E'\n=== verify-0199 ===\n';
  v_fail  int := 0;
  v_ok    boolean;
  v_shop  uuid := 'a7c850ee-6776-4c3e-ba72-ba9e8caba2b7'::uuid;
  c_name  constant text := 'Story รายวัน ธ.ค.–ม.ค.';
  c_q1    constant text[] := array['ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)', 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)'];
  v_n     int;
  v_n2    int;
  v_n3    int;
  v_txt   text;
  v_step  uuid;
  v_before text := current_setting('s199.before', true);
  v_after  text;
begin
  -- T1 แคมเปญเดียว ชื่อตรง · scheduled · anchor ตรง
  select count(*) into v_n from analytics.campaign c
   where c.shop_id = v_shop and c.name = c_name and c.status = 'scheduled' and c.campaign_type = 'content_task'
     and c.trigger_kind = 'manual' and c.anchor_date = date '2026-12-08';
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T1 PASS' else 'T1 FAIL' end || format(' แคมเปญ Story = %s (คาด 1 · ไม่ซ้ำแม้รัน seed สองรอบ)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T2 จำนวนชิ้น = วันจันทร์–เสาร์ทั้งช่วง (คำนวณอิสระจาก generate_series ไม่ใช่เลขที่พิมพ์ตามผล) = 47 · รหัส S01..S47 ไม่ซ้ำ
  select count(*) into v_n2 from generate_series(date '2026-12-08', date '2027-01-31', interval '1 day') g(d) where extract(isodow from g.d) <> 7;
  select count(*), count(distinct left(s.title, 3)) into v_n, v_n3
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id where c.shop_id = v_shop and c.name = c_name;
  v_ok := v_n = 47 and v_n2 = 47 and v_n3 = 47;
  v_log := v_log || case when v_ok then 'T2 PASS' else 'T2 FAIL' end || format(' step=%s วันจันทร์–เสาร์ในช่วง=%s รหัสไม่ซ้ำ=%s (คาด 47/47/47)', v_n, v_n2, v_n3) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T3 วันที่ตรงเซตจันทร์–เสาร์พอดี: ไม่ขาด ไม่เกิน ไม่ซ้ำวัน · ไม่มีอาทิตย์ · ไม่ใช่ช่วงหลายวัน
  select count(*) into v_n from (
    (select (date '2026-12-08' + g.n) d from generate_series(0, date '2027-01-31' - date '2026-12-08') g(n) where extract(isodow from date '2026-12-08' + g.n) <> 7
     except all
     select c.anchor_date + s.offset_start_days from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id where c.shop_id = v_shop and c.name = c_name)
    union all
    (select c.anchor_date + s.offset_start_days from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id where c.shop_id = v_shop and c.name = c_name
     except all
     select (date '2026-12-08' + g.n) from generate_series(0, date '2027-01-31' - date '2026-12-08') g(n) where extract(isodow from date '2026-12-08' + g.n) <> 7)
  ) x;
  select count(*) into v_n2 from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name
     and (extract(isodow from c.anchor_date + s.offset_start_days) = 7 or s.offset_end_days is distinct from s.offset_start_days
          or c.anchor_date + s.offset_start_days not between date '2026-12-08' and date '2027-01-31');
  v_ok := v_n = 0 and v_n2 = 0;
  v_log := v_log || case when v_ok then 'T3 PASS' else 'T3 FAIL' end || format(' วันที่ขาด/เกิน/ซ้ำ=%s · อาทิตย์/ช่วงวัน/นอกช่วง=%s (คาด 0/0)', v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T4 ไม่มีชิ้นไหนเกิน planned + status ตรง projection (planned → scheduled · ไม่มี hold)
  select count(*) filter (where s.piece_status is distinct from 'planned'),
         count(*) filter (where s.status <> 'scheduled' or s.blocked_reason is not null or s.hold_reason is not null)
    into v_n, v_n2
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id where c.shop_id = v_shop and c.name = c_name;
  v_ok := v_n = 0 and v_n2 = 0;
  v_log := v_log || case when v_ok then 'T4 PASS' else 'T4 FAIL' end || format(' piece_status<>planned=%s · status/hold ผิด projection=%s (คาด 0/0)', v_n, v_n2) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T5 ชนิด/ช่อง/ประเภท: story·instagram·story(content_type)·metric none · kind-channel ผ่านตารางของ 0159 · ไม่มี line_audience
  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name
     and (s.piece_kind is distinct from 'story' or s.channel is distinct from 'instagram' or s.content_type_code is distinct from 'story'
          or not analytics.content_piece_kind_channel_ok_(s.piece_kind, s.channel) or s.metric_code is distinct from 'none'
          or s.customer_group is null or s.start_time is null or s.time_slot is null or s.drafted_by_ai is distinct from true
          or s.line_audience is not null or s.origin <> 'manual' or s.goal_kpi is distinct from 'คนตอบโพล + ข้อความตอบกลับ (นับมือ)');
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T5 PASS' else 'T5 FAIL' end || format(' ชิ้นที่ kind/channel/ประเภท/เกณฑ์ idea→planned ไม่ตรง = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T6 artifact: 1 ต่อ step · todo · fb_post · ไม่มี content_body/clip_brief · note ครบ 4 ช่วง + ธีมตรงวัน
  select count(*), count(*) filter (where a.status = 'todo' and a.artifact_type = 'fb_post' and a.content_body is null and a.clip_brief is null and a.generated_by = 'ai_copywriter')
    into v_n, v_n2
    from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name;
  select count(*) into v_n3 from (select a.step_id from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id
     join analytics.campaign c on c.id = s.campaign_id where c.shop_id = v_shop and c.name = c_name group by a.step_id having count(*) <> 1) x;
  v_ok := v_n = 47 and v_n2 = 47 and v_n3 = 0;
  v_log := v_log || case when v_ok then 'T6 PASS' else 'T6 FAIL' end || format(' artifact=%s ถูกชนิด/สถานะ=%s step ที่ไม่ใช่ 1 artifact=%s (คาด 47/47/0)', v_n, v_n2, v_n3) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select count(*) into v_n from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name
     and not (a.note like '%① 11:00–12:00%' and a.note like '%② 14:00–16:00%' and a.note like '%③ 18:00–19:00%' and a.note like '%④ เช้าวันถัดไป (ไม่บังคับ)%'
              and a.note like '%TikTok story ห้ามลิงก์%'
              and a.note like '%เบื้องหลัง: ' || case extract(isodow from c.anchor_date + s.offset_start_days)::int
                  when 1 then 'แพ็กของ' when 2 then 'ช่าง/โรงงาน' when 3 then 'พลอยในกล่อง' when 4 then 'ลูกค้าใส่จริง' when 5 then 'ลายใหม่' when 6 then 'ตอบคอมเมนต์' end || '%');
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T6b PASS' else 'T6b FAIL' end || format(' note ไม่ครบ 4 ช่วง/ธีมไม่ตรงวัน = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T6c เคสธีมที่มีข้อห้ามเฉพาะ: จันทร์ต้องมีกฎห้ามเห็นข้อมูลลูกค้า · พฤหัสต้องมีกฎขออนุญาต
  select count(*) filter (where extract(isodow from c.anchor_date + s.offset_start_days) = 1 and a.note like '%ห้ามเห็นชื่อ/ที่อยู่/เบอร์ลูกค้า%'),
         count(*) filter (where extract(isodow from c.anchor_date + s.offset_start_days) = 4 and a.note like '%ต้องขออนุญาตลูกค้าก่อนลงทุกครั้ง%')
    into v_n, v_n2
    from analytics.step_artifact a join analytics.campaign_step s on s.id = a.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name;
  select count(*) filter (where extract(isodow from g.d) = 1), count(*) filter (where extract(isodow from g.d) = 4) into v_n3, v_txt
    from generate_series(date '2026-12-08', date '2027-01-31', interval '1 day') g(d);
  v_ok := v_n = v_n3 and v_n2 = v_txt::int and v_n3 > 0;
  v_log := v_log || case when v_ok then 'T6c PASS' else 'T6c FAIL' end || format(' กฎจันทร์ %s/%s · กฎพฤหัส %s/%s', v_n, v_n3, v_n2, v_txt) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T7 event: create 47 · actor system · ไม่ไปถึง approved/produced/posted · มี seed tag 0199
  select count(*) filter (where e.event_kind = 'create'), count(*) into v_n, v_n2
    from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name;
  select count(*) into v_n3 from analytics.content_piece_event e join analytics.campaign_step s on s.id = e.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name
     and (e.actor_role <> 'system' or e.to_status in ('approved', 'produced', 'posted') or e.payload ->> 'seed' is distinct from '0199');
  v_ok := v_n = 47 and v_n2 = 47 and v_n3 = 0;
  v_log := v_log || case when v_ok then 'T7 PASS' else 'T7 FAIL' end || format(' event create=%s รวม=%s ที่ผิดกติกา=%s (คาด 47/47/0)', v_n, v_n2, v_n3) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T8 ไม่มีผลด่านทีมที่ "ผ่าน" ติดมา (ไม่มีแถว step_gate = ยังไม่ผ่าน)
  select count(*) into v_n from analytics.step_gate g join analytics.campaign_step s on s.id = g.step_id join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name;
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T8 PASS' else 'T8 FAIL' end || format(' step_gate ของ Story = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T9 content_type: story 1 แถว active สี hex lower-case ไม่ชนสีอื่นทุกแถว · ของเดิม 6 แถวเหมือนเดิมเป๊ะ (ห้าม re-palette)
  select count(*) into v_n from analytics.content_type t
   where t.code = 'story' and t.is_active and t.label_th = 'Story รายวัน' and t.color_hex = '#c47a1a'
     and not exists (select 1 from analytics.content_type o where o.code <> 'story' and o.color_hex = t.color_hex);
  v_ok := v_n = 1;
  v_log := v_log || case when v_ok then 'T9 PASS' else 'T9 FAIL' end || ' content_type story มี 1 แถว active สี #c47a1a ไม่ชนสีอื่น' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  select string_agg(t.code || '|' || t.label_th || '|' || t.color_hex || '|' || t.sort_order || '|' || t.is_active, ' ; ' order by t.sort_order) into v_txt
    from analytics.content_type t where t.code <> 'story';
  v_ok := v_txt = 'show|โชว์ลาย/การใส่|#7b4b94|5|true ; drive_live|พาเข้าไลฟ์|#a2191d|10|true ; knowledge|ความรู้|#1f3a5f|20|true ; craft|ช่าง/โรงงาน|#6b4a2e|30|true ; customer|ลูกค้า/ความสัมพันธ์|#4f7f6a|40|true ; announce|เทศกาล/ประกาศ|#8a8f94|50|true';
  v_log := v_log || case when v_ok then 'T9b PASS' else 'T9b FAIL' end || ' content_type เดิม 6 แถวไม่เปลี่ยน (code/label/สี/ลำดับ/active)' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T10 มองเห็นบนปฏิทินจริง (v_content_piece_calendar) 47 ชิ้น · อนุมัติไม่ได้ · ไม่ใช่ planned = 0
  select count(*), count(*) filter (where p.can_approve), count(*) filter (where p.piece_status <> 'planned') into v_n, v_n2, v_n3
    from analytics.v_content_piece_calendar p join analytics.campaign c on c.id = p.campaign_id
   where c.shop_id = v_shop and c.name = c_name;
  v_ok := v_n = 47 and v_n2 = 0 and v_n3 = 0;
  v_log := v_log || case when v_ok then 'T10 PASS' else 'T10 FAIL' end || format(' ปฏิทินเห็น=%s อนุมัติได้=%s ไม่ใช่ planned=%s (คาด 47/0/0)', v_n, v_n2, v_n3) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T11 trigger guard ยังทำงาน (เคส "ต้องไม่พัง" ของด่านเดิม): UPDATE/INSERT เป็น approved ตรงต้องถูกปฏิเสธ 55000 · GUC ไม่ค้าง
  select s.id into v_step from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop and c.name = c_name order by s.seq limit 1;
  begin
    update analytics.campaign_step set piece_status = 'approved' where id = v_step;
    v_ok := false;
  exception when sqlstate '55000' then v_ok := true; end;
  v_log := v_log || case when v_ok then 'T11 PASS' else 'T11 FAIL' end || ' UPDATE piece_status=approved ตรงถูก guard ปฏิเสธ (55000)' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  begin
    insert into analytics.campaign_step (campaign_id, shop_id, seq, step_kind, title, offset_start_days, origin, piece_status)
    select s.campaign_id, s.shop_id, 99, 'content_task', 'x', 0, 'manual', 'approved' from analytics.campaign_step s where s.id = v_step;
    v_ok := false;
  exception when sqlstate '55000' then v_ok := true; end;
  v_log := v_log || case when v_ok then 'T11b PASS' else 'T11b FAIL' end || ' INSERT step piece_status=approved ตรงถูก guard ปฏิเสธ (55000)' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  v_ok := coalesce(current_setting('c2.piece_rpc', true), '') = '';
  v_log := v_log || case when v_ok then 'T11c PASS' else 'T11c FAIL' end || ' GUC c2.piece_rpc ไม่ค้างหลัง seed' || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T12 ข้อความทุกช่อง: ไม่มีคำตัวเลขภายใน/ลิงก์/ชื่อช่องแชท (TikTok-Shopee ห้ามพาออกนอกแพลตฟอร์ม)
  select count(*) into v_n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
    left join analytics.step_artifact a on a.step_id = s.id
   where c.shop_id = v_shop and c.name = c_name
     and (coalesce(s.title, '') || ' ' || coalesce(s.goal_kpi, '') || ' ' || coalesce(a.note, '') || ' ' || coalesce(c.note, ''))
         ~* '(ต้นทุน|margin|กำเหน็จ|รับซื้อคืน|MOQ|ราคาส่ง|https?:|www\.|line\.me|\.com|@[a-z0-9_]{3,})';
  v_ok := v_n = 0;
  v_log := v_log || case when v_ok then 'T12 PASS' else 'T12 FAIL' end || format(' ชิ้นที่ข้อความมีคำภายใน/ลิงก์ = %s (คาด 0)', v_n) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T13 ชิ้น 0198 ยังอยู่ครบและไม่ถูกจัดเป็น story: 38 ชิ้น · planned ทั้งหมด · หมวดเดิม · hold 6 · ไม่ปนแคมเปญ Story
  select count(*), count(*) filter (where s.hold_reason is not null), count(*) filter (where s.piece_status is distinct from 'planned' or s.content_type_code = 'story')
    into v_n, v_n2, v_n3
    from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id where c.shop_id = v_shop and c.name = any (c_q1);
  select string_agg(x.k || '=' || x.n, ' ' order by x.k) into v_txt from (
    select s.content_type_code k, count(*) n from analytics.campaign_step s join analytics.campaign c on c.id = s.campaign_id
     where c.shop_id = v_shop and c.name = any (c_q1) group by 1) x;
  v_ok := v_n = 38 and v_n2 = 6 and v_n3 = 0 and v_txt = 'announce=5 craft=2 customer=6 drive_live=8 knowledge=8 show=9';
  v_log := v_log || case when v_ok then 'T13 PASS' else 'T13 FAIL' end || format(' ชิ้น 0198 = %s hold=%s ผิด=%s หมวด: %s (คาด 38/6/0 + 5/2/6/8/8/9)', v_n, v_n2, v_n3, v_txt) || E'\n';
  if not v_ok then v_fail := v_fail + 1; end if;

  -- T14 รัน seed ซ้ำ (idempotent): ถ้า seed ถูกรันสองรอบ แถวต้องไม่ซ้ำ — T1/T2/T6/T7 ยืนยันแล้ว (แคมเปญ 1 · step 47 · artifact 47 · event 47)
  -- T15 แถวเดิมทุกตาราง content + ฟังก์ชัน/view ไม่ขยับ (โหมดซ้อม: เทียบ snapshot ก่อน seed · โหมดหลัง apply: ข้าม + บอกตรงๆ)
  if v_before is null or v_before = '' then
    v_log := v_log || 'T15 SKIP โหมดหลัง apply ไม่มี snapshot ก่อน seed — ใช้ผลซ้อมก่อน apply เป็นหลักฐาน' || E'\n';
  else
    v_after := pg_temp.s199_snap();
    v_ok := v_after = v_before;
    v_log := v_log || case when v_ok then 'T15 PASS' else 'T15 FAIL' end
      || ' แถวเดิมทุกตาราง content (campaign/step/artifact/gate/event/post/hook/signal/content_type เดิม) + count(distinct updated_at) + ฟังก์ชัน analytics + view analytics เท่าเดิมหลัง seed สองรอบ'
      || case when v_ok then '' else format(E'\n   ก่อน=%s\n   หลัง=%s', v_before, v_after) end || E'\n';
    if not v_ok then v_fail := v_fail + 1; end if;
  end if;

  v_log := v_log || format('=== สรุป FAIL=%s ===', v_fail);
  raise exception '%', v_log;   -- บังคับ rollback + รายงานผล (ข้อ 11)
end;
$v0199$;

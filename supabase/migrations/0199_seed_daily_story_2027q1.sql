-- 0199_seed_daily_story_2027q1.sql
-- Seed "Story วันนี้" รายวัน จันทร์–เสาร์ 8 ธ.ค. 69 – 31 ม.ค. 70 (47 ชิ้น) ลงบอร์ดปฏิทินในแอป · ต่อจาก 0198
--
-- Why: เจ้าของสั่ง 8 ธ.ค. 69 "ลง Story ง่ายๆ ทุกวัน + ทำแยกสีให้เห็นว่า story" ⇒ 1 ชิ้น/วัน (ไม่แตก 3–4 ชิ้น/วัน เพราะ
-- v_content_piece ช้าเกิน ~200 ชิ้น — D15) · ไม่ลงวันอาทิตย์ (วันถ่าย batch) · 4 ช่วงต่อวันเก็บเป็นข้อความใน note ของชิ้น
-- (artifact ชนิด fb_post ไม่มี clip_brief — step_artifact_clip_brief_type_check อนุญาตเฉพาะ clip) ไม่ใช่ 4 แถว
--
-- สถานะ = 'planned' (ไม่ใช่ idea เพราะ v_content_piece_calendar ซ่อน idea) · ไม่มีชิ้นไหนเป็น approved/posted ·
-- ด่านทีม 3 ด่านยังไม่ได้รัน ⇒ ไม่สร้างแถว step_gate · วิธีเขียนเหมือน 0198: DML ตรงๆ + GUC c2.piece_rpc='1'
-- (ตั้งแล้วล้างใน block เดียว · ไม่ disable trigger) · event actor 'system' (AI/ระบบวางวันเองผ่าน RPC ไม่ได้)
--
-- จุดที่ตัดสินใจเอง:
--   1. แคมเปญเดียว "Story รายวัน ธ.ค.–ม.ค." anchor 2026-12-08 · offset = วันที่ − anchor (0–54) · แยกจากแคมเปญ 0198
--   2. piece_kind 'story' · channel = 'instagram' (ช่องหลัก: kind story ใช้ได้เฉพาะ instagram/facebook ตาม
--      content_piece_kind_channel_ok_) · FB story + TikTok story (เฉพาะช่วง ① ③) บอกไว้ใน note — schema เก็บช่องเดียว
--   3. start_time 11:00 / time_slot 'morning' = ช่วง ① (ช่วงแรกของวัน) · ช่วงอื่นอยู่ใน note
--   4. metric_code 'none' · goal_kpi = "คนตอบโพล + ข้อความตอบกลับ (นับมือ)" (ไม่มี enum ตรง — เหมือน 0198)
--   5. customer_group 'jewelry_925' · drafted_by_ai true · artifact owner 'owner' (เจ้าของเป็นคนลง story เอง) · generated_by 'ai_copywriter'
--   6. ธีมช่อง ② ตามวัน: จ แพ็กของ · อ ช่าง/โรงงาน · พ พลอยในกล่อง · พฤ ลูกค้าใส่จริง · ศ ลายใหม่ · ส ตอบคอมเมนต์
--   7. 15–19 ธ.ค. = โทนนิ่ง [ต้องยืนยัน: พระราชพิธี 15–19 ธ.ค.] (ตาม D07 ของ 0198) · 31 ธ.ค./1 ม.ค. ช่อง ③ ลงเมื่อไลฟ์เกิดจริง
--      [ต้องยืนยัน: ตารางไลฟ์] — เป็นข้อความใน note ไม่ใช่ hold (hold ทั้งชิ้นจะบล็อกช่อง ①② ที่ไม่เกี่ยวด้วย)
--
-- เพิ่ม content_type 'story' (insert only · on conflict do nothing — ห้าม re-palette ของ 0145/0198) สีอำพัน #c47a1a
-- ไม่ชนสีเดิม 6 สี (#a2191d #1f3a5f #6b4a2e #4f7f6a #8a8f94 #7b4b94) · หน้าปฏิทินอ่านสีจาก analytics.content_type ผ่าน
-- getContentTypes() จึงไม่ต้องแก้ UI
-- ไม่มีตัวเลขต้นทุน/margin/ราคา/ลิงก์ในไฟล์นี้ · Idempotent: ข้ามถ้าแคมเปญชื่อเดียวกันมีอยู่แล้ว · ไม่แตะแถวเดิมใดๆ
-- Grant: ไม่มี object ใหม่ ไม่มี grant · ไฟล์ LF · ชุดทดสอบ scripts/verify/verify-0199.sql

insert into analytics.content_type (code, label_th, color_hex, sort_order) values
  ('story', 'Story รายวัน', '#c47a1a', 60)
on conflict (code) do nothing;

do $s199$
declare
  v_shop_id    uuid := 'a7c850ee-6776-4c3e-ba72-ba9e8caba2b7'::uuid;
  c_anchor     constant date := date '2026-12-08';
  c_end        constant date := date '2027-01-31';
  c_name       constant text := 'Story รายวัน ธ.ค.–ม.ค.';
  c_note       constant text := 'Story วันนี้ จันทร์–เสาร์ 8 ธ.ค. 69 – 31 ม.ค. 70 · 1 ชิ้น/วัน (4 ช่วงต่อวันอยู่ใน note ของชิ้น) · '
    || 'เจ้าของสั่ง 8 ธ.ค. 69 · ร่างจากทีม ยังไม่ผ่านด่านทีม (ข้อเท็จจริง · กฎแบรนด์ · ความเสี่ยง) ทุกชิ้นจึงเป็น "วางแผน" ไม่ใช่อนุมัติ · '
    || 'ไม่ลงวันอาทิตย์ (วันถ่าย batch) · KPI: คนตอบโพล + ข้อความตอบกลับ (นับมือ)';
  v_camp       uuid;
  v_steps      int;
  v_arts       int;
  v_events     int;
  v_expect     int;
begin
  if not exists (select 1 from public.shop where id = v_shop_id) then
    raise exception '0199: ไม่พบร้าน % — หยุด (ไม่ seed เงียบๆ)', v_shop_id;
  end if;

  if exists (select 1 from analytics.campaign where shop_id = v_shop_id and name = c_name) then
    raise notice '0199: แคมเปญ "%" มีอยู่แล้ว — ข้าม (idempotent no-op)', c_name;
    return;
  end if;

  insert into analytics.campaign (shop_id, name, campaign_type, trigger_kind, status, anchor_date, note)
  values (v_shop_id, c_name, 'content_task', 'manual', 'scheduled', c_anchor, c_note)
  returning id into v_camp;

  -- แผนรายวัน: ทุกวันจันทร์–เสาร์ในช่วง (isodow 7 = อาทิตย์ ตัดออก) · หายตอนจบทรานแซกชัน
  drop table if exists pg_temp._s_plan;
  create temp table _s_plan on commit drop as
  select row_number() over (order by g.d)::int as seq,
         'S' || lpad((row_number() over (order by g.d))::text, 2, '0') as code,
         g.d,
         extract(isodow from g.d)::int as dow
    from (select c_anchor + n as d from generate_series(0, c_end - c_anchor) n) g
   where extract(isodow from g.d) <> 7;

  alter table _s_plan add column theme text, add column day_th text, add column slot2_gate text, add column day_flag text;

  update _s_plan set
    day_th = case dow when 1 then 'จันทร์' when 2 then 'อังคาร' when 3 then 'พุธ' when 4 then 'พฤหัสบดี' when 5 then 'ศุกร์' else 'เสาร์' end,
    theme = case dow
      when 1 then 'แพ็กของ'
      when 2 then 'ช่าง/โรงงาน'
      when 3 then 'พลอยในกล่อง'
      when 4 then 'ลูกค้าใส่จริง'
      when 5 then 'ลายใหม่'
      else 'ตอบคอมเมนต์' end,
    slot2_gate = case dow
      when 1 then 'ห้ามเห็นชื่อ/ที่อยู่/เบอร์ลูกค้า/ใบปะหน้า ในเฟรม (ปิดหรือเบลอก่อนลงทุกครั้ง)'
      when 2 then 'ช่าง: ยืนยันเคลมงานหล่อ/งานช่างที่พูด + [ต้องยืนยัน: ช่างยินยอมถ่ายมือ/หน้า]'
      when 3 then 'เรียกพลอยตามจริง (CZ ต้องเรียก CZ) · ห้ามเทียบเพชร · ไม่พูดตัวเลขราคา'
      when 4 then 'ต้องขออนุญาตลูกค้าก่อนลงทุกครั้ง · ไม่ได้รับอนุญาต = ข้ามช่อง ② ของวันนั้น · ห้ามเห็นชื่อ/โปรไฟล์ที่ระบุตัวตนโดยไม่ได้ยินยอม'
      when 5 then 'ห้ามรับปากล็อต/วันเข้า/จำนวนที่ยังไม่ยืนยัน · ถ้ายังไม่มีลายใหม่ ใช้ลายที่ลูกค้าถามบ่อยแทน'
      else 'ตอบเฉพาะคำถามที่ยืนยันได้ · ห้ามรับปากลาย/ล็อตใหม่ · ห้ามเปิดชื่อคนคอมเมนต์โดยไม่ได้ยินยอม' end,
    day_flag = case
      when d between date '2026-12-15' and date '2026-12-19'
        then ' · โทนนิ่งช่วง 15–19 ธ.ค. [ต้องยืนยัน: พระราชพิธี 15–19 ธ.ค.] — โพลเรียบๆ ไม่ใส่เสียง/สติกเกอร์ตลก'
      when d in (date '2026-12-31', date '2027-01-01')
        then ' · ช่อง ③ ลงเมื่อไลฟ์คืนนั้นเกิดขึ้นจริงเท่านั้น [ต้องยืนยัน: ตารางไลฟ์ 31 ธ.ค./1 ม.ค.] · ห้ามพูด "ทันปีใหม่"'
      else '' end;

  -- ---- step: ทำซ้ำ content_piece_create (p_date ไม่ null) · GUC เปิดเฉพาะ statement นี้ ----
  perform set_config('c2.piece_rpc', '1', true);
  insert into analytics.campaign_step
    (campaign_id, shop_id, seq, step_kind, title, offset_start_days, offset_end_days, channel, goal_kpi,
     status, blocked_reason, origin, start_time, content_type_code,
     piece_status, hold_reason, piece_kind, time_slot, customer_group, metric_code, drafted_by_ai, line_audience)
  select
    v_camp, v_shop_id, p.seq, 'content_task',
    p.code || ' · Story วันนี้ — ' || p.day_th || ' เบื้องหลัง: ' || p.theme,
    p.d - c_anchor, p.d - c_anchor,
    'instagram', 'คนตอบโพล + ข้อความตอบกลับ (นับมือ)',
    analytics.content_piece_project_('planned'), null,
    'manual', time '11:00', 'story',
    'planned', null, 'story', 'morning', 'jewelry_925', 'none', true, null
  from _s_plan p;
  get diagnostics v_steps = row_count;
  perform set_config('c2.piece_rpc', '', true);

  -- ---- artifact: 1 ชิ้น / step · todo · fb_post (ชนิดของ kind story) · ไม่มี content_body/clip_brief ----
  insert into analytics.step_artifact
    (step_id, shop_id, artifact_type, owner_role, source_doc, status, generated_by, note)
  select
    cs.id, v_shop_id, 'fb_post', 'owner', 'เจ้าของสั่ง 8 ธ.ค. 69 (Story รายวัน)', 'todo', 'ai_copywriter',
    'Story รายวัน (ร่าง · ยังไม่ผ่านด่านทีม) · ' || p.code || ' · ' || p.day_th
      || ' · ช่องหลัก IG story · cross-post FB story + TikTok story เฉพาะช่วง ① ③'
      || ' · ① 11:00–12:00 "ชิ้นของวันนี้" (โพล)'
      || ' · ② 14:00–16:00 เบื้องหลัง: ' || p.theme || ' — ' || p.slot2_gate
      || ' · ③ 18:00–19:00 "คืนนี้ขึ้นไลฟ์" นับถอยหลังไลฟ์ 20:00 (ห้ามพูดราคา/จำนวนเหลือถ้าไม่ได้อ่านจากระบบ)'
      || ' · ④ เช้าวันถัดไป (ไม่บังคับ) ขอบคุณ/ตอบคำถาม'
      || ' · IG/FB ใส่สติกเกอร์ลิงก์ไปเครื่องมือของร้านได้ · TikTok story ห้ามลิงก์/ชื่อเว็บ/ช่องทางแชท (พาออกนอกแพลตฟอร์ม)'
      || ' · KPI: คนตอบโพล + ข้อความตอบกลับ (นับมือ)'
      || p.day_flag
  from _s_plan p
  join analytics.campaign_step cs on cs.campaign_id = v_camp and cs.seq = p.seq;
  get diagnostics v_arts = row_count;

  -- ---- event: create (ทุกชิ้น) ----
  insert into analytics.content_piece_event
    (shop_id, step_id, event_kind, from_status, to_status, reason, actor_role, payload)
  select v_shop_id, cs.id, 'create', null, 'planned',
         'seed Story รายวันตามคำสั่งเจ้าของ 8 ธ.ค. 69 (ร่าง · ยังไม่ผ่านด่านทีม)', 'system',
         jsonb_build_object('seed', '0199', 'plan_code', p.code, 'campaign_id', v_camp, 'wrapper', false)
  from _s_plan p
  join analytics.campaign_step cs on cs.campaign_id = v_camp and cs.seq = p.seq
  order by p.d;
  get diagnostics v_events = row_count;

  -- ---- ด่านท้าย: จำนวนต้องตรงแผน · GUC ต้องถูกล้าง · ไม่มีชิ้นเกิน planned ----
  select count(*) into v_expect from _s_plan;
  if v_expect <> 47 or v_steps <> v_expect or v_arts <> v_expect or v_events <> v_expect then
    raise exception '0199 ด่านท้าย: plan=% step=% artifact=% event=% (คาด 47 ทุกตัว)', v_expect, v_steps, v_arts, v_events;
  end if;
  if coalesce(current_setting('c2.piece_rpc', true), '') <> '' then
    raise exception '0199 ด่านท้าย: GUC c2.piece_rpc ไม่ถูกล้าง';
  end if;
  if exists (select 1 from analytics.campaign_step s where s.campaign_id = v_camp and s.piece_status is distinct from 'planned') then
    raise exception '0199 ด่านท้าย: มีชิ้นที่ไม่ใช่ planned';
  end if;

  raise notice '0199: seed Story รายวัน % ชิ้น · แคมเปญ %', v_steps, v_camp;
end;
$s199$;

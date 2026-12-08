-- 0198_seed_content_calendar_2027q1.sql
-- Seed ปฏิทิน content 8 ธ.ค. 69 – 31 ม.ค. 70 (38 ชิ้น: D01–D19 · J01–J19) ลงบอร์ดปฏิทินในแอป
-- แหล่งข้อมูล: docs/3j-jewelry/marketing/content-strategy-2027q1.md §6.1 §6.2 (กติกา/วิธี seed §6.0 · pillar §4.1)
--
-- Why: เจ้าของสั่ง 7 ธ.ค. 69 "เอาแผนขึ้นปฏิทินก่อน ไม่ต้องมีติ๊กอนุมัติ" ⇒ ทุกชิ้นต้องเห็นบนบอร์ดทันที แต่ด่านทีม
-- (ข้อเท็จจริง · กฎแบรนด์ · ความเสี่ยง) ยังไม่ได้รันสักชิ้น ⇒ ไม่มีชิ้นไหนเป็น approved/posted ได้
--
-- สถานะ = 'planned' (ไม่ใช่ 'idea'): v_content_piece_calendar ซ่อน idea (R18) ถ้าลง idea แผนจะไม่โผล่บนปฏิทิน ·
-- planned = ขั้นแรกสุดที่มีวันและยังไม่ต้องอนุมัติ — ผ่านเกณฑ์เดียวกับ content_piece_advance idea→planned
-- (วัน · piece_kind · channel · customer_group · metric_code มีครบ · metric_code='none' เลยไม่ต้องมี hypothesis/baseline)
--
-- วิธีเขียน: ทำซ้ำสิ่งที่ content_piece_create(p_date ไม่ null) ทำ (wrapper campaign → step ที่ piece_status='planned' →
-- artifact todo → event create) ด้วย DML ใน migration แทนการเรียก RPC เพราะ RPC ต้อง crm_require_owner_admin(auth.uid())
-- และ actor 'ai' วางวันเองไม่ได้ (ข้อ design: AI/ระบบวางปฏิทินเองไม่ได้) — ที่นี่เจ้าของสั่งวางทั้งก้อนเอง จึงบันทึก
-- event เป็น actor 'system' + reason ระบุคำสั่ง ไม่แอบอ้างเป็น 'owner'
-- ผ่าน trigger trg_campaign_step_piece_status_guard ด้วย GUC c2.piece_rpc='1' (ตั้งแล้วล้างภายใน block เดียว — แบบเดียวกับ
-- 0159 backfill) · ไม่ disable trigger · ไม่แตะ content_piece_advance · ไม่มีชิ้นไหนเดินเกิน planned
--
-- จุดที่ตัดสินใจเอง (รายละเอียดในสรุปส่งมอบ):
--   1. แคมเปญ 2 ตัวตามเดือน (ธ.ค./ม.ค.) anchor 2026-12-08 / 2027-01-02 · step.offset = วันที่ − anchor · ไม่ใช่ 38 wrapper
--   2. ช่องทางหลายช่อง (TikTok + IG + FB) → channel = ช่องหลัก 'tiktok' · IG/FB cross-post เก็บใน clip_brief.meta.cross_post
--      · ชิ้น IG + FB ล้วน → channel 'facebook' (แบบเดียวกับ 0120) piece_kind ig_fb_post
--   3. metric_code = 'none' ทุกชิ้น (ตัวชี้วัดของแผนคือ K1–K5 ไม่ตรง enum save_rate/share_rate/peak_viewers/line_reply_count ·
--      ไม่มีค่าฐาน/เกณฑ์ที่เคาะแล้ว) · K-code เก็บใน step.goal_kpi (free text) + clip_brief.meta.primary_metric
--   4. customer_group: persona B (เงินแท่ง) = silver_bar · A และ A+B (LINE ส่งทุกคน) = jewelry_925 (enum มีค่าเดียวต่อชิ้น)
--   5. ชิ้น "เงื่อนไข" ตาม §6.3 (D06 D12 D19 J03 J13 J18) = hold overlay (hold_reason + status blocked + event hold) —
--      ยังอยู่บนปฏิทินพร้อมป้าย "รอเงื่อนไข" ไม่ใช่ถูกตัดทิ้ง · piece_status ยังเป็น planned
--   6. drafted_by_ai = true + artifact.generated_by = 'ai_copywriter' (แผนร่างโดย content-strategist — ไม่แอบอ้างว่าคนร่าง)
--   7. hook/CTA ของคลิป → clip_brief.segments (hook/close) · ชิ้นข้อความ (FB/LINE) ไม่ลง content_body (ยังไม่มีบท —
--      กันเอา hook ของแผนไปเป็นข้อความที่ "ดูเหมือนจบแล้ว") เก็บใน artifact.note · ป้าย "[ต้องยืนยัน: …]" ที่อยู่ในวัตถุดิบ
--      ของคลิปไปอยู่ clip_brief.shots[].desc (ระบบ extract รายการยืนยันตอนส่งตรวจ) · ของชิ้นข้อความอยู่ใน note เท่านั้น
--   8. ไม่สร้างแถว step_gate: ด่านทีม 3 ด่านยังไม่ได้รัน (ไม่มีแถว = ยังไม่ผ่าน) · ด่านเพิ่มเติม (ช่าง/ลงทุน/ยินยอม) อยู่ใน note
--
-- เพิ่ม content_type 'show' (insert only · on conflict do nothing — ห้าม re-palette ของ 0145)
-- ไม่มีตัวเลขต้นทุน/margin/ส่วนต่างรับซื้อคืนในไฟล์นี้ (ต้นฉบับแผนไม่มีอยู่แล้ว)
-- Idempotent: ข้ามแคมเปญที่ชื่อเดียวกันมีอยู่แล้ว (shop เดียวกัน) · ไม่แตะแถวเดิมใดๆ
-- Grant: ไม่มี object ใหม่ ไม่มี grant — ตาราง content_type มี grant ของ 0145 แล้ว
-- ไฟล์ LF · ชุดทดสอบ scripts/verify/verify-0198.sql

insert into analytics.content_type (code, label_th, color_hex, sort_order) values
  ('show', 'โชว์ลาย/การใส่', '#7b4b94', 5)
on conflict (code) do nothing;

do $q1$
declare
  v_shop_id    uuid := 'a7c850ee-6776-4c3e-ba72-ba9e8caba2b7'::uuid;
  c_doc        constant text := 'docs/3j-jewelry/marketing/content-strategy-2027q1.md';
  c_anchor_dec constant date := date '2026-12-08';
  c_anchor_jan constant date := date '2027-01-02';
  c_name_dec   constant text := 'ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)';
  c_name_jan   constant text := 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)';
  c_note       constant text := 'แผนคอนเทนต์ 90 วัน (8 ธ.ค. 69 – 8 มี.ค. 70) ตาม ' || 'docs/3j-jewelry/marketing/content-strategy-2027q1.md §6 · '
    || 'ร่างจากทีม ยังไม่ผ่านด่านทีม (ข้อเท็จจริง · กฎแบรนด์ · ความเสี่ยง) ทุกชิ้นจึงเป็น "วางแผน" ไม่ใช่อนุมัติ · '
    || 'เจ้าของสั่ง 7 ธ.ค. 69 ให้ขึ้นปฏิทินทั้งก้อนโดยไม่ต้องไล่ติ๊กอนุมัติรายชิ้น · '
    || 'KPI code: K1 ออเดอร์/ชม.ไลฟ์คืนที่ลง · K2 คอมเมนต์ชื่อลาย/พลอย (นับมือ) · K3 คำถาม/ทัก · K4 ดูจนจบ/save/share · K5 กลับมา (LINE/ซื้อซ้ำ)';
  v_dec        uuid;
  v_jan        uuid;
  v_new        text[] := '{}';
  v_steps      int;
  v_arts       int;
  v_events     int;
  v_holds      int;
  v_expect     int;
  v_expect_h   int;
begin
  if not exists (select 1 from public.shop where id = v_shop_id) then
    raise exception '0198: ไม่พบร้าน % — หยุด (ไม่ seed เงียบๆ)', v_shop_id;
  end if;

  if not exists (select 1 from analytics.campaign where shop_id = v_shop_id and name = c_name_dec) then
    insert into analytics.campaign (shop_id, name, campaign_type, trigger_kind, status, anchor_date, note)
    values (v_shop_id, c_name_dec, 'content_task', 'manual', 'scheduled', c_anchor_dec, c_note)
    returning id into v_dec;
    v_new := array_append(v_new, 'dec');
  end if;
  if not exists (select 1 from analytics.campaign where shop_id = v_shop_id and name = c_name_jan) then
    insert into analytics.campaign (shop_id, name, campaign_type, trigger_kind, status, anchor_date, note)
    values (v_shop_id, c_name_jan, 'content_task', 'manual', 'scheduled', c_anchor_jan, c_note)
    returning id into v_jan;
    v_new := array_append(v_new, 'jan');
  end if;
  if cardinality(v_new) = 0 then
    raise notice '0198: แคมเปญแผน Q1 มีอยู่แล้วทั้งสองเดือน — ข้าม (idempotent no-op)';
    return;
  end if;

  -- ตารางแผน 38 แถว (ชั่วคราว — หายตอนจบทรานแซกชัน) · คอลัมน์ตามตาราง §6.1/§6.2 ของแผนทุกตัวอักษร
  -- (chn: T = TikTok · TIF = TikTok + IG + FB · IF = IG + FB · L = LINE) · hold = เหตุผลรอเงื่อนไข (null = ไม่รอ)
  drop table if exists pg_temp._q1_plan;
  create temp table _q1_plan (
    camp text, seq int, code text, d date, chn text, tm text, fmt text, ep text, topic text, pil text, jny text,
    per text, hook text, cta text, cat text, scr text, gates text, kpi text, mat text, hold text
  ) on commit drop;

  insert into _q1_plan values
    ('dec', 1, 'D01', date '2026-12-08', 'T', '17:00', 'F1', 'ลายนี้ใส่จริงเป็นแบบนี้ EP.1', 'เม็ดเดี่ยว 6 เตย เลือกพลอยได้ 6 แบบ', 'P1', 'J2', 'A', 'อยากได้แหวนเรียบๆ ใส่ได้ทุกวัน แต่ไม่รู้จะเลือกพลอยไหนดีครับ', 'พิมพ์ชื่อพลอยที่ชอบ · เจอกันไลฟ์คืนนี้', 'show', 'มีบทแล้ว (v12)', 'ข้อเท็จจริง+แบรนด์+ความเสี่ยง · ยืนยันราคา/พรีออเดอร์ 21 วัน ตาม [ต้องยืนยัน] ท้าย v12', 'K2 K1', 'ถ่าย/ตัดจากรอบ 6 ธ.ค. [ต้องยืนยัน: ถ่ายแล้วหรือยัง] · ไม่ใช้ภาคผนวกโปร', null),
    ('dec', 2, 'D02', date '2026-12-09', 'T', '17:00', 'F3', 'รู้ก่อนซื้อ #1', 'เงินแท้ก็ดำได้ — ดำเพราะอะไร ดูแลยังไง', 'P3', 'J3', 'A', 'เงินแท้ก็ดำได้ครับ — แต่ดำเพราะอะไร และดูแลยังไง', 'save ไว้ · ถามเพิ่มในไลฟ์', 'knowledge', 'มีบท (ปฏิทิน ต.ค. srt 04/V8) — re-verify', 'ช่าง + 3 ด่าน (ห้าม "ไม่ดำแน่นอน" "ไม่แพ้ผิว")', 'K4 K3', 'ถ่ายโต๊ะเดียว 30–40 นาที [ต้องยืนยัน: เคยถ่ายไว้แล้วไหม — ถ้ามีใช้ซ้ำ]', null),
    ('dec', 3, 'D03', date '2026-12-10', 'T', '17:00', 'F2', 'คืนนี้ขึ้นไลฟ์', '3 ชิ้นบนโต๊ะ 20 วิ (วันรัฐธรรมนูญ คนอยู่บ้านเย็น [สมมติฐาน])', 'P2', 'J4', 'A', 'คืนนี้ขึ้นไลฟ์ 3 ชิ้นนี้ครับ', 'เจอกัน 20:00', 'drive_live', 'ไม่ต้องบท (สดหน้างาน)', 'ไม่ต้อง (ไม่มีราคา/เคลม)', 'K1', 'โฮสต์/เจ้าของถ่าย 5 นาที ก่อนไลฟ์', null),
    ('dec', 4, 'D04', date '2026-12-11', 'T', '17:00', 'F4', 'จากเบ้าถึงนิ้ว #1', 'ลายเล็กๆ หล่อออกมาคมแค่ไหน (โรงงาน 30 ปี)', 'P4', 'J3', 'A', 'ลายเล็กขนาดนี้ หล่อออกมาแล้วดีเทลไม่หายครับ', 'ลายนี้ไลฟ์คืนนี้ · ชอบลายไหนพิมพ์ชื่อ', 'craft', 'ต้องเขียน', 'ช่าง (ยืนยันเคลมงานหล่อ) + 3 ด่าน', 'K4 K2', 'macro ชิ้นหล่อดิบ→ขัดเสร็จ ลายเดียวกับ D01/D08 · ต้องถ่ายรอบ 6 ธ.ค. [ต้องยืนยัน: ถ่ายแล้วไหม — ไม่มี = เลื่อน D04 ไปแทน D06 (ส 12) หรือ D13]', null),
    ('dec', 5, 'D05', date '2026-12-12', 'IF', '12:00', 'F7', 'วัดไซซ์ก่อนสั่ง #1', 'screen-record วิธีวัดไซซ์แหวน', 'P3', 'J3', 'A', 'ก่อนสั่งแหวน วัดไซซ์ก่อนนะครับ — วัดแบบนี้', 'บันทึกไว้ · ทักข้อความถามไซซ์', 'knowledge', 'ต้องเขียน', '3 ด่าน (ช่องนี้ใส่ชื่อ/ลิงก์เครื่องมือได้ — TikTok/Shopee ห้าม)', 'K3 K4', 'อัดหน้าจอมือถือ 10 นาที [ต้องยืนยัน: กฎปัดไซซ์ที่ร้านใช้]', null),
    ('dec', 6, 'D06', date '2026-12-12', 'T', '17:00', 'F5', 'ตอบคอมเมนต์ #1', 'ตอบคำถามที่ถามบ่อยจากคลิปทับทิมอาม่า (v11)', 'P5', 'J3', 'A', 'คอมเมนต์ที่ถามบ่อยสุดจากคลิปกล่องอาม่า ตอบรวมให้ครับ', 'ถามเพิ่มได้ในไลฟ์', 'customer', 'เงื่อนไข — ต้องเขียน', '3 ด่าน (ห้ามรับปากล็อตใหม่/ตอบใบเซอร์เกินที่ยืนยัน)', 'K3 K1', 'ลงเมื่อ: v11 มีคอมเมนต์ถามซ้ำ ≥3 ข้อ และตะกร้ายังมีของ · ไม่เข้า = ข้าม · ใช้ภาพเดิม ไม่ถ่ายใหม่', 'ลงเมื่อ: v11 มีคอมเมนต์ถามซ้ำ 3 ข้อขึ้นไป และตะกร้ายังมีของ · ไม่เข้า = ข้าม (แผน §6.3)'),
    ('dec', 7, 'D07', date '2026-12-15', 'T', '17:00', 'F2', 'คืนนี้ขึ้นไลฟ์', 'เงินเดือนออกคืนแรก — 3 ชิ้นบนโต๊ะ (โทนนิ่ง)', 'P2', 'J4', 'A', 'คืนนี้ขึ้นไลฟ์ 3 ชิ้นนี้ครับ', 'เจอกัน 20:00', 'drive_live', 'ไม่ต้องบท (สดหน้างาน)', 'ไม่ต้อง · โทนนิ่งช่วง 15–19 ธ.ค. [ต้องยืนยัน: พระราชพิธี 15–19 ธ.ค.]', 'K1', 'ถ่ายหน้างาน 5 นาที', null),
    ('dec', 8, 'D08', date '2026-12-16', 'T', '17:00', 'F1', 'ลายนี้ใส่จริงเป็นแบบนี้ EP.2', '[ลาย#2] — ใส่จริง 3 มุม', 'P1', 'J2', 'A', '[ลาย#2] ใส่แล้วเป็นแบบนี้ครับ — ชอบลายไหนพิมพ์ชื่อลายมา', 'พิมพ์ชื่อลาย · ไลฟ์คืนนี้', 'show', 'ต้องเขียน (Maz — เฟรมเดียวกับ v12)', '3 ด่าน', 'K2 K1', 'ลายที่ 2 = [ต้องยืนยัน: ชื่อ/รหัสลาย] · ถ่ายรอบ 13 ธ.ค.', null),
    ('dec', 9, 'D09', date '2026-12-16', 'L', '12:00', null, 'LINE 1/4', 'ข้อความเงินเดือนออก: ลายที่ขึ้นไลฟ์สัปดาห์นี้ + ไลฟ์ทุกคืน 20:00', 'P2', 'J4', 'A+B', '(copy ทั่วไป อ่านเข้าใจได้ทั้งลูกค้าใหม่/เก่า/สาย 925/เงินแท่ง)', 'ไลฟ์คืนนี้ 20:00', 'announce', 'ต้องเขียน', '3 ด่าน · ส่งทุกคน (ไม่ใช่ส่วนลด/exclusive) · [ต้องยืนยัน: ตัวนับ LINE 28 วันล่าสุดก่อน 8 ธ.ค. + โควตาข้อความของแพ็กเกจ]', 'K5 K1', 'ภาพ 1:1 จากเฟรมคลิป D08', null),
    ('dec', 10, 'D10', date '2026-12-17', 'T', '17:00', 'F2', 'คืนนี้ขึ้นไลฟ์', 'เงินเดือนคืน 3 — 3 ชิ้น', 'P2', 'J4', 'A', 'คืนนี้ขึ้นไลฟ์ 3 ชิ้นนี้ครับ', 'เจอกัน 20:00', 'drive_live', 'ไม่ต้องบท (สดหน้างาน)', 'ไม่ต้อง', 'K1', 'ถ่ายหน้างาน 5 นาที', null),
    ('dec', 11, 'D11', date '2026-12-18', 'T', '17:00', 'F2', 'คืนนี้ขึ้นไลฟ์', 'เงินเดือนคืนสุดท้าย — ชิ้นที่ถูกถามมากสุดสัปดาห์นี้', 'P2', 'J4', 'A', 'ชิ้นที่ถูกถามมากสุดสัปดาห์นี้ ขึ้นไลฟ์คืนนี้ครับ', 'เจอกัน 20:00', 'drive_live', 'ไม่ต้องบท (สดหน้างาน)', 'ไม่ต้อง · ห้ามพูดจำนวนเหลือ/ราคาถ้าไม่ได้อ่านจากระบบ', 'K1 K2', 'ถ่ายหน้างาน 5 นาที', null),
    ('dec', 12, 'D12', date '2026-12-19', 'TIF', '17:00', 'F9', 'ใส่คู่กันยังไง #1', 'ลุคผู้ชายใส่เงิน 925 (ชั้น B — ห้ามคำวันพ่อ)', 'P1', 'J2', 'A', 'ผู้ชายใส่เงินให้ดูเรียบ ใส่แบบนี้ครับ', 'save · บอกชื่อลายที่ชอบ', 'show', 'เงื่อนไข — ต้องเขียน', '3 ด่าน', 'K4 K2', 'ลงเมื่อ: มีชิ้นผู้ชาย + คนใส่ · ไม่มี = เปลี่ยนเป็นแหวนเรียบซ้อน 2 วง (ผู้หญิง) · ไม่ซื้อของเพิ่มเพื่อคลิป', 'ลงเมื่อ: มีชิ้นผู้ชาย + คนใส่ · ไม่มี = เปลี่ยนเป็นแหวนเรียบซ้อน 2 วง (ผู้หญิง) (แผน §6.3)'),
    ('dec', 13, 'D13', date '2026-12-21', 'T', '17:00', 'F4', 'จากเบ้าถึงนิ้ว #2', 'ขั้นตอนขัด/ฝังพลอย มือช่าง', 'P4', 'J1', 'A', 'กว่าจะได้แหวนหนึ่งวง ต้องผ่านมือช่างแบบนี้ครับ', 'ลายนี้ไลฟ์คืนนี้', 'craft', 'ต้องเขียน', 'ช่าง + 3 ด่าน', 'K4', 'ถ่ายโรงงานอา 20 ธ.ค. · [ต้องยืนยัน: ช่างยินยอมถ่ายมือ]', null),
    ('dec', 14, 'D14', date '2026-12-23', 'T', '17:00', 'F12', 'ขอบคุณ', 'ขอบคุณลูกค้าปีนี้', 'P5', 'J5', 'A', 'ปีนี้ขอบคุณทุกคนที่อยู่ในห้องไลฟ์ด้วยกันครับ', 'ลายที่อยากให้ทำเพิ่ม บอกในคอมเมนต์', 'customer', 'ต้องเขียน (สั้น)', '3 ด่าน · ยินยอม ถ้าใช้ข้อความ/ภาพลูกค้า', 'K2 K5', 'โต๊ะไลฟ์ + เสียงขอบคุณ 15 วิ · ไม่มีรีวิวที่ขอแล้ว = ใช้ข้อความขอบคุณล้วน', null),
    ('dec', 15, 'D15', date '2026-12-25', 'TIF', '17:00', 'F1', 'ลายนี้ใส่จริงเป็นแบบนี้ EP.3', '[ลาย#3] — ใส่จริง 3 มุม', 'P1', 'J2', 'A', '[ลาย#3] ใส่แล้วเป็นแบบนี้ครับ — ชอบลายไหนพิมพ์ชื่อลายมา', 'พิมพ์ชื่อลาย · ไลฟ์คืนนี้', 'show', 'ต้องเขียน', '3 ด่าน', 'K2 K1', 'ถ่ายรอบ 20 ธ.ค. [ต้องยืนยัน: ลาย#3] · IG/FB = cross-post (ช่องทาง IG/FB ของสัปดาห์)', null),
    ('dec', 16, 'D16', date '2026-12-28', 'T', '17:00', 'F10', 'บอกตรงๆ #1', 'CZ ไม่ใช่เพชร — ร้านระบุชัดทุกครั้ง', 'P3', 'J3', 'A', 'บอกตรงๆ ครับ — CZ ไม่ใช่เพชร และเราบอกชัดทุกครั้งว่าชิ้นไหนคืออะไร', 'ถามเพิ่มได้ในไลฟ์', 'knowledge', 'ต้องเขียน', '3 ด่าน (ห้ามตัวเลขราคา · ห้ามเทียบเพชร)', 'K4 K3', 'ถ่ายชิ้น CZ จริง+ป้ายระบุ · รอบ 27 ธ.ค.', null),
    ('dec', 17, 'D17', date '2026-12-30', 'TIF', '17:00', 'F6', 'ลายยอดขอ ธ.ค.', '3 ลายที่ถูกขอมากสุดเดือนนี้ (อิงคอมเมนต์ ไม่โชว์ยอดขาย)', 'P5', 'J5', 'A', '3 ลายที่ถูกขอมากสุดในไลฟ์เดือนนี้ครับ', 'ลายไหนอยากให้กลับมา พิมพ์ชื่อลาย · สุขสันต์ปีใหม่', 'customer', 'ต้องเขียน', '3 ด่าน (ห้ามตัวเลขยอด/จำนวนเหลือ · ห้ามผูกโปร)', 'K2 K5', 'ชีตนับคอมเมนต์ชื่อลาย ธ.ค. จาก D01 D08 D15 · [ต้องยืนยัน: มีบริการสลักชื่อไหม]', null),
    ('dec', 18, 'D18', date '2026-12-30', 'L', '12:00', null, 'LINE 2/4', 'ทักทายปีใหม่ + 3 ลายยอดขอเดือนนี้', 'P6', 'J5', 'A+B', '(ทักทายสั้น ไม่ผูกโปร อ่านเข้าใจได้ทุกกลุ่ม)', 'ไลฟ์ทุกคืน 20:00', 'announce', 'ต้องเขียน', '3 ด่าน · ส่งทุกคน', 'K5', 'ภาพจาก D17', null),
    ('dec', 19, 'D19', date '2026-12-31', 'T', '17:00', 'F2', 'คืนนี้ขึ้นไลฟ์', 'ไลฟ์ส่งท้ายปี 3 ชิ้น', 'P2', 'J4', 'A', 'คืนสุดท้ายของปี ขึ้นไลฟ์ 3 ชิ้นนี้ครับ', 'เจอกัน 20:00', 'drive_live', 'เงื่อนไข — ไม่ต้องบท', 'ไม่ต้อง', 'K1', 'ลงเมื่อ ไลฟ์ 31 ธ.ค. จริง [ต้องยืนยัน: ตารางไลฟ์ 31 ธ.ค./1 ม.ค.] · ห้ามพูด "ทันปีใหม่"', 'ลงเมื่อไลฟ์ 31 ธ.ค. เกิดขึ้นจริง — รอยืนยันตารางไลฟ์ 31 ธ.ค./1 ม.ค. (แผน §6.3)'),
    ('jan', 1, 'J01', date '2027-01-02', 'T', '17:00', 'F1', 'ลายนี้ใส่จริงเป็นแบบนี้ EP.4', '[ลาย#4] — ใส่จริง 3 มุม', 'P1', 'J2', 'A', '[ลาย#4] ใส่แล้วเป็นแบบนี้ครับ — ชอบลายไหนพิมพ์ชื่อลายมา', 'พิมพ์ชื่อลาย · ไลฟ์คืนนี้', 'show', 'ต้องเขียน', '3 ด่าน', 'K2 K1', 'ถ่ายรอบ 27 ธ.ค. [ต้องยืนยัน: ลาย#4] · วันหยุดยาว [สมมติฐาน: คนอยู่บ้านเย็น]', null),
    ('jan', 2, 'J02', date '2027-01-05', 'T', '17:00', 'F3', 'รู้ก่อนซื้อ #2', '925 คืออะไร ตราประทับบนชิ้นบอกอะไร', 'P3', 'J1', 'A', 'เลข 925 บนชิ้นเงิน มาจากไหนครับ', 'save ไว้ · ถามเพิ่มในไลฟ์', 'knowledge', 'มีบท (ปฏิทิน ต.ค. srt 01) — re-verify', 'ช่าง + 3 ด่าน', 'K4 K3', '[ต้องยืนยัน: ชิ้นที่มีตราประทับชัด + ถ่ายแล้วหรือยัง]', null),
    ('jan', 3, 'J03', date '2027-01-07', 'T', '17:00', 'F11', 'เงินแท่ง EP.1', 'เราไม่ทายราคา แต่บอกได้ว่าอะไรไม่เปลี่ยนตามราคา', 'LB', 'J2', 'B', 'กลัวราคาเงินลงต่อใช่ไหม... บอกตรงๆ นะ เราไม่รู้ว่าราคาจะไปทางไหน แล้วเราก็ไม่ทายด้วย', 'ถามสดในไลฟ์ 20:00', 'knowledge', 'มีบทแล้ว (v10)', '3 ด่าน + ลงทุน + ตอบ [ต้องยืนยัน] v10 ข้อ 3–6', 'K3 K4', 'ถ่าย 19 ช็อต วัน อา 27 ธ.ค. + อัดเสียง · ต้องมีแท่งครบ 6 ขนาดวันถ่าย · ตัดได้ทั้งแถวถ้าเจ้าของไม่อยากปนฟีด', 'ตัดได้ทั้งแถวถ้าเจ้าของไม่อยากปนฟีดเงินแท่งกับเครื่องประดับ (แผน §6.3)'),
    ('jan', 4, 'J04', date '2027-01-08', 'IF', '12:00', 'F9', 'ใส่คู่กันยังไง #2', 'แหวนเรียบซ้อน 2 วง', 'P1', 'J2', 'A', 'ซ้อนแหวนเรียบ 2 วงให้ดูไม่รก', 'save · บอกชื่อลายที่อยากได้', 'show', 'ต้องเขียน', '3 ด่าน (CZ ต้องเรียก CZ)', 'K4 K2', 'ถ่ายรอบ 3 ม.ค. (เฉพาะ IG/FB สัปดาห์นี้)', null),
    ('jan', 5, 'J05', date '2027-01-09', 'T', '17:00', 'F1', 'ลายนี้ใส่จริงเป็นแบบนี้ EP.5', '[ลาย#5] — ใส่จริง 3 มุม', 'P1', 'J2', 'A', '[ลาย#5] ใส่แล้วเป็นแบบนี้ครับ — ชอบลายไหนพิมพ์ชื่อลายมา', 'พิมพ์ชื่อลาย · ไลฟ์คืนนี้', 'show', 'ต้องเขียน', '3 ด่าน', 'K2 K1', 'ถ่ายรอบ 3 ม.ค. [ต้องยืนยัน: ลาย#5]', null),
    ('jan', 6, 'J06', date '2027-01-12', 'T', '17:00', 'F8', 'ของขวัญให้ใคร #1', 'ของขวัญวาเลนไทน์ — เผื่อเวลาทำ/ขนส่ง', 'P6', 'J2', 'A', 'ถ้าจะให้ใครสักคนช่วงวาเลนไทน์ ลองดู 3 ชิ้นนี้ครับ', 'ไลฟ์คืนนี้ ถามสดได้', 'announce', 'ต้องเขียน', '3 ด่าน (ห้าม "ทัน 14 ก.พ." จนกว่าร้านยืนยันเส้นตาย)', 'K4 K1', '[ต้องยืนยัน: ระยะจัดส่ง + เส้นตายสั่งก่อน 14 ก.พ. 70 (อาทิตย์)] · ถ่ายรอบ 10 ม.ค.', null),
    ('jan', 7, 'J07', date '2027-01-14', 'TIF', '17:00', 'F1', 'ลายนี้ใส่จริงเป็นแบบนี้ EP.6', '[ลาย#6] — ใส่จริง 3 มุม (วันก่อนเงินเดือนออก)', 'P1', 'J2', 'A', '[ลาย#6] ใส่แล้วเป็นแบบนี้ครับ — ชอบลายไหนพิมพ์ชื่อลายมา', 'พิมพ์ชื่อลาย · ไลฟ์คืนนี้', 'show', 'ต้องเขียน', '3 ด่าน', 'K2 K1', 'ถ่ายรอบ 10 ม.ค. [ต้องยืนยัน: ลาย#6] · IG/FB = cross-post', null),
    ('jan', 8, 'J08', date '2027-01-15', 'T', '17:00', 'F2', 'คืนนี้ขึ้นไลฟ์', 'เงินเดือนออกคืนแรก — 3 ชิ้น', 'P2', 'J4', 'A', 'คืนนี้ขึ้นไลฟ์ 3 ชิ้นนี้ครับ', 'เจอกัน 20:00', 'drive_live', 'ไม่ต้องบท (สดหน้างาน)', 'ไม่ต้อง', 'K1', 'ถ่ายหน้างาน 5 นาที', null),
    ('jan', 9, 'J09', date '2027-01-15', 'L', '12:00', null, 'LINE 3/4', 'เงินเดือนออก: ลายที่ขึ้นไลฟ์สัปดาห์นี้ + ของขวัญช่วงวาเลนไทน์ (เผื่อเวลา)', 'P6', 'J4', 'A+B', '(copy ทั่วไป ส่งทุกคน)', 'ไลฟ์คืนนี้ 20:00', 'announce', 'ต้องเขียน', '3 ด่าน · ไม่ลดราคา ไม่ผูกโปร · ส่งทุกคน', 'K5 K1', 'ภาพจาก J06/J07', null),
    ('jan', 10, 'J10', date '2027-01-16', 'T', '17:00', 'F2', 'คืนนี้ขึ้นไลฟ์', 'เงินเดือนคืน 2 — ลายที่ถูกขอมากสุดสัปดาห์นี้', 'P2', 'J4', 'A', 'ลายที่ถูกขอมากสุดสัปดาห์นี้ ขึ้นไลฟ์คืนนี้ครับ', 'เจอกัน 20:00', 'drive_live', 'ไม่ต้องบท (สดหน้างาน)', 'ไม่ต้อง', 'K1 K2', 'ถ่ายหน้างาน 5 นาที', null),
    ('jan', 11, 'J11', date '2027-01-18', 'T', '17:00', 'F2', 'คืนนี้ขึ้นไลฟ์', 'เงินเดือนคืนสุดท้าย — 3 ชิ้น', 'P2', 'J4', 'A', 'คืนนี้ขึ้นไลฟ์ 3 ชิ้นนี้ครับ', 'เจอกัน 20:00', 'drive_live', 'ไม่ต้องบท (สดหน้างาน)', 'ไม่ต้อง', 'K1', 'ถ่ายหน้างาน 5 นาที · 17 ม.ค. (อา) ไม่ลง', null),
    ('jan', 12, 'J12', date '2027-01-20', 'T', '17:00', 'F3', 'รู้ก่อนซื้อ #3', 'ดูแลเงิน 3 อย่าง ทำแล้วเงินไม่ดำเร็ว', 'P3', 'J5', 'A', '3 อย่างที่ทำแล้วเงินไม่ดำเร็วครับ', 'save ไว้', 'knowledge', 'มีบท (ปฏิทิน ต.ค. srt 05) — re-verify', 'ช่าง + 3 ด่าน (ห้าม "ไม่ดำแน่นอน")', 'K4', 'ถ่าย tips โต๊ะเดียว 30 นาที · รอบ 17 ม.ค. หรือ 10 ม.ค.', null),
    ('jan', 13, 'J13', date '2027-01-21', 'T', '17:00', 'F11', 'เงินแท่ง EP.2', 'แท่งแต่ละขนาดต่างกันตรงไหน (ใบรับรอง+โลโก้ทุกแท่ง · NFC เฉพาะ 1 กก.)', 'LB', 'J3', 'B', 'แท่ง 1 บาทกับแท่ง 1 กิโล ต่างกันตรงไหนบ้างครับ', 'ถามสดในไลฟ์ 20:00', 'knowledge', 'ต้องเขียน (เงื่อนไข: EP.1 ลงแล้ว)', '3 ด่าน + ลงทุน', 'K3 K4', 'ใช้ B-roll จากรอบ v10 ไม่ถ่ายใหม่ · ลงเมื่อ J03 ลงจริง · ไม่ลง = ข้าม', 'ลงเมื่อ J03 ลงจริง · J03 ไม่ลง = ข้าม (แผน §6.3)'),
    ('jan', 14, 'J14', date '2027-01-22', 'IF', '12:00', 'F7', 'วัดไซซ์ก่อนสั่ง #2', 'แหวนเดิม ปัดใกล้สุด · กระดาษ ปัดขึ้น', 'P3', 'J4', 'A', 'ไม่แน่ใจไซซ์ ลองวัดแบบนี้ก่อนสั่งครับ', 'บันทึกไว้ · ทักข้อความถามไซซ์', 'knowledge', 'ต้องเขียน', '3 ด่าน', 'K3 K4', 'screen-record รอบ 2 · เช็คกฎปัดตาม D05', null),
    ('jan', 15, 'J15', date '2027-01-23', 'T', '17:00', 'F5', 'ตอบคอมเมนต์ #2', 'ตอบ 2–3 คำถามที่ถามซ้ำจากคลิปโชว์ลาย', 'P5', 'J3', 'A', 'คอมเมนต์ที่ถามซ้ำที่สุดเดือนนี้ ตอบรวมให้ครับ', 'ถามเพิ่มในไลฟ์', 'customer', 'ต้องเขียน', '3 ด่าน (ห้ามรับปากลาย/ล็อตใหม่)', 'K3 K2', 'คำถามจากชีต VoC ต้น–กลาง ม.ค.', null),
    ('jan', 16, 'J16', date '2027-01-26', 'T', '17:00', 'F8', 'ของขวัญให้ใคร #2', 'ให้ใครสักคนที่เราขอบคุณ — แหวนเรียบ/สร้อยโทนเดียวกัน', 'P6', 'J3', 'A', 'ไม่ต้องรอเป็นคนรัก — ให้คนที่เราขอบคุณก็ได้ครับ', 'ไลฟ์คืนนี้ ถามสดได้', 'announce', 'ต้องเขียน', '3 ด่าน (ไม่ "ทัน…" ไม่ลดราคา)', 'K4 K1', 'ถ่ายรอบ 24 ม.ค. · ใช้ชิ้นในสต็อก', null),
    ('jan', 17, 'J17', date '2027-01-28', 'TIF', '17:00', 'F6', 'ลายยอดขอ ม.ค.', '3 ลายที่ถูกขอมากสุดเดือนนี้ + ลายที่ขอแต่ยังไม่มี', 'P5', 'J5', 'A', '3 ลายที่ถูกขอมากสุดในไลฟ์เดือนนี้ครับ', 'ลายไหนอยากให้กลับมา พิมพ์ชื่อลาย', 'customer', 'ต้องเขียน', '3 ด่าน (ห้ามตัวเลขยอด/ห้ามสัญญาทำ)', 'K2 K5', 'ชีตนับคอมเมนต์ ม.ค. จาก J01 J05 J07', null),
    ('jan', 18, 'J18', date '2027-01-28', 'L', '12:00', null, 'LINE 4/4', 'ลายยอดขอเดือนนี้ หรือ ข่าว collectible เงินแท้ 1 drop', 'P5', 'J5', 'A+B', '(copy ทั่วไป ส่งทุกคน ยกเว้นเป็น exclusive ระบุกลุ่มใน brief)', 'ไลฟ์ทุกคืน 20:00', 'customer', 'ต้องเขียน', '3 ด่าน · [ต้องยืนยัน: กำหนดเวลา collectible drop — ถ้ายังไม่ถึง ใช้ลายยอดขอ]', 'K5', 'ภาพจาก J17', 'ผูก collectible: ถ้ายังไม่ถึงกำหนด drop ใช้ลายยอดขอแทน (แผน §6.3)'),
    ('jan', 19, 'J19', date '2027-01-30', 'T', '17:00', 'F1', 'ลายนี้ใส่จริงเป็นแบบนี้ EP.7', '[ลาย#7] — ใส่จริง 3 มุม', 'P1', 'J2', 'A', '[ลาย#7] ใส่แล้วเป็นแบบนี้ครับ — ชอบลายไหนพิมพ์ชื่อลายมา', 'พิมพ์ชื่อลาย · ไลฟ์คืนนี้', 'show', 'ต้องเขียน', '3 ด่าน', 'K2 K1', 'ถ่ายรอบ 24 ม.ค. [ต้องยืนยัน: ลาย#7]', null)
  ;

  -- ---- step: ทำซ้ำ content_piece_create (p_date ไม่ null) · GUC เปิดเฉพาะ statement นี้ ----
  perform set_config('c2.piece_rpc', '1', true);
  insert into analytics.campaign_step
    (campaign_id, shop_id, seq, step_kind, title, offset_start_days, offset_end_days, channel, goal_kpi,
     status, blocked_reason, origin, start_time, content_type_code,
     piece_status, hold_reason, piece_kind, time_slot, customer_group, metric_code, drafted_by_ai, line_audience)
  select
    case p.camp when 'dec' then v_dec else v_jan end,
    v_shop_id, p.seq, 'content_task',
    p.code || ' · ' || p.ep || ' — ' || p.topic,
    p.d - case p.camp when 'dec' then c_anchor_dec else c_anchor_jan end,
    p.d - case p.camp when 'dec' then c_anchor_dec else c_anchor_jan end,
    case p.chn when 'L' then 'line_oa' when 'IF' then 'facebook' else 'tiktok' end,
    p.kpi,
    case when p.hold is null then analytics.content_piece_project_('planned') else 'blocked' end,
    p.hold,
    'manual', p.tm::time, p.cat,
    'planned', p.hold,
    case p.chn when 'L' then 'line_message' when 'IF' then 'ig_fb_post' else 'short_clip' end,
    case when p.tm = '17:00' then 'before_live' else 'afternoon' end,
    case when p.per = 'B' then 'silver_bar' else 'jewelry_925' end,
    'none', true,
    case when p.chn = 'L' then 'all' end
  from _q1_plan p
  where p.camp = any (v_new);
  get diagnostics v_steps = row_count;
  perform set_config('c2.piece_rpc', '', true);

  -- ---- artifact: 1 ชิ้น / step · todo (เหมือน create) ----
  insert into analytics.step_artifact
    (step_id, shop_id, artifact_type, owner_role, source_doc, status, generated_by, clip_brief, note)
  select
    cs.id, v_shop_id,
    case p.chn when 'L' then 'broadcast_script_line' when 'IF' then 'fb_post' else 'short_form_clip' end,
    case when p.fmt = 'F2' then 'host' else 'copywriter' end,
    c_doc || ' §' || case p.camp when 'dec' then '6.1 ' else '6.2 ' end || p.code,
    'todo', 'ai_copywriter',
    case when p.chn in ('T', 'TIF') then
      jsonb_build_object(
        'v', 1,
        'idea', p.topic,
        'hooks', '[]'::jsonb,
        'chosen_hook_id', null,
        'segments', jsonb_build_array(
          jsonb_build_object('role', 'hook', 'line', p.hook),
          jsonb_build_object('role', 'body'),
          jsonb_build_object('role', 'close', 'line', p.cta)),
        'executions', '[]'::jsonb,
        'chosen_execution_id', null,
        'shots', jsonb_build_array(jsonb_build_object('id', 's1', 'desc', p.mat, 'done', false)),
        'cta', jsonb_build_object('type', 'none'),
        'meta', jsonb_build_object(
          'idea_code', p.code, 'pillar', p.pil, 'funnel_stage', p.jny, 'format', p.fmt, 'persona', p.per,
          'primary_metric', p.kpi, 'ai_generated', true, 'source', c_doc || ' §6',
          'cross_post', case when p.chn = 'TIF' then '["instagram","facebook"]'::jsonb else '[]'::jsonb end))
    end,
    'แผน Q1 ร่าง (ยังไม่ผ่านด่านทีม) · ' || p.code || coalesce(' · ' || p.fmt, '') || ' · เสา ' || p.pil || ' · journey ' || p.jny
      || ' · persona ' || p.per
      || ' · ช่องทาง ' || case p.chn when 'T' then 'TikTok' when 'TIF' then 'TikTok + IG + FB (IG/FB = cross-post)'
                                    when 'IF' then 'IG + FB' else 'LINE' end || ' ' || p.tm
      || ' · สถานะบท: ' || p.scr || ' · ด่านทีม: ' || p.gates || ' · KPI: ' || p.kpi
      || case when p.chn in ('T', 'TIF') then '' else ' · hook/copy: ' || p.hook || ' · หมายเหตุ/วัตถุดิบ: ' || p.mat end
      || ' · CTA: ' || p.cta
  from _q1_plan p
  join analytics.campaign_step cs
    on cs.campaign_id = case p.camp when 'dec' then v_dec else v_jan end and cs.seq = p.seq
  where p.camp = any (v_new);
  get diagnostics v_arts = row_count;

  -- ---- event: create (ทุกชิ้น) แล้ว hold (เฉพาะชิ้นเงื่อนไข) ----
  insert into analytics.content_piece_event
    (shop_id, step_id, event_kind, from_status, to_status, reason, actor_role, payload)
  select v_shop_id, cs.id, 'create', null, 'planned',
         'seed แผนคอนเทนต์ Q1 ตามคำสั่งเจ้าของ 7 ธ.ค. 69 (ร่าง · ยังไม่ผ่านด่านทีม)', 'system',
         jsonb_build_object('seed', '0198', 'plan_code', p.code, 'campaign_id', cs.campaign_id, 'wrapper', false)
  from _q1_plan p
  join analytics.campaign_step cs
    on cs.campaign_id = case p.camp when 'dec' then v_dec else v_jan end and cs.seq = p.seq
  where p.camp = any (v_new)
  order by p.d, p.code;
  get diagnostics v_events = row_count;

  insert into analytics.content_piece_event
    (shop_id, step_id, event_kind, from_status, to_status, reason, actor_role, payload)
  select v_shop_id, cs.id, 'hold', 'planned', 'planned', p.hold, 'system',
         jsonb_build_object('seed', '0198', 'plan_code', p.code)
  from _q1_plan p
  join analytics.campaign_step cs
    on cs.campaign_id = case p.camp when 'dec' then v_dec else v_jan end and cs.seq = p.seq
  where p.camp = any (v_new) and p.hold is not null
  order by p.d, p.code;
  get diagnostics v_holds = row_count;

  -- ---- ด่านท้าย: จำนวนต้องตรงแผน · GUC ต้องถูกล้าง · ไม่มีชิ้นเกิน planned ----
  select count(*), count(*) filter (where hold is not null) into v_expect, v_expect_h from _q1_plan where camp = any (v_new);
  if v_steps <> v_expect or v_arts <> v_expect or v_events <> v_expect or v_holds <> v_expect_h then
    raise exception '0198 ด่านท้าย: step=% artifact=% event=% hold=% (คาด % / % / % / %)',
      v_steps, v_arts, v_events, v_holds, v_expect, v_expect, v_expect, v_expect_h;
  end if;
  if coalesce(current_setting('c2.piece_rpc', true), '') <> '' then
    raise exception '0198 ด่านท้าย: GUC c2.piece_rpc ไม่ถูกล้าง';
  end if;
  if exists (select 1 from analytics.campaign_step s
              where s.campaign_id in (v_dec, v_jan) and s.piece_status is distinct from 'planned') then
    raise exception '0198 ด่านท้าย: มีชิ้นที่ไม่ใช่ planned';
  end if;

  raise notice '0198: seed แผน Q1 แล้ว % ชิ้น (hold % ชิ้น) · แคมเปญใหม่: %', v_steps, v_holds, v_new;
end;
$q1$;

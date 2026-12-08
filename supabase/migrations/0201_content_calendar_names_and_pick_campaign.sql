-- 0201_content_calendar_names_and_pick_campaign.sql
-- แก้การ์ดบนบอร์ดปฏิทิน content ที่ 0198 seed ไว้ ตามมติเจ้าของ 8 ธ.ค. 69 · 3 งานใน block เดียว:
--   (1) ชิ้นซีรีส์ F1 "ลายนี้ใส่จริงเป็นแบบนี้" (D08 D15 J01 J05 J07 J19) แทน placeholder ลาย#N ด้วยชื่อแบบจริง
--       (ชื่อเดียวกับที่ 0200 ใช้บนเว็บ ring-builder) + hook/CTA ใหม่ + ลบป้ายต้องยืนยันชื่อลาย + เพิ่มโน้ตทางสั่ง
--   (2) J03 (เงินแท่ง EP.1) ปลด hold overlay ที่ 0198 ใส่ — เจ้าของยืนยันทำ lane เงินแท่งต่อ · J13 คง hold
--   (3) แคมเปญใหม่ "เลือกลาย เลือกพลอย (ธ.ค. 69)" 4 ชิ้น planned (คลิปเล่า · LINE · story 2) + D12 ย้ายเข้าคลังรอคิว
--       (hold ไม่ลบ) เพราะคลิปเลือกลายเข้าช่อง ส 19 ธ.ค. 17:00 แทน
--
-- Why:
--   * ไลฟ์ไม่รับออเดอร์แบบ+พลอย (มติ 8 ธ.ค.) ⇒ CTA ของ F1 ต้องตัด "ไลฟ์คืนนี้" ออก · ทางสั่งมีทางเดียว = ลิงก์ ring-builder
--     ใน IG/FB/LINE · TikTok ห้ามลิงก์/ชื่อเว็บ/LINE (พาออกนอกแพลตฟอร์ม) จึงใช้ "พิมพ์ชื่อแบบ + สีพลอยในคอมเมนต์"
--   * ชื่อแบบมีแล้ว (0200) ⇒ placeholder ที่เคยต้องรอ brand หมดเหตุ
--   * แคมเปญใหม่แยกต่างหาก ไม่เพิ่มเข้าแคมเปญ ธ.ค. ของ 0198: (ก) ชุดนี้มี source doc/คำสั่งเจ้าของคนละชุดกับแผน Q1 (ข) verify-0198
--     นับ 38 ชิ้น/19+19 ต่อแคมเปญเป็นค่าตายตัว — เพิ่มเข้าแคมเปญเดิมทำให้เลขของ 0198 เพี้ยนทั้งที่ไม่ได้แตะของเดิม
--     (ค) 0199 ก็แยกแคมเปญเหมือนกัน ⇒ รูปแบบเดียวกัน
--
-- วิธีเขียน: UPDATE เจาะจงด้วย "รหัสชิ้น" = 3 ตัวแรกของ campaign_step.title (0198 เก็บรหัสไว้ที่นั่น) ภายในแคมเปญ ธ.ค./ม.ค. ของ 0198 เท่านั้น ·
--   where แคบเฉพาะแถวที่ค่าจะเปลี่ยนจริง (trap 19: trg_campaign_step_updated_at / trg_step_artifact_updated_at ยิงตามจำนวนแถวที่ where จับ
--   แม้ค่าไม่เปลี่ยน) ⇒ รันซ้ำ = 0 แถว ไม่แตะ updated_at ของใคร · ผ่าน guard (trg_campaign_step_piece_status_guard /
--   trg_step_artifact_piece_guard) ด้วย GUC c2.piece_rpc='1' ตั้งแล้วล้างใน block เดียวแบบเดียวกับ 0198/0199 · ไม่ disable trigger ·
--   ไม่แตะ content_piece_advance · ไม่มีชิ้นไหนเดินเกิน planned
--
-- จุดที่ตัดสินใจเอง:
--   1. event: เฉพาะการเปลี่ยนสถานะ — J03 'resume' · D12 'hold' ใหม่ · ชิ้นใหม่ 4 ชิ้น 'create' (actor 'system' เหมือน 0198 · reason ระบุมติเจ้าของ)
--      การแก้ข้อความ F1 ไม่มี event_kind ให้ใช้ (constraint ของตาราง event ไม่มี kind แก้ไขเนื้อหา) ⇒ ร่องรอยอยู่ที่ไฟล์นี้ + git
--   2. D12: เปลี่ยน hold_reason เป็นข้อความที่เจ้าของสั่ง แล้วต่อท้าย "· เงื่อนไขเดิม: <ข้อความ 0198>" กันเงื่อนไขเดิมหาย
--   3. G01 คลิปเลือกลายเก็บ channel 'tiktok' (ช่องหลัก) · IG/FB = cross_post ใน clip_brief.meta (แบบเดียวกับ 0198)
--   4. G03/G04 story: kind 'story' channel 'instagram' (ช่องหลักตาม 0199 · FB/TikTok story เขียนใน note) · artifact fb_post owner 'owner'
--   5. ไม่ใส่ copy/ราคาของ LINE ใน note — copy อยู่ใน source doc §1 · ราคาต้องเช็คสดก่อนส่งเสมอ (ไม่ซ้ำตัวเลขไว้ใน DB)
--   6. LINE G02 (22 ธ.ค.) ทำให้ LINE ในแผนเป็น 3 ครั้งใน 15 วัน (16 · 22 · 30 ธ.ค.) — เกินเกณฑ์ "ไม่เกิน 2 ครั้ง/28 วัน" ที่ 0198 ตั้งไว้
--      (source doc ของชุดนี้อ้างเพดาน 4) ⇒ ไม่ปรับเอง ติดป้ายต้องยืนยันนับ LINE ตามที่สั่ง · TL/เจ้าของชี้ขาด
--   7. ไม่ seed story 12:30 (IG/FB เฟรม 1–3) เป็นชิ้นแยก — เจ้าของสั่ง 4 ชิ้น · เฟรมเหล่านั้นอยู่ใน note ของ G03
--
-- ไม่มีตัวเลขต้นทุน/margin/ส่วนต่างรับซื้อคืนในไฟล์นี้ · ไม่มีลิงก์/URL/ค่า LINE (ใช้คำว่า "ลิงก์ ring-builder" เท่านั้น)
-- Grant: ไม่มี object ใหม่ ไม่มี grant · content_type ไม่เพิ่ม (ใช้ show/announce/story ที่ 0198/0199 สร้างแล้ว)
-- ไฟล์ LF · ชุดทดสอบ scripts/verify/verify-0201.sql · 🔴 ยังไม่ apply — รอ Tech Lead สั่ง

do $w201$
declare
  v_shop_id    uuid := 'a7c850ee-6776-4c3e-ba72-ba9e8caba2b7'::uuid;
  c_doc        constant text := 'docs/3j-jewelry/marketing/campaign-pick-design-gem.md';
  c_name_dec   constant text := 'ปฏิทินคอนเทนต์ ธ.ค. 69 (แผน Q1)';
  c_name_jan   constant text := 'ปฏิทินคอนเทนต์ ม.ค. 70 (แผน Q1)';
  c_name_pick  constant text := 'เลือกลาย เลือกพลอย (ธ.ค. 69)';
  c_anchor     constant date := date '2026-12-19';
  c_old_cta    constant text := ' · CTA: พิมพ์ชื่อลาย · ไลฟ์คืนนี้';
  c_new_cta    constant text := 'พิมพ์ชื่อแบบ + สีพลอยในคอมเมนต์';
  c_order_note constant text := 'ทางสั่ง = ลิงก์ ring-builder ใน IG/FB/LINE เท่านั้น · ไลฟ์ไม่รับแบบ+พลอย (มติ 8 ธ.ค.)';
  c_j03_note   constant text := 'ห้ามซ้ำมุมคลิปแท่งเงินวันพ่อ (มุมของขวัญ) — คลิปนี้มุมความรู้/ไว้ใจ ไม่ใช่ของขวัญ';
  c_j03_reason constant text := 'มติเจ้าของ 8 ธ.ค. 69: ทำ lane เงินแท่งต่อ';
  c_d12_reason constant text := 'ย้ายเข้าคลังรอคิว — ช่องให้คลิปเลือกลาย';
  c_pick_note  constant text := 'ชุดคอนเทนต์ "เลือกลาย เลือกพลอย" ตาม docs/3j-jewelry/marketing/campaign-pick-design-gem.md · '
    || 'เจ้าของสั่ง 8 ธ.ค. 69 (broadcast + คลิปเล่า + story) · ร่างจากทีม ยังไม่ผ่านด่านทีม (ข้อเท็จจริง · กฎแบรนด์ · ความเสี่ยง) '
    || 'ทุกชิ้นจึงเป็น "วางแผน" ไม่ใช่อนุมัติ · ทางสั่ง = ลิงก์ ring-builder ใน IG/FB/LINE เท่านั้น · ไลฟ์ไม่รับแบบ+พลอย (มติ 8 ธ.ค.)';
  c_pre        constant text := 'ชุดเลือกลาย เลือกพลอย (ร่าง · ยังไม่ผ่านด่านทีม) · ';
  v_pick       uuid;
  v_f1_n       int;
  v_f1_a       int;
  v_j03_n      int;
  v_j03_a      int;
  v_d12_n      int;
  v_ev         int;
  v_g_steps    int := 0;
  v_g_arts     int := 0;
  v_g_events   int := 0;
begin
  if not exists (select 1 from public.shop where id = v_shop_id) then
    raise exception '0201: ไม่พบร้าน % — หยุด (ไม่แก้เงียบๆ)', v_shop_id;
  end if;
  if (select count(*) from analytics.campaign where shop_id = v_shop_id and name in (c_name_dec, c_name_jan)) <> 2 then
    raise exception '0201: ไม่พบแคมเปญแผน Q1 ของ 0198 ครบ 2 ตัว (0198 ยังไม่ apply?) — หยุด';
  end if;
  if (select count(*) from analytics.content_type where code in ('show', 'story', 'announce')) <> 3 then
    raise exception '0201: ไม่พบ content_type show/story/announce (0198/0199 ยังไม่ apply?) — หยุด';
  end if;

  perform set_config('c2.piece_rpc', '1', true);

  -- ======================================================================
  -- (1) F1: placeholder -> ชื่อแบบจริง · hook/CTA ใหม่ · ลบป้ายยืนยันชื่อลาย · เพิ่มโน้ตทางสั่ง
  -- ======================================================================
  drop table if exists pg_temp._f1_map;
  create temp table _f1_map (code text primary key, ref text not null, full_name text not null, short_name text not null) on commit drop;
  insert into _f1_map values
    ('D08', '[ลาย#2]', 'Duet · แหวนไขว้ 2 เม็ด',        'Duet'),
    ('D15', '[ลาย#3]', 'Chord · แหวนเรียง 3 เม็ด',      'Chord'),
    ('J01', '[ลาย#4]', 'Beat · แหวนฝังราง 4 เม็ด',      'Beat'),
    ('J05', '[ลาย#5]', 'Tempo · แหวนฝังราง 6 เม็ด',     'Tempo'),
    ('J07', '[ลาย#6]', 'Lyric · แหวนลายก้นหอย 6 เม็ด',  'Lyric'),
    ('J19', '[ลาย#7]', 'Scale · แหวนจับเตย 7 เม็ด',     'Scale');

  -- artifact ก่อน: เลือกแถวด้วย title ของ step ที่ยังมีป้าย placeholder (ถ้าแก้ step ก่อน เงื่อนไขนี้จะหาไม่เจอ)
  update analytics.step_artifact a
     set clip_brief = jsonb_set(jsonb_set(jsonb_set(jsonb_set(a.clip_brief,
           '{idea}',            to_jsonb(replace(a.clip_brief ->> 'idea', m.ref, m.full_name))),
           '{segments,0,line}', to_jsonb(m.short_name || ' ใส่แล้วเป็นแบบนี้ครับ — ชอบแบบไหน พลอยสีอะไร พิมพ์มาในคอมเมนต์')),
           '{segments,2,line}', to_jsonb(c_new_cta)),
           '{shots,0,desc}',    to_jsonb(
             replace(replace(a.clip_brief #>> '{shots,0,desc}',
               '[ต้องยืนยัน: ชื่อ/รหัสลาย]', m.full_name),
               ' [ต้องยืนยัน: ' || trim(both '[]' from m.ref) || ']', ''))),
         note = replace(a.note, c_old_cta, ' · CTA: ' || c_new_cta) || ' · ' || c_order_note
    from analytics.campaign_step s
    join analytics.campaign c on c.id = s.campaign_id
    join _f1_map m on m.code = left(s.title, 3)
   where a.step_id = s.id
     and c.shop_id = v_shop_id and c.name in (c_name_dec, c_name_jan)
     and position(m.ref in s.title) > 0
     and a.clip_brief is not null
     and position(c_old_cta in a.note) > 0;
  get diagnostics v_f1_a = row_count;

  update analytics.campaign_step s
     set title = replace(s.title, m.ref, m.full_name)
    from analytics.campaign c, _f1_map m
   where c.id = s.campaign_id
     and c.shop_id = v_shop_id and c.name in (c_name_dec, c_name_jan)
     and m.code = left(s.title, 3)
     and position(m.ref in s.title) > 0;
  get diagnostics v_f1_n = row_count;

  if v_f1_n not in (0, 6) or v_f1_a <> v_f1_n then
    raise exception '0201 (1): แก้ F1 step=% artifact=% (คาด 6/6 หรือ 0/0 เมื่อรันซ้ำ)', v_f1_n, v_f1_a;
  end if;

  -- ======================================================================
  -- (2) J03: ปลด hold overlay (ย้อนสิ่งที่ 0198 ใส่: hold_reason + status blocked + blocked_reason + event hold) · J13 ไม่แตะ
  -- ======================================================================
  update analytics.campaign_step s
     set hold_reason = null,
         blocked_reason = null,
         status = analytics.content_piece_project_('planned')
    from analytics.campaign c
   where c.id = s.campaign_id
     and c.shop_id = v_shop_id and c.name = c_name_jan
     and left(s.title, 3) = 'J03'
     and s.piece_status = 'planned'
     and s.hold_reason is not null;
  get diagnostics v_j03_n = row_count;

  insert into analytics.content_piece_event
    (shop_id, step_id, event_kind, from_status, to_status, reason, actor_role, payload)
  select v_shop_id, s.id, 'resume', 'planned', 'planned', c_j03_reason, 'system',
         jsonb_build_object('seed', '0201', 'plan_code', 'J03', 'campaign_id', s.campaign_id)
    from analytics.campaign_step s
    join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop_id and c.name = c_name_jan
     and left(s.title, 3) = 'J03'
     and v_j03_n = 1;
  get diagnostics v_ev = row_count;
  if v_ev <> v_j03_n then
    raise exception '0201 (2): event resume=% ไม่ตรง step ที่ปลด hold=%', v_ev, v_j03_n;
  end if;

  update analytics.step_artifact a
     set note = a.note || ' · ' || c_j03_note
    from analytics.campaign_step s
    join analytics.campaign c on c.id = s.campaign_id
   where a.step_id = s.id
     and c.shop_id = v_shop_id and c.name = c_name_jan
     and left(s.title, 3) = 'J03'
     and position(c_j03_note in a.note) = 0;
  get diagnostics v_j03_a = row_count;

  if v_j03_n not in (0, 1) or v_j03_a not in (0, 1) then
    raise exception '0201 (2): J03 step=% artifact=% (คาด 0 หรือ 1)', v_j03_n, v_j03_a;
  end if;

  -- ======================================================================
  -- (3a) D12 ย้ายเข้าคลังรอคิว — ช่อง ส 19 ธ.ค. 17:00 ให้คลิปเลือกลาย (hold ไม่ลบ · ยังเห็นบนปฏิทินพร้อมป้ายรอเงื่อนไข)
  -- ======================================================================
  update analytics.campaign_step s
     set hold_reason    = c_d12_reason || coalesce(' · เงื่อนไขเดิม: ' || s.hold_reason, ''),
         blocked_reason = c_d12_reason || coalesce(' · เงื่อนไขเดิม: ' || s.hold_reason, ''),
         status         = 'blocked'
    from analytics.campaign c
   where c.id = s.campaign_id
     and c.shop_id = v_shop_id and c.name = c_name_dec
     and left(s.title, 3) = 'D12'
     and s.piece_status = 'planned'
     and (s.hold_reason is null or position(c_d12_reason in s.hold_reason) = 0);
  get diagnostics v_d12_n = row_count;

  insert into analytics.content_piece_event
    (shop_id, step_id, event_kind, from_status, to_status, reason, actor_role, payload)
  select v_shop_id, s.id, 'hold', 'planned', 'planned', c_d12_reason, 'system',
         jsonb_build_object('seed', '0201', 'plan_code', 'D12', 'campaign_id', s.campaign_id)
    from analytics.campaign_step s
    join analytics.campaign c on c.id = s.campaign_id
   where c.shop_id = v_shop_id and c.name = c_name_dec
     and left(s.title, 3) = 'D12'
     and v_d12_n = 1;
  get diagnostics v_ev = row_count;
  if v_d12_n not in (0, 1) or v_ev <> v_d12_n then
    raise exception '0201 (3a): D12 step=% event=% (คาด 0/0 หรือ 1/1)', v_d12_n, v_ev;
  end if;

  -- ======================================================================
  -- (3b) แคมเปญใหม่ 4 ชิ้น planned — ทำซ้ำสิ่งที่ content_piece_create (p_date ไม่ null) ทำ แบบเดียวกับ 0198
  -- ======================================================================
  if exists (select 1 from analytics.campaign where shop_id = v_shop_id and name = c_name_pick) then
    raise notice '0201 (3b): แคมเปญ "%" มีอยู่แล้ว — ข้ามส่วนสร้างชิ้นใหม่ (idempotent)', c_name_pick;
  else
    insert into analytics.campaign (shop_id, name, campaign_type, trigger_kind, status, anchor_date, note)
    values (v_shop_id, c_name_pick, 'content_task', 'manual', 'scheduled', c_anchor, c_pick_note)
    returning id into v_pick;

    drop table if exists pg_temp._g_plan;
    create temp table _g_plan (
      seq int, code text, d date, tm time, title text, kind text, chan text, ctype text, tslot text, kpi text,
      atype text, owner text, srcsec text, note text, hook text, cta text, mat text, aud text
    ) on commit drop;

    insert into _g_plan values
      (1, 'G01', date '2026-12-19', time '17:00',
       'G01 · คลิปเล่า "เลือกลาย เลือกพลอย" — เลือกแบบแหวน เลือกสีพลอย ดูก่อนทำ (แทนช่อง D12)',
       'short_clip', 'tiktok', 'show', 'before_live', 'K2 K3', 'short_form_clip', 'copywriter', '§2',
       c_pre || 'G01 · คลิปเล่า TikTok 17:00 + cross-post IG/FB · แทนช่อง D12 · TikTok ไม่มีลิงก์/ชื่อเว็บ · แคปชัน IG/FB มีลิงก์ ring-builder ได้ · '
         || c_order_note
         || ' · ด่านทีม: 3 ด่าน (การกดส่งข้อความหาแอดมินยังไม่ใช่การสั่งซื้อ · ราคา/พรีออเดอร์ต้องเช็คสดจากหลังบ้านก่อนลง · ห้ามพูดว่าสั่งในคลิปได้)'
         || ' · KPI: K2 K3 · CTA: พิมพ์ชื่อพลอยที่อยากได้ในคอมเมนต์',
       'เลือกแบบแหวน เลือกสีพลอย ดูก่อนทำได้ครับ',
       'พิมพ์ชื่อพลอยที่อยากได้ในคอมเมนต์',
       'screen-record หน้าเลือกแบบ/เลือกพลอย (ครอปแถบลิงก์/ชื่อเว็บออกให้หมด) + ภาพแหวนจริงที่ถ่ายแล้วเท่านั้น · [ต้องยืนยัน: ถ่าย/อัดหน้าจอแล้วหรือยัง — ไม่ทัน = เลื่อนไป ส 26 ธ.ค.]',
       null),
      (2, 'G02', date '2026-12-22', time '12:00',
       'G02 · LINE broadcast ส่งทุกคน — เลือกลาย เลือกพลอย',
       'line_message', 'line_oa', 'announce', 'afternoon', 'K5', 'broadcast_script_line', 'copywriter', '§1',
       c_pre || 'G02 · LINE broadcast ส่งทุกคน (ไม่ใช่ส่วนลด/exclusive) 12:00 · แบบ (ก) ข้อความ+ภาพ หรือ (ข) carousel ตามแหล่ง §1 (ส่งทั้งสองแบบไม่ได้ — นับเป็น 2 ครั้ง) · '
         || 'ราคา/พรีออเดอร์ในข้อความต้องเช็คสดจากหลังบ้านก่อนส่ง · ' || c_order_note
         || ' · ตัวนับ LINE ในแผน: 16 · 22 · 30 ธ.ค. = 3 ครั้งใน 15 วัน'
         || ' · [ต้องยืนยัน: นับ LINE ที่ส่งแล้วในรอบ 28 วัน]'
         || ' · ด่านทีม: 3 ด่าน · KPI: K5',
       null, null, null, 'all'),
      (3, 'G03', date '2026-12-22', time '18:00',
       'G03 · Story เลือกลาย เลือกพลอย — ก่อนไลฟ์ (IG/FB + TikTok story)',
       'story', 'instagram', 'story', 'before_live', 'คนตอบโพล + ข้อความตอบกลับ (นับมือ)', 'fb_post', 'owner', '§3',
       c_pre || 'G03 · story 18:00 · TikTok story ไม่มีลิงก์ · IG/FB story มีลิงก์ได้'
         || ' · เฟรม 1–2 (โพลพลอยไหน · วงเดียวกันพลอยต่างกัน) ลง TikTok story ได้ · เฟรม 3 (ลองออกแบบ + สติกเกอร์ลิงก์ ring-builder) IG/FB เท่านั้น ห้ามลง TikTok'
         || ' · TikTok ไม่มีโพล = ตัวหนังสือ "ชอบข้างไหน พิมพ์ชื่อพลอยมา" · เฟรมที่ชวนลองออกแบบต้องมีข้อความ "ยังไม่ใช่การสั่งซื้อ" บนจอ'
         || ' · ' || c_order_note || ' · KPI: คนตอบโพล + ข้อความตอบกลับ (นับมือ)',
       null, null, null, null),
      (4, 'G04', date '2026-12-24', time '12:00',
       'G04 · Story เลือกลาย เลือกพลอย รอบ 2 (IG + FB)',
       'story', 'instagram', 'story', 'afternoon', 'คนตอบโพล + ข้อความตอบกลับ (นับมือ)', 'fb_post', 'owner', '§3',
       c_pre || 'G04 · story ตามรอบ 2 · IG + FB 12:00 · เฟรม 4A รูปแหวนที่ลูกค้าออกแบบ (ลงเมื่อได้ยินยอมเท่านั้น · ไม่เห็นชื่อ/โปรไฟล์/ข้อความแชต) '
         || 'หรือ 4B สำรอง (ภาพพลอย + ชวนทำแบบทดสอบพลอย) ถ้าไม่มีรูปที่ได้ยินยอม · IG/FB story มีลิงก์ได้ · '
         || c_order_note || ' · KPI: คนตอบโพล + ข้อความตอบกลับ (นับมือ)',
       null, null, null, null);

    insert into analytics.campaign_step
      (campaign_id, shop_id, seq, step_kind, title, offset_start_days, offset_end_days, channel, goal_kpi,
       status, blocked_reason, origin, start_time, content_type_code,
       piece_status, hold_reason, piece_kind, time_slot, customer_group, metric_code, drafted_by_ai, line_audience)
    select v_pick, v_shop_id, p.seq, 'content_task', p.title,
           p.d - c_anchor, p.d - c_anchor, p.chan, p.kpi,
           analytics.content_piece_project_('planned'), null,
           'manual', p.tm, p.ctype,
           'planned', null, p.kind, p.tslot, 'jewelry_925', 'none', true, p.aud
      from _g_plan p;
    get diagnostics v_g_steps = row_count;

    insert into analytics.step_artifact
      (step_id, shop_id, artifact_type, owner_role, source_doc, status, generated_by, clip_brief, note)
    select cs.id, v_shop_id, p.atype, p.owner, c_doc || ' ' || p.srcsec || ' ' || p.code, 'todo', 'ai_copywriter',
           case when p.atype = 'short_form_clip' then
             jsonb_build_object(
               'v', 1,
               'idea', 'เลือกแบบแหวน เลือกสีพลอย ดูก่อนทำ — คลิปเล่า (แทนช่อง D12)',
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
                 'idea_code', p.code, 'format', 'pick_design_gem', 'persona', 'A',
                 'primary_metric', p.kpi, 'ai_generated', true, 'source', c_doc || ' ' || p.srcsec,
                 'cross_post', '["instagram","facebook"]'::jsonb))
           end,
           p.note
      from _g_plan p
      join analytics.campaign_step cs on cs.campaign_id = v_pick and cs.seq = p.seq;
    get diagnostics v_g_arts = row_count;

    insert into analytics.content_piece_event
      (shop_id, step_id, event_kind, from_status, to_status, reason, actor_role, payload)
    select v_shop_id, cs.id, 'create', null, 'planned',
           'seed ชุดเลือกลาย เลือกพลอย ตามคำสั่งเจ้าของ 8 ธ.ค. 69 (ร่าง · ยังไม่ผ่านด่านทีม)', 'system',
           jsonb_build_object('seed', '0201', 'plan_code', p.code, 'campaign_id', v_pick, 'wrapper', false)
      from _g_plan p
      join analytics.campaign_step cs on cs.campaign_id = v_pick and cs.seq = p.seq
     order by p.d, p.code;
    get diagnostics v_g_events = row_count;

    if v_g_steps <> 4 or v_g_arts <> 4 or v_g_events <> 4 then
      raise exception '0201 (3b) ด่านท้าย: step=% artifact=% event=% (คาด 4/4/4)', v_g_steps, v_g_arts, v_g_events;
    end if;
    if exists (select 1 from analytics.campaign_step s where s.campaign_id = v_pick and s.piece_status is distinct from 'planned') then
      raise exception '0201 (3b) ด่านท้าย: มีชิ้นที่ไม่ใช่ planned';
    end if;
  end if;

  perform set_config('c2.piece_rpc', '', true);
  if coalesce(current_setting('c2.piece_rpc', true), '') <> '' then
    raise exception '0201 ด่านท้าย: GUC c2.piece_rpc ไม่ถูกล้าง';
  end if;

  raise notice '0201: F1 แก้ % ชิ้น · J03 ปลด hold % · D12 hold ใหม่ % · ชิ้นใหม่ % (แคมเปญ %)',
    v_f1_n, v_j03_n, v_d12_n, v_g_steps, v_pick;
end;
$w201$;

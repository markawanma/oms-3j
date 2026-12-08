-- 0200_ring_showcase_names_music.sql — เปลี่ยนชื่อแบบแหวน 8 แบบหน้า showcase เป็นธีมดนตรี (มติเจ้าของ 8 ธ.ค. 69 · เม็ดเดี่ยว = Solo)
--
-- ทำไม: ชื่อ 7 แบบใน seed 0197 เป็นชื่อชั่วคราว (TODO_OWNER_DESIGN_NAME) · เจ้าของเลือกชื่อแล้ว ⇒ ค่าจริงที่หน้าลูกค้าอ่านอยู่ใน analytics.rb_showcase_design
--
-- ขอบเขตแคบ: แก้เฉพาะ name + short_name ของ 8 แถว · ไม่แตะราคา (rb_showcase_price) / ไซซ์ / lead / เปิดปิด / ลำดับ / default
--   (1) ไม่แก้ trigger/schema — trg_rb_showcase_design_guard ห้ามแก้แค่ shop_id/design_key/created_at · ไม่มี trigger set updated_at (0197 ข้อ 8)
--       ⇒ ตั้ง updated_at/updated_by เองเฉพาะแถวที่ชื่อเปลี่ยนจริง (ข้อ 19) · แถวที่ชื่อตรงใหม่อยู่แล้วไม่ถูกแตะ ⇒ รันซ้ำไม่ทำอะไร
--   (2) guard "ชื่อปัจจุบัน = ค่า seed 0197 ทุกตัวอักษร" — ถ้าเจ้าของเคยแก้ชื่อในหลังบ้านแล้ว (ต่างจาก seed) ข้ามแถวนั้น + raise notice
--       ไม่เขียนทับงานของเจ้าของเงียบๆ · แถวที่ข้ามจะถูกรายงานตอน apply
--   (3) audit: ใช้ action 'seed' (actor null ได้เฉพาะ 'seed' — ไม่มีผู้ใช้ตอน migration) พร้อม before/after เฉพาะแถว+ฟิลด์ที่เปลี่ยน
--       แถว audit ใหม่ทำให้ config_version (= max id ของ audit ต่อร้าน) เดินหน้า ⇒ หน้าหลังบ้านที่เปิดค้างไว้บันทึกแล้วได้ stale_version (ตั้งใจ)
--   (4) cache หน้าลูกค้า (unstable_cache tag · 60 วิ) ล้างจาก migration ไม่ได้ ⇒ ชื่อใหม่ขึ้นภายใน ≤ 60 วินาที
--   (5) rb_text_ok: ชื่อใหม่ผ่าน CHECK constraint ของตารางเอง (name ≤ 40 · short_name ≤ 20 · มีตัวอักษร · "·" ผ่าน) + ตรวจซ้ำใน post-check
do $names$
declare
  v_shop    uuid;
  v_n       integer;
  v_changed integer := 0;
  v_before  jsonb := '{}'::jsonb;
  v_after   jsonb := '{}'::jsonb;
  r         record;
  -- old_* = ค่า seed 0197 · new_* = ชื่อที่เจ้าของเลือก
  v_map constant jsonb := $json$[
    {"key":"solitaire","old_name":"เม็ดเดี่ยว (1 เม็ด)","old_short":"เม็ดเดี่ยว (1 เม็ด)","name":"Solo · แหวนเม็ดเดี่ยว (1 เม็ด)","short_name":"Solo · 1 เม็ด"},
    {"key":"bypass2","old_name":"แหวนไขว้พลอยไข่ 2 เม็ด","old_short":"ไขว้ 2 เม็ด","name":"Duet · แหวนไขว้ 2 เม็ด","short_name":"Duet · ไขว้ 2 เม็ด"},
    {"key":"trinity","old_name":"แหวน TRINITY 3 เม็ด","old_short":"TRINITY 3 เม็ด","name":"Chord · แหวนเรียง 3 เม็ด","short_name":"Chord · 3 เม็ด"},
    {"key":"channel4","old_name":"แหวนฝังล็อค 4 เม็ด","old_short":"ฝังล็อค 4 เม็ด","name":"Beat · แหวนฝังราง 4 เม็ด","short_name":"Beat · ราง 4 เม็ด"},
    {"key":"scroll6","old_name":"แหวนก้นหอย 6 เม็ด","old_short":"ก้นหอย 6 เม็ด","name":"Lyric · แหวนลายก้นหอย 6 เม็ด","short_name":"Lyric · ก้นหอย 6"},
    {"key":"channel6","old_name":"แหวนฝังล็อค 6 เม็ด","old_short":"ฝังล็อค 6 เม็ด","name":"Tempo · แหวนฝังราง 6 เม็ด","short_name":"Tempo · ราง 6 เม็ด"},
    {"key":"bar7","old_name":"แหวนเตย 7 เม็ด","old_short":"เตย 7 เม็ด","name":"Scale · แหวนจับเตย 7 เม็ด","short_name":"Scale · เตย 7 เม็ด"},
    {"key":"small7","old_name":"แหวนแถวเล็ก 7 เม็ด","old_short":"แถวเล็ก 7 เม็ด","name":"Trill · แหวนแถวเล็ก 7 เม็ด","short_name":"Trill · เล็ก 7 เม็ด"}
  ]$json$::jsonb;
begin
  select count(*) into v_n from public.shop;
  if v_n <> 1 then
    raise exception '0200: ต้องมี public.shop 1 แถวพอดี (พบ %)', v_n;
  end if;
  select s.id into v_shop from public.shop s;

  -- ล็อกทุกแถวของร้านตามลำดับเดียวกับ rb_showcase_save (กันชนกับคนกดบันทึกพร้อมกัน)
  perform 1 from analytics.rb_showcase_design d where d.shop_id = v_shop order by d.design_key for update;

  for r in
    select m.key, m.old_name, m.old_short, m.name, m.short_name, d.name as cur_name, d.short_name as cur_short
      from jsonb_to_recordset(v_map) as m(key text, old_name text, old_short text, name text, short_name text)
      left join analytics.rb_showcase_design d on d.shop_id = v_shop and d.design_key = m.key
     order by m.key
  loop
    if r.cur_name is null then
      raise exception '0200: ไม่พบแบบ % ในร้าน (คาดว่ามี 8 แบบจาก 0197)', r.key;
    end if;
    if r.cur_name = r.name and r.cur_short = r.short_name then
      continue;  -- เปลี่ยนแล้ว (idempotent)
    end if;
    if r.cur_name <> r.old_name or r.cur_short <> r.old_short then
      raise notice '0200: ข้าม % — ชื่อใน DB ถูกแก้โดยเจ้าของแล้ว (ต่างจาก seed 0197) ไม่เขียนทับ', r.key;
      continue;
    end if;
    update analytics.rb_showcase_design d
       set name = r.name, short_name = r.short_name, updated_at = clock_timestamp(), updated_by = null
     where d.shop_id = v_shop and d.design_key = r.key;
    v_changed := v_changed + 1;
    v_before := v_before || jsonb_build_object(r.key, jsonb_build_object('name', r.cur_name, 'short_name', r.cur_short));
    v_after  := v_after  || jsonb_build_object(r.key, jsonb_build_object('name', r.name, 'short_name', r.short_name));
  end loop;

  if v_changed > 0 then
    insert into analytics.rb_showcase_audit (shop_id, actor, action, before, after) values (v_shop, null, 'seed', v_before, v_after);
  end if;
  raise notice '0200: เปลี่ยนชื่อ % แบบ', v_changed;
end;
$names$;

-- post-check: ชื่อใหม่ผ่าน rb_text_ok ทุกแถว (กันค่าที่ CHECK ปล่อยแต่ helper ปฏิเสธ — ไม่ควรเกิด) · จำนวนแบบ/default ไม่เปลี่ยน
do $post$
declare
  v_n integer;
begin
  select count(*) into v_n from analytics.rb_showcase_design d
   where not (analytics.rb_text_ok(d.name, 1, 40) and analytics.rb_text_ok(d.short_name, 1, 20));
  if v_n <> 0 then
    raise exception '0200 post-check: มี % แถวที่ชื่อไม่ผ่าน rb_text_ok', v_n;
  end if;
  select count(*) into v_n from analytics.rb_showcase_design d where d.is_default;
  if v_n <> 1 then
    raise exception '0200 post-check: ต้องมีแบบเริ่มต้น 1 แบบพอดี (พบ %)', v_n;
  end if;
end;
$post$;

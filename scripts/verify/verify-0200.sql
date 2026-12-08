-- scripts/verify/verify-0200.sql
-- ทดสอบ 0200_ring_showcase_names_music.sql — do-block + raise exception บังคับ rollback เสมอ (3j-migration-traps #11) · DB เดียว ไม่มี dev
--
-- วิธีรัน
--   ก่อน apply (ซ้อมในทรานแซกชันเดียว): cat supabase/migrations/0200_ring_showcase_names_music.sql scripts/verify/verify-0200.sql > <ไฟล์รวมใน scratchpad> แล้ว node scripts/run-sql.mjs <ไฟล์รวม> (ห้าม --commit)
--   หลัง apply จริง: node scripts/run-sql.mjs scripts/verify/verify-0200.sql
--   เคส idempotent / เจ้าของแก้ชื่อไว้แล้ว: ต่อไฟล์เองใน scratchpad — migration 2 รอบ · หรือ update ชื่อ 1 แบบก่อน migration แล้วดูว่าแบบนั้นไม่ถูกเขียนทับ (verify นี้ไม่ครอบ — ดูตารางข้างล่าง)
--
-- ตารางแมป "ข้อในบรีฟ → เทสต์"
--  ชื่อครบ 8 (name + short_name ตรงมติเจ้าของทุกตัวอักษร)      : T1
--  ค่าอื่นไม่เปลี่ยน (ราคา/ไซซ์/lead/เปิดปิด/ลำดับ/default)        : T2 · ราคาไม่มีแถวใหม่ T3
--  มี audit + before/after + config_version เดินหน้า              : T4
--  rb_text_ok รับ "·" · ชื่อใหม่ผ่านทุกแถว                         : T5
--  หน้าลูกค้า (rb_showcase_public) เห็นชื่อใหม่ครบ 8               : T6
--  ไม่มี overload/ไม่มี grant รั่ว (migration ไม่แตะฟังก์ชัน)        : T7
--  rollback ไม่ทิ้งร่องรอย                                         : ท้ายไฟล์ raise exception · ตรวจนับ audit/ชื่อซ้ำหลังรันแยก
--  idempotent (รัน migration ซ้ำ ไม่เพิ่ม audit)                   : ไม่มีใน verify นี้ — ซ้อมด้วยไฟล์ต่อ migration 2 รอบใน scratchpad
--  เจ้าของแก้ชื่อไว้ก่อน ไม่ถูกเขียนทับ                              : ไม่มีใน verify นี้ — ซ้อมด้วยไฟล์ต่อ update ก่อน migration ใน scratchpad
do $v0200$
declare
  v_log   text := E'\n=== verify-0200 ===\n';
  v_shop  uuid;
  v_pass  integer := 0;
  v_fail  integer := 0;
  v_ok    boolean;
  v_n     integer;
  v_pub   jsonb;
  v_exp constant jsonb := $json$[
    {"key":"solitaire","name":"Solo · แหวนเม็ดเดี่ยว (1 เม็ด)","short":"Solo · 1 เม็ด","price":790,"smin":50,"smax":60,"sort":10,"def":true},
    {"key":"bypass2","name":"Duet · แหวนไขว้ 2 เม็ด","short":"Duet · ไขว้ 2 เม็ด","price":890,"smin":55,"smax":58,"sort":20,"def":false},
    {"key":"trinity","name":"Chord · แหวนเรียง 3 เม็ด","short":"Chord · 3 เม็ด","price":890,"smin":50,"smax":60,"sort":30,"def":false},
    {"key":"channel4","name":"Beat · แหวนฝังราง 4 เม็ด","short":"Beat · ราง 4 เม็ด","price":890,"smin":50,"smax":60,"sort":40,"def":false},
    {"key":"scroll6","name":"Lyric · แหวนลายก้นหอย 6 เม็ด","short":"Lyric · ก้นหอย 6","price":890,"smin":50,"smax":60,"sort":50,"def":false},
    {"key":"channel6","name":"Tempo · แหวนฝังราง 6 เม็ด","short":"Tempo · ราง 6 เม็ด","price":890,"smin":50,"smax":60,"sort":60,"def":false},
    {"key":"bar7","name":"Scale · แหวนจับเตย 7 เม็ด","short":"Scale · เตย 7 เม็ด","price":890,"smin":50,"smax":60,"sort":70,"def":false},
    {"key":"small7","name":"Trill · แหวนแถวเล็ก 7 เม็ด","short":"Trill · เล็ก 7 เม็ด","price":890,"smin":50,"smax":60,"sort":80,"def":false}
  ]$json$::jsonb;
begin
  select s.id into v_shop from public.shop s;

  -- T1 ชื่อครบ 8 ตรงมติ
  select count(*) into v_n
    from jsonb_to_recordset(v_exp) as e(key text, name text, short text, price int, smin int, smax int, sort int, def boolean)
    join analytics.rb_showcase_design d on d.shop_id = v_shop and d.design_key = e.key and d.name = e.name and d.short_name = e.short;
  v_ok := v_n = 8;
  v_log := v_log || 'T1 ชื่อตรงมติ 8/8 (พบ ' || v_n || '): ' || case when v_ok then 'PASS' else 'FAIL' end || E'\n';
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;

  -- T2 ค่าอื่นเท่า seed 0197 (ราคาปัจจุบัน/ไซซ์/lead/เปิด/ลำดับ/default) · ค่าสดที่เจ้าของเคยแก้ภายหลังจะตกที่นี่ = ต้องไปดูเอง ไม่ใช่บั๊กของ 0200
  select count(*) into v_n
    from jsonb_to_recordset(v_exp) as e(key text, name text, short text, price int, smin int, smax int, sort int, def boolean)
    join analytics.rb_showcase_design d on d.shop_id = v_shop and d.design_key = e.key
     and d.size_min = e.smin and d.size_max = e.smax and d.lead_days = 21 and d.is_enabled and d.sort = e.sort and d.is_default = e.def
    cross join lateral (select p.price_thb from analytics.rb_showcase_price p where p.shop_id = d.shop_id and p.design_key = d.design_key
                         order by p.effective_from desc limit 1) cp
   where cp.price_thb = e.price;
  v_ok := v_n = 8;
  v_log := v_log || 'T2 ค่าอื่นไม่เปลี่ยน 8/8 (พบ ' || v_n || '): ' || case when v_ok then 'PASS' else 'FAIL' end || E'\n';
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;

  -- T3 ไม่มีแถวราคาใหม่ (insert-only: 0200 ต้องไม่เพิ่ม)
  select count(*) into v_n from analytics.rb_showcase_price p where p.shop_id = v_shop;
  v_ok := v_n = 8;
  v_log := v_log || 'T3 แถวราคา = ' || v_n || ' (ปกติ 8 ถ้าเจ้าของยังไม่เคยแก้ราคา): ' || case when v_ok then 'PASS' else 'FAIL' end || E'\n';
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;

  -- T4 audit: มีแถว seed ที่ before ไม่ null และ after ของ solitaire = ชื่อใหม่ · config_version = max id
  v_ok := exists (select 1 from analytics.rb_showcase_audit a
                   where a.shop_id = v_shop and a.action = 'seed' and a.actor is null and a.before is not null
                     and a.before -> 'solitaire' ->> 'name' = 'เม็ดเดี่ยว (1 เม็ด)'
                     and a.after -> 'solitaire' ->> 'name' = 'Solo · แหวนเม็ดเดี่ยว (1 เม็ด)'
                     and (select count(*) from jsonb_object_keys(a.after)) = 8
                     and a.id = (select max(z.id) from analytics.rb_showcase_audit z where z.shop_id = v_shop));
  v_log := v_log || 'T4 audit seed before/after 8 แบบ เป็นแถวล่าสุด (= config_version): ' || case when v_ok then 'PASS' else 'FAIL' end || E'\n';
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;

  -- T5 rb_text_ok รับ "·" + ผ่านทุกแถว
  v_ok := analytics.rb_text_ok('Solo · 1 เม็ด', 1, 20) and not exists (
            select 1 from analytics.rb_showcase_design d where not (analytics.rb_text_ok(d.name, 1, 40) and analytics.rb_text_ok(d.short_name, 1, 20)));
  v_log := v_log || 'T5 rb_text_ok รับ "·" และทุกแถวผ่าน: ' || case when v_ok then 'PASS' else 'FAIL' end || E'\n';
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;

  -- T6 payload หน้าลูกค้าเห็นชื่อใหม่ครบ
  v_pub := analytics.rb_showcase_public(v_shop, null);
  select count(*) into v_n
    from jsonb_to_recordset(v_exp) as e(key text, name text, short text, price int, smin int, smax int, sort int, def boolean)
    join jsonb_to_recordset(v_pub -> 'designs') as p(key text, name text, short_name text) on p.key = e.key and p.name = e.name and p.short_name = e.short;
  v_ok := v_n = 8 and v_pub ->> 'default_key' = 'solitaire';
  v_log := v_log || 'T6 rb_showcase_public ชื่อใหม่ 8/8 + default solitaire (พบ ' || v_n || '): ' || case when v_ok then 'PASS' else 'FAIL' end || E'\n';
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;

  -- T7 ไม่มี overload ของ rb_showcase_* และไม่มี EXECUTE รั่วให้ PUBLIC/anon/authenticated
  select count(*) into v_n from (select proname from pg_proc where pronamespace = 'analytics'::regnamespace and proname like 'rb\_showcase\_%'
                                  group by proname having count(*) > 1) x;
  v_ok := v_n = 0 and not exists (
            select 1 from pg_proc p cross join lateral aclexplode(p.proacl) a
             where p.pronamespace = 'analytics'::regnamespace and p.proname like 'rb\_showcase\_%' and a.privilege_type = 'EXECUTE'
               and (a.grantee = 0 or a.grantee = 'anon'::regrole or a.grantee = 'authenticated'::regrole));
  v_log := v_log || 'T7 ไม่มี overload / grant รั่ว: ' || case when v_ok then 'PASS' else 'FAIL' end || E'\n';
  if v_ok then v_pass := v_pass + 1; else v_fail := v_fail + 1; end if;

  v_log := v_log || 'PASS=' || v_pass || ' FAIL=' || v_fail;
  raise exception '%', v_log;  -- บังคับ rollback ทั้งก้อน + รายงานผล
end;
$v0200$;

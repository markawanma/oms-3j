-- scripts/verify/verify-0197.sql
-- ทดสอบ 0197_ring_showcase_admin.sql — do-block + raise exception บังคับ rollback เสมอ (3j-migration-traps #11) · DB เดียว ไม่มี dev
-- ข้อมูลทดสอบทั้งหมดเปลี่ยนผ่าน RPC rb_showcase_save เท่านั้น (ยกเว้นเคสที่ตั้งใจพิสูจน์ว่า "trigger/CHECK/grant ตอบโต้การเขียนตรง" — ทำใน subtransaction ที่ rollback)
--
-- วิธีรัน (Part 0 = ลง DDL ในทรานแซกชันเดียวกัน: snapshot + migration + verify ต่อเป็นไฟล์เดียว)
--   cat scripts/verify/verify-0197-snapshot.sql supabase/migrations/0197_ring_showcase_admin.sql scripts/verify/verify-0197.sql > <ไฟล์รวม ใน scratchpad>
--   node scripts/run-sql.mjs <ไฟล์รวม>            (🔴 ห้าม --commit / --record)
-- หลัง apply จริง: node scripts/run-sql.mjs scripts/verify/verify-0197.sql (เคส seed แบบ "ค่าสด" ขึ้น SKIP ถ้าเจ้าของเคยบันทึกแล้ว · เคส N7 SKIP เพราะไม่มี snapshot)
--
-- อ่านผล: บรรทัดสรุปท้ายสุดอยู่ในข้อความ error รูปแบบ "ชื่อเทสต์: PASS|SKIP|FAIL" · ท้ายสุด "PASS=n SKIP=n FAIL=n" · SKIP (ok = null) = ไม่มีข้อมูลให้ทดสอบ ห้ามอ่านเป็นผ่าน
--   ตัวเลขเงินในไฟล์นี้ที่ไม่ใช่ค่า seed (เช่น +60 · 800/801 · 100 · 100000) เป็นตัวอย่างสำหรับทดสอบ ไม่ใช่ราคาจริงของร้าน
--
-- ============================================================================
-- ตารางแมป "ข้อในบรีฟ/design → เทสต์ที่ครอบ" (design §8 H1–H20 · §9 N1–N8)
-- ============================================================================
--  H1  ราคา 0/ติดลบ/"NaN"/"890"/890.5/1e9/null/ขาด key/นอก 100–100000            : T04a (+ T04b ขาด/เกินฟิลด์) · CHECK ตรงตาราง T07c
--  H2  ไซซ์ min>max · นอก 45–68 · ไม่ใช่จำนวนเต็ม/สตริง/null                       : T04c · T04d · CHECK ตรงตาราง T07c
--  H3  ปิดทุกแบบ                                                                  : T04g (RPC) · T07e (constraint trigger deferred)
--  H4  default เป็นแบบที่ปิด · default 0 หรือ 2 แบบ                                 : T04g (RPC) · T07c (CHECK + unique index) · T07e (trigger)
--  H5  คนที่ไม่ใช่ทีม (ไม่ login / staff) ที่ชั้นหน้าเว็บ/action                      : ไม่มีใน SQL — page gate + isOwnerOrAdmin อยู่ฝั่ง TS (lib/actions/ring-builder.ts)
--        ระดับ DB: actor ที่ไม่ใช่ owner/admin ของร้าน                              : T05 (รวมข้อ H6)
--  H6  ปลอม p_actor เป็น uuid ที่ไม่ใช่ owner/admin (save + admin) · actor null · ร้านอื่น : T05
--  H7  anon/authenticated ยิง RPC/ตารางตรง                                         : T01 (ACL) · T08 (จำลองกำแพงนอกหลุด: grant usage → set role → ต้อง 42501)
--  H8  service_role เขียนตารางตรง (ข้าม RPC)                                       : T01f (grant select อย่างเดียว) · T08c (ลอง insert/update/delete/truncate จริงใต้ role)
--  H9  host tools. เขียนได้ (middleware บล็อก next-action)                          : ไม่มีใน SQL — middleware + TOOLS_PASSTHROUGH_ALTERNATIVES test (ฝั่ง TS)
--  H10 ลิงก์ r=<แบบที่ปิด> เห็นชื่อ/ราคา                                             : ไม่มีใน SQL ส่วน RSC/DOM · ส่วน DB: payload ลูกค้าไม่มีชื่อ/ราคาแบบที่ปิดเลย = T03 · T06f
--  H11 key ไม่รู้จัก/ขาด/ซ้ำ/ไม่ใช่ array/ไม่ใช่ object                                : T04e
--  H12 สองคนบันทึกทับกัน (stale_version)                                           : T04f (เวอร์ชันไม่ตรง · null · stale มาก่อน invalid) — ⚠️ race 2 connection จริงจำลองใน do-block ไม่ได้ (ดู "ไม่มีเทสต์ครอบ")
--  H13 ราคาเปลี่ยนเกิน 2 เท่า/ต่ำกว่าครึ่งโดยไม่ยืนยัน (ขอบ 2 เท่า/ครึ่งพอดีต้องผ่าน)    : T04h (ห้าม) · T06e (ขอบผ่าน + ยืนยันผ่าน)
--  H14 ชื่อมีอักขระล่องหน/bidi/ควบคุม/ยาวเกิน/ไม่ใช่สตริง                              : T04i (name) · T04j (short_name) · HTML = ไม่ครอบใน SQL (React escape — ฝั่ง TS)
--  H15 แก้/ลบประวัติราคา/audit · TRUNCATE · ลบแบบ · แก้ key                          : T07a · T07b
--  H16 โหมด safe มีตัวเลข "…บาท"/"…วัน"                                              : ไม่มีใน SQL — unit ฝั่ง TS (P2)
--  H17 ราคาบนจอ ≠ LINE ≠ รูป                                                        : ไม่มีใน SQL — test ฝั่ง TS (P2)
--  H18 DB ล้มแล้ว safe ถูก cache ค้าง                                               : ไม่มีใน SQL — test ฝั่ง TS (P2)
--  H19 แถวใน DB ที่ไม่มี builder ในโค้ดถูกแสดง/เปิด                                    : ไม่มีใน SQL — mapper whitelist + action ปฏิเสธ (ฝั่ง TS · P2/P3) · DB ไม่รู้จัก ShowcaseDesignId
--  H20 save ทำ updated_at ของแถวที่ไม่เปลี่ยนขยับ                                    : T06a (ไม่เปลี่ยนอะไรเลย) · T06b (เปลี่ยนราคาอย่างเดียว) · T06c (เปลี่ยนทีละแบบ ทุกแบบ)
--  N1  ลิงก์เดิม/RTL เดิมทั้งหมดผ่าน                                                 : ไม่มีใน SQL — ฝั่ง TS (SEED_CATALOG)
--  N2  ราคา 790 (solitaire)/890 (อีก 7) · ไซซ์ · ลำดับ · default · ชื่อ · lead เท่าเดิม     : T02 (ค่าใน audit 'seed' เสมอ + ค่าสดถ้ายังไม่เคยแก้)
--  N3  DB ล่ม/ช้า/ไม่มี env → render ครบ                                              : ไม่มีใน SQL — ฝั่ง TS (P2)
--  N4  tools. ไม่มี Set-Cookie · bundle ไม่โต                                         : ไม่มีใน SQL — ฝั่ง TS
--  N5  quiz CTA · submit quiz ยิงครั้งเดียว                                           : ไม่มีใน SQL — ฝั่ง TS
--  N6  บันทึกรูป · ปุ่มแก้ P1d                                                        : ไม่มีใน SQL — ฝั่ง TS
--  N7  rb_* ของ 0196 ไม่ถูกแตะ (definition + ACL)                                    : T09 (ต้องรันแบบรวมไฟล์ที่มี snapshot ไม่งั้น SKIP)
--  N8  ยิงฟังก์ชันใหม่ใส่ข้อมูลจริง: save ที่ไม่เปลี่ยนอะไร = ไม่เขียนแถวใด · เปลี่ยนราคาแบบเดียว = ราคา 1 แถว + audit 1 แถว แถวอื่นไม่ขยับ · ทุกแบบ : T06a · T06b · T06c
--  brief "เคสต้องไม่พัง": seed = 790/890 : T02 · catalog ลูกค้าไม่มีแบบที่ปิด : T03 · T06f · บันทึกปกติผ่าน + มี audit : T06b · T06d (ขอบค่า) · T06f (สลับ default) · T06g (ลำดับ) · T06j (ใต้ role service_role จริง)
--  อื่นๆ: ราคาใหม่มีผลทันที (ไม่รอ 1 วินาทีแบบ 0196) : T06b · ประวัติราคา ≤ 10 + audit ≤ 30 ต่อ payload : T06i · ไม่มี overload/ACL สะอาดปลายทาง : T01 · T10
--  migration-traps: ข้อ 1 overload T01a · ข้อ 2/18 grant สี่ชื่อ T01c-T01f · ข้อ 4 NaN T04a/T04c-d (jsonb ไม่มี NaN literal — สตริง "NaN" ตกที่ชนิด) ·
--    ข้อ 17 (ยิงใส่ข้อมูลจริงทุกแบบ) T06c · ข้อ 19 (updated_at) T06a-c · ข้อ 22 (now คงที่) ใช้ clock_timestamp/pg_sleep ไม่เทียบ now() ·
--    ข้อ 13 (ด่านว่าง) ราคา null/ขาด key ทดสอบแยกกัน T04a/T04b
--  isolation (Low-1 security: save ต้อง read committed) : ไฟล์แยก verify-0197-isolation.sql (เปลี่ยน isolation กลางทรานแซกชันของ do-block หลักไม่ได้)
--  ข้อที่ **ไม่มีเทสต์ครอบใน SQL**: H5 (ชั้นหน้าเว็บ) H9 H16 H17 H18 H19 N1 N3-N6 (ฝั่ง TS) ·
--    race 2 connection พร้อมกัน (สองคนกดบันทึก/ล็อกแถวรอกัน) — do-block ทรานแซกชันเดียวมีสอง connection ไม่ได้ · T04f พิสูจน์แค่ "เวอร์ชันไม่ตรง = ตก" ไม่พิสูจน์ว่า for update ทำให้คนที่สองเห็นเวอร์ชันใหม่ ·
--    RSC payload/DOM ไม่มีชื่อแบบที่ปิด (H10 ส่วน client) · mutant (ตัดด่านชั่วคราวแล้วเทสต์ต้องล้ม) ไม่ได้ทำ — ใช้เทสต์เชิงพฤติกรรมตรงๆ แทน
-- ============================================================================

do $pre197$
begin
  if to_regclass('analytics.rb_showcase_design') is null then
    raise exception 'verify-0197: ยังไม่มีตาราง rb_showcase_* — dry-run ก่อน apply ต้องต่อไฟล์ snapshot + migration + verify เป็นไฟล์เดียว (cat ... > ไฟล์รวม)';
  end if;
end;
$pre197$;

create temp table _vr (
  n      serial,
  name   text not null,
  ok     boolean,
  detail text
) on commit drop;

create temp table _ctx (shop uuid not null, actor uuid not null) on commit drop;

create function pg_temp.chk(p_name text, p_ok boolean, p_detail text default '') returns void
language plpgsql as $f$
begin
  insert into _vr (name, ok, detail) values (p_name, coalesce(p_ok, false), p_detail);
  raise notice '[live] % = %', p_name, case when coalesce(p_ok, false) then 'PASS' else 'FAIL / ' || coalesce(p_detail, '') end;
end
$f$;

create function pg_temp.skip(p_name text, p_detail text) returns void
language plpgsql as $f$
begin
  insert into _vr (name, ok, detail) values (p_name, null, p_detail);
  raise notice '[live] % = SKIP / %', p_name, p_detail;
end
$f$;

create function pg_temp.sh() returns uuid language sql as $f$ select shop from _ctx $f$;
create function pg_temp.ac() returns uuid language sql as $f$ select actor from _ctx $f$;

-- รันคำสั่งแล้วคืน 'OK' หรือ 'sqlstate:hint' (ไม่ให้ error ทะลุออกมาพังทั้งบล็อก)
create function pg_temp.t_try(p_sql text) returns text
language plpgsql as $f$
declare
  v_state text;
  v_hint text;
begin
  execute p_sql;
  return 'OK';
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint;
  v_state := sqlstate;
  return v_state || ':' || coalesce(v_hint, '');
end
$f$;

-- ทดสอบ constraint trigger แบบ deferred: รันคำสั่ง → บังคับตรวจเดี๋ยวนี้ → ย้อนกลับเสมอ (สำเร็จก็ย้อน ไม่ทิ้งแถวไว้) · คืน 'OK' หรือ 'sqlstate:hint'
create function pg_temp.t_probe(p_sql text) returns text
language plpgsql as $f$
declare
  v_state text;
  v_hint text;
begin
  execute p_sql;
  set constraints all immediate;
  raise exception 'probe ok' using errcode = 'RB001';
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint;
  v_state := sqlstate;
  if v_state = 'RB001' then
    return 'OK';
  end if;
  return v_state || ':' || coalesce(v_hint, '');
end
$f$;

-- รันคำสั่งใต้ role อื่น (set local role) แล้วคืน role กลับเสมอ · คืน 'OK' หรือ 'sqlstate:ข้อความ'
create function pg_temp.t_as(p_role text, p_sql text) returns text
language plpgsql as $f$
declare
  v_res text;
begin
  execute format('set local role %I', p_role);
  begin
    execute p_sql;
    v_res := 'OK';
  exception when others then
    v_res := sqlstate || ':' || sqlerrm;
  end;
  reset role;
  return v_res;
end
$f$;

create function pg_temp.ver() returns bigint
language sql as $f$ select coalesce(max(a.id), 0) from analytics.rb_showcase_audit a where a.shop_id = pg_temp.sh() $f$;

create function pg_temp.n_audit() returns integer
language sql as $f$ select count(*)::int from analytics.rb_showcase_audit a where a.shop_id = pg_temp.sh() $f$;

create function pg_temp.n_price(p_key text) returns integer
language sql as $f$ select count(*)::int from analytics.rb_showcase_price p where p.shop_id = pg_temp.sh() and p.design_key = p_key $f$;

create function pg_temp.price_of(p_key text) returns integer
language sql as $f$
  select p.price_thb from analytics.rb_showcase_price p where p.shop_id = pg_temp.sh() and p.design_key = p_key order by p.effective_from desc limit 1
$f$;

-- md5 ของทุกคอลัมน์ของแถวแบบ (ยกเว้น key ที่ระบุ) — ใช้พิสูจน์ว่าแถวที่ไม่เปลี่ยนไม่ขยับแม้แต่ updated_at (ข้อ 19)
create function pg_temp.md_design(p_exclude text[]) returns text
language sql as $f$
  select md5(coalesce(string_agg(format('%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s', d.design_key, d.name, d.short_name, d.size_min, d.size_max, d.lead_days,
                                        d.is_enabled, d.is_default, d.sort, d.updated_at, coalesce(d.updated_by::text, '-')), ';' order by d.design_key), ''))
    from analytics.rb_showcase_design d
   where d.shop_id = pg_temp.sh() and d.design_key <> all (p_exclude)
$f$;

create function pg_temp.md_price(p_exclude text[]) returns text
language sql as $f$
  select md5(coalesce(string_agg(format('%s|%s|%s', p.design_key, p.effective_from, p.price_thb), ';' order by p.design_key, p.effective_from), ''))
    from analytics.rb_showcase_price p
   where p.shop_id = pg_temp.sh() and p.design_key <> all (p_exclude)
$f$;

-- items ฐาน = สถานะปัจจุบันของทุกแบบ (รูปแบบเดียวกับที่ UI ส่ง)
create function pg_temp.base_items() returns jsonb
language sql as $f$
  select jsonb_agg(jsonb_build_object(
           'key', d.design_key, 'name', d.name, 'short_name', d.short_name, 'price_thb', pg_temp.price_of(d.design_key),
           'size_min', d.size_min, 'size_max', d.size_max, 'lead_days', d.lead_days,
           'is_enabled', d.is_enabled, 'is_default', d.is_default, 'sort', d.sort) order by d.sort, d.design_key)
    from analytics.rb_showcase_design d where d.shop_id = pg_temp.sh()
$f$;

create function pg_temp.mut(p_items jsonb, p_key text, p_field text, p_val jsonb) returns jsonb
language sql as $f$
  select jsonb_agg(case when t.e ->> 'key' = p_key then jsonb_set(t.e, array[p_field], p_val) else t.e end order by t.ord)
    from jsonb_array_elements(p_items) with ordinality as t(e, ord)
$f$;

create function pg_temp.all_set(p_items jsonb, p_field text, p_val jsonb) returns jsonb
language sql as $f$
  select jsonb_agg(jsonb_set(t.e, array[p_field], p_val) order by t.ord)
    from jsonb_array_elements(p_items) with ordinality as t(e, ord)
$f$;

create function pg_temp.drop_key(p_items jsonb, p_key text) returns jsonb
language sql as $f$
  select coalesce(jsonb_agg(t.e order by t.ord), '[]'::jsonb)
    from jsonb_array_elements(p_items) with ordinality as t(e, ord) where t.e ->> 'key' <> p_key
$f$;

create function pg_temp.drop_field(p_items jsonb, p_key text, p_field text) returns jsonb
language sql as $f$
  select jsonb_agg(case when t.e ->> 'key' = p_key then t.e - p_field else t.e end order by t.ord)
    from jsonb_array_elements(p_items) with ordinality as t(e, ord)
$f$;

-- บันทึกด้วยเวอร์ชันปัจจุบัน (คืน payload) / พยายามบันทึก (คืน 'OK' หรือ 'sqlstate:hint')
create function pg_temp.sv(p_items jsonb, p_confirm boolean default false) returns jsonb
language sql as $f$ select analytics.rb_showcase_save(pg_temp.sh(), pg_temp.ac(), pg_temp.ver(), p_items, p_confirm) $f$;

create function pg_temp.sv_try(p_items jsonb, p_confirm boolean default false, p_ver bigint default null) returns text
language sql as $f$
  select pg_temp.t_try(format('select analytics.rb_showcase_save(%L, %L, %s, %L::jsonb, %L)', pg_temp.sh(), pg_temp.ac(), coalesce(p_ver, pg_temp.ver()), p_items, p_confirm))
$f$;

-- ทดลองค่าหลายค่าในช่องเดียวของแบบเดียว · คืนรายการที่ผลไม่ตรงที่คาด (ว่าง = ผ่านทุกค่า)
create function pg_temp.try_field(p_key text, p_field text, p_cases text[], p_expect text) returns text
language plpgsql as $f$
declare
  c text;
  v_res text;
  v_fail text := '';
begin
  foreach c in array p_cases loop
    v_res := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), p_key, p_field, c::jsonb));
    if v_res <> p_expect then
      v_fail := v_fail || format('[%s=%s => %s] ', p_field, c, v_res);
    end if;
  end loop;
  return v_fail;
end
$f$;

-- ตั้งค่าหนึ่งช่องของแบบเดียวด้วยหลายค่าตามลำดับ (ขอบค่าที่ต้องผ่าน) · คืนรายการที่ไม่ผ่าน/อ่านกลับไม่ตรง (ว่าง = ผ่านหมด)
create function pg_temp.try_ok_field(p_key text, p_field text, p_cases text[], p_confirm boolean) returns text
language plpgsql as $f$
declare
  c text;
  v_res text;
  v_got text;
  v_fail text := '';
begin
  foreach c in array p_cases loop
    v_res := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), p_key, p_field, c::jsonb), p_confirm);
    if p_field = 'price_thb' then
      v_got := pg_temp.price_of(p_key)::text;
    else
      select (to_jsonb(d) ->> p_field) into v_got from analytics.rb_showcase_design d where d.shop_id = pg_temp.sh() and d.design_key = p_key;
    end if;
    if v_res <> 'OK' or v_got is distinct from trim(both '"' from c) then
      v_fail := v_fail || format('[%s=%s => %s got=%s] ', p_field, left(c, 12), v_res, coalesce(v_got, 'null'));
    end if;
  end loop;
  return v_fail;
end
$f$;

-- คำสั่ง insert แบบ (เขียนตรงตาราง — ใช้กับ t_probe เท่านั้น)
create function pg_temp.ins_design(p_key text, p_name text, p_short text, p_smin int, p_smax int, p_lead int, p_en boolean, p_df boolean, p_sort int) returns text
language sql as $f$
  select format('insert into analytics.rb_showcase_design (shop_id, design_key, name, short_name, size_min, size_max, lead_days, is_enabled, is_default, sort) values (%L, %L, %L, %L, %s, %s, %s, %L, %L, %s)',
                pg_temp.sh(), p_key, p_name, p_short, p_smin, p_smax, p_lead, p_en, p_df, p_sort)
$f$;

create function pg_temp.keys(p_j jsonb) returns text
language sql as $f$ select string_agg(k, ',' order by k) from jsonb_object_keys(p_j) k $f$;

create function pg_temp.cat_keys(p_cat jsonb) returns text
language sql as $f$ select coalesce(string_agg(t.e ->> 'key', ',' order by t.ord), '') from jsonb_array_elements(p_cat -> 'designs') with ordinality as t(e, ord) $f$;

create function pg_temp.cat_price(p_cat jsonb, p_key text) returns integer
language sql as $f$ select (e ->> 'price_thb')::int from jsonb_array_elements(p_cat -> 'designs') e where e ->> 'key' = p_key $f$;

-- สิทธิ์ EXECUTE ที่ไม่ควรมีบนฟังก์ชันใดก็ตามในสคีมา analytics (PUBLIC=grantee 0 · anon · authenticated) — logic เดียวกับ scripts/check-analytics-grants.sql ส่วนที่ 1
create function pg_temp.fn_leaks() returns int
language sql as $f$
select count(*)::int
from pg_proc p
cross join lateral aclexplode(p.proacl) a
where p.pronamespace = 'analytics'::regnamespace
  and a.privilege_type = 'EXECUTE'
  and (a.grantee = 0 or a.grantee = 'anon'::regrole or a.grantee = 'authenticated'::regrole)
$f$;

do $verify0197$
declare
  v_log text;
  v_pass int; v_skip int; v_fail int;
  v_shop uuid; v_actor uuid; v_staff uuid;

  -- ค่า seed ที่ล็อก (วันที่ทำ 0197 = ค่าบน prod ตาม designs.ts + config.ts) — เขียนซ้ำที่นี่โดยตั้งใจ ไม่ลอกจาก migration
  v_expected constant jsonb := $json$
  {"solitaire":{"name":"เม็ดเดี่ยว (1 เม็ด)","short_name":"เม็ดเดี่ยว (1 เม็ด)","price_thb":790,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":true,"sort":10},
   "bypass2":{"name":"แหวนไขว้พลอยไข่ 2 เม็ด","short_name":"ไขว้ 2 เม็ด","price_thb":890,"size_min":55,"size_max":58,"lead_days":21,"is_enabled":true,"is_default":false,"sort":20},
   "trinity":{"name":"แหวน TRINITY 3 เม็ด","short_name":"TRINITY 3 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":30},
   "channel4":{"name":"แหวนฝังล็อค 4 เม็ด","short_name":"ฝังล็อค 4 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":40},
   "scroll6":{"name":"แหวนก้นหอย 6 เม็ด","short_name":"ก้นหอย 6 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":50},
   "channel6":{"name":"แหวนฝังล็อค 6 เม็ด","short_name":"ฝังล็อค 6 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":60},
   "bar7":{"name":"แหวนเตย 7 เม็ด","short_name":"เตย 7 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":70},
   "small7":{"name":"แหวนแถวเล็ก 7 เม็ด","short_name":"แถวเล็ก 7 เม็ด","price_thb":890,"size_min":50,"size_max":60,"lead_days":21,"is_enabled":true,"is_default":false,"sort":80}}
  $json$::jsonb;

  v_base jsonb; v_j jsonb; v_j2 jsonb; v_cat jsonb; v_cat2 jsonb; v_adm jsonb; v_items jsonb;
  v_s text; v_s2 text; v_s3 text; v_s4 text; v_s5 text; v_fails text;
  v_int int; v_int2 int; v_int3 int; v_int4 int;
  v_ver0 bigint; v_ver1 bigint;
  v_md0 text; v_md1 text; v_md2 text; v_md3 text;
  v_edited boolean;
  v_key text; v_key2 text; v_defkey text;
  v_eff timestamptz;
  v_pre_auth boolean; v_pre_anon boolean;
  v_bool boolean; v_i int; v_key3 text;
  v_name text; v_short text;
  r record;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

  -- ร้าน + ผู้ทำรายการ owner/admin จริง (ข้อมูลเดิมของ DB — ไม่สร้างสมาชิกใหม่) · ต้องเป็นร้านที่มี showcase
  select m.shop_id, m.user_id into v_shop, v_actor
    from public.shop_member m
   where m.role in ('owner', 'admin') and exists (select 1 from analytics.rb_showcase_design d where d.shop_id = m.shop_id)
   order by m.role, m.user_id limit 1;
  if v_shop is null then
    raise exception 'verify-0197: ไม่มี owner/admin ของร้านที่มีข้อมูล rb_showcase_design — ทดสอบไม่ได้';
  end if;
  select m.user_id into v_staff from public.shop_member m where m.shop_id = v_shop and m.role not in ('owner', 'admin') limit 1;
  insert into _ctx values (v_shop, v_actor);
  select exists (select 1 from analytics.rb_showcase_audit a where a.shop_id = v_shop and a.action = 'save') into v_edited;

  -- --------------------------------------------------------------------
  -- T01 — สิทธิ์/overload (ข้อ 1/2/7/18) · H7 H8
  -- --------------------------------------------------------------------
  select count(*) into v_int from (select proname from pg_proc where pronamespace = 'analytics'::regnamespace and proname like 'rb\_showcase\_%' group by proname having count(*) > 1) d;
  perform pg_temp.chk('T01a (ไม่มี overload ของ rb_showcase_*)', v_int = 0, 'dup=' || v_int);
  select count(*) into v_int from pg_proc where pronamespace = 'analytics'::regnamespace and proname like 'rb\_showcase\_%';
  perform pg_temp.chk('T01b (จำนวนฟังก์ชัน rb_showcase_* = 7: 3 RPC + 4 ภายใน)', v_int = 7, 'n=' || v_int);
  perform pg_temp.chk('T01c (ไม่มี EXECUTE ให้ PUBLIC/anon/authenticated บนฟังก์ชันใดในสคีมา analytics)', pg_temp.fn_leaks() = 0, 'leaks=' || pg_temp.fn_leaks());
  select count(*) into v_int from pg_proc p
   where p.pronamespace = 'analytics'::regnamespace and p.proname in ('rb_showcase_public', 'rb_showcase_admin', 'rb_showcase_save')
     and not has_function_privilege('service_role', p.oid, 'execute');
  perform pg_temp.chk('T01d (RPC ทั้ง 3 service_role execute ได้)', v_int = 0, 'missing=' || v_int);
  select count(*) into v_int from pg_proc p
   where p.pronamespace = 'analytics'::regnamespace and p.proname in ('rb_showcase_int', 'rb_showcase_design_guard', 'rb_showcase_set_check', 'rb_showcase_admin_payload')
     and has_function_privilege('service_role', p.oid, 'execute');
  perform pg_temp.chk('T01e (ฟังก์ชันภายใน 4 ตัว service_role execute ไม่ได้)', v_int = 0, 'leak=' || v_int);
  select count(*) into v_int
    from unnest(array['rb_showcase_design', 'rb_showcase_price', 'rb_showcase_audit']) t
   where not has_table_privilege('service_role', 'analytics.' || t, 'select')
      or has_table_privilege('service_role', 'analytics.' || t, 'insert')
      or has_table_privilege('service_role', 'analytics.' || t, 'update')
      or has_table_privilege('service_role', 'analytics.' || t, 'delete')
      or has_table_privilege('service_role', 'analytics.' || t, 'truncate')
      or has_table_privilege('service_role', 'analytics.' || t, 'maintain')
      or has_table_privilege('service_role', 'analytics.' || t, 'references')
      or has_table_privilege('service_role', 'analytics.' || t, 'trigger')
      or has_table_privilege('anon', 'analytics.' || t, 'select')
      or has_table_privilege('authenticated', 'analytics.' || t, 'select');
  perform pg_temp.chk('T01f (ตาราง 3 ตัว: service_role = select อย่างเดียว · anon/authenticated ไม่มีสิทธิ์)', v_int = 0, 'bad=' || v_int);
  select count(*) into v_int from pg_tables where schemaname = 'analytics' and tablename like 'rb\_showcase\_%' and rowsecurity;
  select count(*) into v_int2 from pg_policies where schemaname = 'analytics' and tablename like 'rb\_showcase\_%';
  perform pg_temp.chk('T01g (RLS เปิดทั้ง 3 ตาราง · ไม่มี policy)', v_int = 3 and v_int2 = 0, 'rls=' || v_int || ' policies=' || v_int2);
  select count(*) into v_int from pg_proc p
   where p.pronamespace = 'analytics'::regnamespace and p.proname in ('rb_showcase_public', 'rb_showcase_admin', 'rb_showcase_save')
     and p.prosecdef = (p.proname = 'rb_showcase_public');
  select count(*) into v_int2 from pg_proc p
   where p.pronamespace = 'analytics'::regnamespace and p.proname like 'rb\_showcase\_%' and coalesce(p.proconfig::text, '') not like '%search_path%';
  perform pg_temp.chk('T01h (public = INVOKER · admin/save = DEFINER · ทุกตัว pin search_path)', v_int = 0 and v_int2 = 0, 'wrong_secdef=' || v_int || ' no_search_path=' || v_int2);

  -- --------------------------------------------------------------------
  -- T02 — N2: seed = ค่าที่ล็อก (เทียบกับค่าที่พิมพ์ซ้ำในไฟล์นี้ ไม่ใช่ลอกจาก migration)
  -- --------------------------------------------------------------------
  select a.after into v_j from analytics.rb_showcase_audit a where a.shop_id = v_shop and a.action = 'seed' order by a.id limit 1;
  if v_j is null then
    perform pg_temp.skip('T02a (N2: audit seed ตรงค่าที่ล็อก)', 'ไม่มีแถว audit seed ของร้านนี้');
  else
    perform pg_temp.chk('T02a (N2: ค่าใน audit seed = 8 แบบ · 790/890 · ไซซ์ · lead 21 · เปิดทุกแบบ · default solitaire · sort · ชื่อ — ไม่เปลี่ยนแม้เจ้าของแก้ภายหลัง)', v_j = v_expected, left(v_j::text, 300));
  end if;
  if v_edited then
    perform pg_temp.skip('T02b (N2: ค่าสดตรงค่าที่ล็อก)', 'เจ้าของเคยบันทึกแล้ว — ค่าสดไม่ใช่ seed อีกต่อไป (ใช้ T02a)');
  else
    select jsonb_object_agg(d.design_key, jsonb_build_object('name', d.name, 'short_name', d.short_name, 'price_thb', pg_temp.price_of(d.design_key),
             'size_min', d.size_min, 'size_max', d.size_max, 'lead_days', d.lead_days, 'is_enabled', d.is_enabled, 'is_default', d.is_default, 'sort', d.sort))
      into v_j2 from analytics.rb_showcase_design d where d.shop_id = v_shop;
    perform pg_temp.chk('T02b (N2: ค่าสดของทั้ง 8 แบบ = ค่าที่ล็อก)', v_j2 = v_expected, left(coalesce(v_j2::text, 'null'), 300));
    select count(*) filter (where n = 1), count(*) into v_int, v_int2
      from (select pg_temp.n_price(d.design_key) as n from analytics.rb_showcase_design d where d.shop_id = v_shop) z;
    perform pg_temp.chk('T02c (seed: ราคา 1 แถวต่อแบบ · audit 1 แถว (seed) · default 1 แถว)',
      v_int = 8 and v_int2 = 8 and pg_temp.n_audit() = 1 and (select count(*) from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default) = 1,
      'price_once=' || v_int || '/' || v_int2 || ' audit=' || pg_temp.n_audit());
  end if;

  -- --------------------------------------------------------------------
  -- T03 — ฝั่งลูกค้า: allowlist · ไม่ส่งแบบที่ปิด · ราคาเท่าที่ DB · ตามลำดับ sort (ยังไม่เปลี่ยนอะไร)
  -- --------------------------------------------------------------------
  v_cat := analytics.rb_showcase_public(v_shop);
  perform pg_temp.chk('T03a (key ระดับบนของ payload ลูกค้า = allowlist เป๊ะ)', pg_temp.keys(v_cat) = 'as_of,config_version,default_key,designs', pg_temp.keys(v_cat));
  select string_agg(distinct pg_temp.keys(e), ' | ') into v_s from jsonb_array_elements(v_cat -> 'designs') e;
  perform pg_temp.chk('T03b (key ของแต่ละแบบ = allowlist เป๊ะ — ไม่มี sort/is_enabled/is_default/updated_by/ประวัติราคา)', v_s = 'key,lead_days,name,price_thb,short_name,size_max,size_min', v_s);
  select count(*) into v_int from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_enabled;
  perform pg_temp.chk('T03c (จำนวนแบบใน catalog = จำนวนแบบที่เปิด)', jsonb_array_length(v_cat -> 'designs') = v_int, jsonb_array_length(v_cat -> 'designs') || ' vs ' || v_int);
  select string_agg(d.design_key, ',' order by d.sort, d.design_key) into v_s from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_enabled;
  perform pg_temp.chk('T03d (เรียงตาม sort แล้ว key)', pg_temp.cat_keys(v_cat) = v_s, pg_temp.cat_keys(v_cat) || ' vs ' || v_s);
  select count(*) into v_int from analytics.rb_showcase_design d
   where d.shop_id = v_shop and d.is_enabled and pg_temp.cat_price(v_cat, d.design_key) is distinct from pg_temp.price_of(d.design_key);
  perform pg_temp.chk('T03e (ราคาของทุกแบบใน catalog = ราคาล่าสุดใน DB)', v_int = 0, 'mismatch=' || v_int);
  perform pg_temp.chk('T03f (default_key = แบบ default ใน DB)', (v_cat ->> 'default_key') = (select d.design_key from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default),
    coalesce(v_cat ->> 'default_key', 'null'));
  perform pg_temp.chk('T03g (config_version = id audit ล่าสุด)', (v_cat ->> 'config_version')::bigint = pg_temp.ver(), coalesce(v_cat ->> 'config_version', 'null') || ' vs ' || pg_temp.ver());
  select count(*) into v_int from unnest(array['"is_enabled"', '"is_default"', '"sort"', '"updated_by"', '"created_by"', '"price_history"', '"effective_from"', '"audit"', '"actor"', '"before"', '"after"']) k where position(k in v_cat::text) > 0;
  perform pg_temp.chk('T03h (payload ลูกค้าไม่มีคำของฝั่งหลังบ้านเลย)', v_int = 0, 'found=' || v_int);
  select min(p.effective_from) into v_eff from analytics.rb_showcase_price p where p.shop_id = v_shop;
  v_cat2 := analytics.rb_showcase_public(v_shop, v_eff - interval '1 second');
  perform pg_temp.chk('T03i (ก่อนมีราคาแรก = ไม่มีแบบใดเลย (ไม่เดาราคา) · default_key null)', jsonb_array_length(v_cat2 -> 'designs') = 0 and v_cat2 -> 'default_key' = 'null'::jsonb, left(v_cat2::text, 200));
  v_cat2 := analytics.rb_showcase_public(gen_random_uuid());
  perform pg_temp.chk('T03j (ร้านที่ไม่มีข้อมูล = designs ว่าง ไม่ error)', jsonb_array_length(v_cat2 -> 'designs') = 0 and v_cat2 -> 'default_key' = 'null'::jsonb, left(v_cat2::text, 200));
  perform pg_temp.chk('T03k (p_shop_id null → 22023:invalid)', pg_temp.t_try('select analytics.rb_showcase_public(null::uuid)') = '22023:invalid', pg_temp.t_try('select analytics.rb_showcase_public(null::uuid)'));

  -- --------------------------------------------------------------------
  -- T04 — เคสห้ามผ่านของ rb_showcase_save (ทุกข้อต้อง "ตก" และไม่เขียนอะไรเลย)
  -- --------------------------------------------------------------------
  v_md0 := pg_temp.md_design('{}'); v_md1 := pg_temp.md_price('{}'); v_int4 := pg_temp.n_audit(); v_ver0 := pg_temp.ver();
  v_base := pg_temp.base_items();
  v_key := 'trinity';

  v_fails := pg_temp.try_field(v_key, 'price_thb', array['0', '-1', '"NaN"', '"890"', '890.5', '1000000000', '99', '100001', 'null', 'true', '[890]', '{"a":1}', '"Infinity"', '1e400', '"1e3"', '-0.0', '100.5'], '22023:price_invalid');
  perform pg_temp.chk('T04a (H1: ราคา 0/ติดลบ/สตริง NaN/สตริง "890"/ทศนิยม/1e9/นอกช่วง/null/bool/array/object/1e400 → price_invalid ทุกค่า)', v_fails = '', v_fails);
  v_s := pg_temp.sv_try(pg_temp.drop_field(v_base, v_key, 'price_thb'));
  v_s2 := pg_temp.sv_try(pg_temp.mut(v_base, v_key, 'bogus_field', '1'));
  v_s3 := pg_temp.sv_try(pg_temp.drop_field(v_base, v_key, 'name'));
  perform pg_temp.chk('T04b (H1: ขาด key ราคา/ขาดฟิลด์อื่น/มีฟิลด์เกิน → item_invalid — ด่านขาด key แยกจากด่าน null)', v_s = '22023:item_invalid' and v_s2 = '22023:item_invalid' and v_s3 = '22023:item_invalid', v_s || ' ' || v_s2 || ' ' || v_s3);

  v_fails := pg_temp.try_field(v_key, 'size_min', array['44', '69', '45.5', '"50"', 'null', '"NaN"', '0', '-1', 'true'], '22023:size_invalid')
          || pg_temp.try_field(v_key, 'size_max', array['44', '69', '45.5', '"60"', 'null', '"NaN"', '0', '-1', 'true'], '22023:size_invalid');
  perform pg_temp.chk('T04c (H2: ไซซ์นอก 45–68 / ทศนิยม / สตริง / null / bool → size_invalid ทั้ง min และ max)', v_fails = '', v_fails);
  v_s := pg_temp.sv_try(pg_temp.mut(v_base, v_key, 'size_min', '61'));
  v_s2 := pg_temp.sv_try(pg_temp.mut(pg_temp.mut(v_base, v_key, 'size_min', '58'), v_key, 'size_max', '50'));
  v_s3 := pg_temp.sv_try(pg_temp.mut(pg_temp.mut(v_base, v_key, 'size_min', '68'), v_key, 'size_max', '45'));
  perform pg_temp.chk('T04d (H2: min > max → size_order_invalid)', v_s = '22023:size_order_invalid' and v_s2 = '22023:size_order_invalid' and v_s3 = '22023:size_order_invalid', v_s || ' ' || v_s2 || ' ' || v_s3);

  v_fails := pg_temp.try_field(v_key, 'lead_days', array['0', '121', '21.5', '"21"', 'null', '-1', 'true'], '22023:lead_invalid')
          || pg_temp.try_field(v_key, 'sort', array['-1', '10001', '1.5', '"10"', 'null', 'true'], '22023:sort_invalid')
          || pg_temp.try_field(v_key, 'is_enabled', array['"true"', 'null', '1', '0', '"false"'], '22023:flag_invalid')
          || pg_temp.try_field(v_key, 'is_default', array['"true"', 'null', '1', '0', '"false"'], '22023:flag_invalid');
  perform pg_temp.chk('T04d2 (lead นอก 1–120/ทศนิยม/สตริง · sort นอก 0–10000 · flag ที่ไม่ใช่ bool จริง → hint ตรงช่อง)', v_fails = '', v_fails);


  -- T04e — H11: key ไม่รู้จัก/ขาด/ซ้ำ/ไม่ใช่ array/ไม่ใช่ object
  v_s := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'key', '"bogus"'));
  v_s2 := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'key', '"bypass2"'));
  v_s3 := pg_temp.sv_try(pg_temp.drop_key(v_base, 'trinity'));
  v_s4 := pg_temp.sv_try(v_base || jsonb_build_array(jsonb_set(v_base -> 0, '{key}', '"bogus"')));
  perform pg_temp.chk('T04e1 (H11: key ที่ไม่รู้จัก → unknown_key · key ซ้ำ → duplicate_key · ขาดแบบ → missing_key · เกินแบบ (key แปลก) → unknown_key)',
    v_s = '22023:unknown_key' and v_s2 = '22023:duplicate_key' and v_s3 = '22023:missing_key' and v_s4 = '22023:unknown_key', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);
  v_s := pg_temp.sv_try(v_base || jsonb_build_array(v_base -> 0));
  v_s2 := pg_temp.sv_try('[]'::jsonb);
  v_s3 := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'key', '"Bad-Key"'));
  v_s4 := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'key', '5'));
  perform pg_temp.chk('T04e2 (H11: เกินแบบ (key ซ้ำ) → duplicate_key · array ว่าง → missing_key · key รูปแบบผิด/ไม่ใช่สตริง → item_invalid)',
    v_s = '22023:duplicate_key' and v_s2 = '22023:missing_key' and v_s3 = '22023:item_invalid' and v_s4 = '22023:item_invalid', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);
  v_s := pg_temp.sv_try('{}'::jsonb);
  v_s2 := pg_temp.sv_try('"x"'::jsonb);
  v_s3 := pg_temp.sv_try('null'::jsonb);
  v_s4 := pg_temp.sv_try(null::jsonb);
  perform pg_temp.chk('T04e3 (H11: p_items เป็น object/สตริง/JSON null/SQL null → items_invalid)',
    v_s = '22023:items_invalid' and v_s2 = '22023:items_invalid' and v_s3 = '22023:items_invalid' and v_s4 = '22023:items_invalid', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);
  v_s := pg_temp.sv_try('[1,2,3]'::jsonb);
  v_s2 := pg_temp.sv_try((select jsonb_agg(v_base -> 0) from generate_series(1, 65)));
  perform pg_temp.chk('T04e4 (H11: element ไม่ใช่ object → item_invalid · เกิน 64 รายการ → items_invalid)', v_s = '22023:item_invalid' and v_s2 = '22023:items_invalid', v_s || ' ' || v_s2);

  -- T04f — H12: เวอร์ชัน (ด่านนี้มาก่อนตรวจค่า)
  v_s := pg_temp.sv_try(v_base, false, v_ver0 - 1);
  v_s2 := pg_temp.sv_try(v_base, false, v_ver0 + 1);
  v_s3 := case when v_ver0 > 0 then pg_temp.sv_try(v_base, false, 0) else '22023:stale_version' end;
  v_s4 := pg_temp.t_try(format('select analytics.rb_showcase_save(%L, %L, null, %L::jsonb, false)', v_shop, v_actor, v_base));
  perform pg_temp.chk('T04f1 (H12: เวอร์ชันน้อยกว่า/มากกว่า/0 → stale_version · null → version_required)',
    v_s = '22023:stale_version' and v_s2 = '22023:stale_version' and v_s3 = '22023:stale_version' and v_s4 = '22023:version_required', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);
  v_s := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'price_thb', '0'), false, v_ver0 - 1);
  perform pg_temp.chk('T04f2 (H12: เวอร์ชันเก่า + ค่าผิดพร้อมกัน = stale_version มาก่อน (ลำดับด่านตาม design §3.3))', v_s = '22023:stale_version', v_s);

  -- T04g — H3 H4: ระดับชุด
  select d.design_key into v_defkey from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default;
  select d.design_key into v_key2 from analytics.rb_showcase_design d where d.shop_id = v_shop and not d.is_default and d.is_enabled order by d.sort limit 1;
  v_s := pg_temp.sv_try(pg_temp.all_set(v_base, 'is_enabled', 'false'));
  v_s2 := pg_temp.sv_try(pg_temp.all_set(v_base, 'is_default', 'false'));
  v_s3 := pg_temp.sv_try(pg_temp.mut(v_base, v_key2, 'is_default', 'true'));
  v_s4 := pg_temp.sv_try(pg_temp.mut(v_base, v_defkey, 'is_enabled', 'false'));
  perform pg_temp.chk('T04g (H3/H4: ปิดทุกแบบ → none_enabled · ไม่มี default → default_invalid · default 2 แบบ → default_invalid · default เป็นแบบที่ปิด → default_disabled)',
    v_s = '22023:none_enabled' and v_s2 = '22023:default_invalid' and v_s3 = '22023:default_invalid' and v_s4 = '22023:default_disabled', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);

  -- T04h — H13: เปลี่ยนราคาแรง (ขอบ 2 เท่า/ครึ่งพอดีต้องผ่านที่ T06e)
  v_int := pg_temp.price_of('trinity');
  v_int2 := pg_temp.price_of('solitaire');
  v_s := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'price_thb', to_jsonb(v_int * 2 + 1)));
  v_s2 := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'price_thb', to_jsonb((v_int - 1) / 2)));
  v_s3 := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'price_thb', to_jsonb(v_int * 2 + 1)), false);
  v_s4 := pg_temp.sv_try(pg_temp.mut(v_base, 'solitaire', 'price_thb', to_jsonb(v_int2 * 2 + 1)), null);
  perform pg_temp.chk('T04h1 (H13: ใหม่ > 2 เท่า · ใหม่ < ครึ่ง · ติ๊กยืนยัน = false · ยืนยัน = null → big_change_unconfirmed)',
    v_s = '22023:big_change_unconfirmed' and v_s2 = '22023:big_change_unconfirmed' and v_s3 = '22023:big_change_unconfirmed' and v_s4 = '22023:big_change_unconfirmed', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);
  v_s := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'price_thb', '100001'), true);
  v_s2 := pg_temp.sv_try(pg_temp.mut(v_base, 'trinity', 'price_thb', '99'), true);
  perform pg_temp.chk('T04h2 (H13: ติ๊กยืนยันไม่ผ่อนช่วงราคา — 100001 / 99 ยัง price_invalid)', v_s = '22023:price_invalid' and v_s2 = '22023:price_invalid', v_s || ' ' || v_s2);

  -- T04i/j — H14: ชื่อ
  v_fails := pg_temp.try_field('trinity', 'name', array['""', '"   "', '"a\u0007b"', '"a​b"', '"a‮b"', '"⠀"', '"a b"', '"\t"', '"a؜b"', '"a﻿b"', '"a️b"', '"a­b"',
                                                      '"..."', '"()"', '123', 'null', 'true', '["x"]', to_jsonb(repeat('ก', 41))::text], '22023:name_invalid');
  perform pg_temp.chk('T04i (H14: ชื่อว่าง/ช่องว่างล้วน/control/zero-width/bidi/braille blank/NBSP/tab/ALM/BOM/VS16/soft hyphen/ไม่มีตัวอักษร/ไม่ใช่สตริง/41 ตัว → name_invalid)', v_fails = '', v_fails);
  v_fails := pg_temp.try_field('trinity', 'short_name', array['""', '"   "', '"a​b"', '"a‮b"', '"⠀"', '123', 'null', 'true', to_jsonb(repeat('ก', 21))::text], '22023:short_name_invalid');
  perform pg_temp.chk('T04j (H14: ชื่อสั้น ว่าง/ล่องหน/bidi/ไม่ใช่สตริง/21 ตัว → short_name_invalid)', v_fails = '', v_fails);

  -- T04k — เคสห้ามผ่านทั้งหมดข้างบน "ไม่เขียนอะไรเลย"
  perform pg_temp.chk('T04k (ทุกเคสห้ามผ่านไม่เขียนแถวใด: แถวแบบ/ราคา/audit/เวอร์ชัน เท่าเดิมเป๊ะ)',
    pg_temp.md_design('{}') = v_md0 and pg_temp.md_price('{}') = v_md1 and pg_temp.n_audit() = v_int4 and pg_temp.ver() = v_ver0,
    'audit ' || v_int4 || '->' || pg_temp.n_audit() || ' ver ' || v_ver0 || '->' || pg_temp.ver());

  -- --------------------------------------------------------------------
  -- T05 — H5(ระดับ DB)/H6: actor/ร้าน/สิทธิ์ (ด่านสิทธิ์มาก่อนตรวจ input — คนนอกไม่ได้ข้อความตรวจ)
  -- --------------------------------------------------------------------
  v_s := pg_temp.t_try(format('select analytics.rb_showcase_save(%L, %L, %s, %L::jsonb, false)', v_shop, gen_random_uuid(), pg_temp.ver(), v_base));
  v_s2 := pg_temp.t_try(format('select analytics.rb_showcase_admin(%L, %L)', v_shop, gen_random_uuid()));
  v_s3 := pg_temp.t_try(format('select analytics.rb_showcase_save(%L, %L, %s, %L::jsonb, false)', v_shop, gen_random_uuid(), pg_temp.ver(), pg_temp.mut(v_base, 'trinity', 'price_thb', '0')));
  perform pg_temp.chk('T05a (H6: actor ปลอม (uuid สุ่ม) ทั้ง save และ admin → 42501 rb_actor_forbidden · ค่าผิดพร้อมกันก็ได้ 42501 ไม่ใช่ price_invalid)',
    v_s = '42501:rb_actor_forbidden' and v_s2 = '42501:rb_actor_forbidden' and v_s3 = '42501:rb_actor_forbidden', v_s || ' ' || v_s2 || ' ' || v_s3);
  v_s := pg_temp.t_try(format('select analytics.rb_showcase_save(%L, null, %s, %L::jsonb, false)', v_shop, pg_temp.ver(), v_base));
  v_s2 := pg_temp.t_try(format('select analytics.rb_showcase_admin(%L, null)', v_shop));
  perform pg_temp.chk('T05b (H6: actor null → 22023 actor_required)', v_s = '22023:actor_required' and v_s2 = '22023:actor_required', v_s || ' ' || v_s2);
  if v_staff is null then
    perform pg_temp.skip('T05c (H5/H6: สมาชิกที่ไม่ใช่ owner/admin เขียน/อ่านไม่ได้)', 'ร้านนี้ไม่มีสมาชิกระดับอื่น (staff) ให้ทดสอบ');
  else
    v_s := pg_temp.t_try(format('select analytics.rb_showcase_save(%L, %L, %s, %L::jsonb, false)', v_shop, v_staff, pg_temp.ver(), v_base));
    v_s2 := pg_temp.t_try(format('select analytics.rb_showcase_admin(%L, %L)', v_shop, v_staff));
    perform pg_temp.chk('T05c (H5/H6: สมาชิกที่ไม่ใช่ owner/admin → 42501 ทั้ง save และ admin)', v_s = '42501:rb_actor_forbidden' and v_s2 = '42501:rb_actor_forbidden', v_s || ' ' || v_s2);
  end if;
  v_s := pg_temp.t_try(format('select analytics.rb_showcase_save(%L, %L, 0, %L::jsonb, false)', gen_random_uuid(), v_actor, v_base));
  v_s2 := pg_temp.t_try(format('select analytics.rb_showcase_admin(%L, %L)', gen_random_uuid(), v_actor));
  v_s3 := pg_temp.t_try(format('select analytics.rb_showcase_save(null, %L, 0, %L::jsonb, false)', v_actor, v_base));
  v_s4 := pg_temp.t_try(format('select analytics.rb_showcase_admin(null, %L)', v_actor));
  perform pg_temp.chk('T05d (H6: actor จริงแต่ร้านอื่น → 42501 · ร้าน null → ตก (ไม่ใช่ OK))',
    v_s = '42501:rb_actor_forbidden' and v_s2 = '42501:rb_actor_forbidden' and v_s3 <> 'OK' and v_s4 <> 'OK', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);
  perform pg_temp.chk('T05e (ด่านสิทธิ์ทั้งหมดไม่เขียนอะไร)', pg_temp.md_design('{}') = v_md0 and pg_temp.md_price('{}') = v_md1 and pg_temp.n_audit() = v_int4, 'audit=' || pg_temp.n_audit());

  -- --------------------------------------------------------------------
  -- T06 — เคส "ต้องไม่พัง": ยิง RPC ใหม่ใส่ข้อมูลจริงทุกแบบ (ข้อ 17) · เริ่มเปลี่ยนค่า (ทั้งก้อน rollback ท้ายไฟล์)
  -- --------------------------------------------------------------------
  -- T06a — N8/H20: ส่งชุดเดิมกลับ = ไม่เขียนอะไร
  v_md0 := pg_temp.md_design('{}'); v_md1 := pg_temp.md_price('{}'); v_int := pg_temp.n_audit(); v_ver0 := pg_temp.ver();
  v_j := pg_temp.sv(pg_temp.base_items());
  perform pg_temp.chk('T06a (N8/H20: ไม่เปลี่ยนอะไร → changed=false · ไม่เขียนแถวแบบ/ราคา/audit · updated_at ไม่ขยับ · เวอร์ชันเท่าเดิม)',
    (v_j ->> 'ok') = 'true' and (v_j ->> 'changed') = 'false' and pg_temp.md_design('{}') = v_md0 and pg_temp.md_price('{}') = v_md1
    and pg_temp.n_audit() = v_int and pg_temp.ver() = v_ver0 and (v_j ->> 'config_version')::bigint = v_ver0,
    coalesce(v_j ->> 'changed', 'null'));

  -- T06b — N8/H20: เปลี่ยนราคาแบบเดียว = ราคาใหม่ 1 แถว + audit 1 แถว · แถวอื่น/แถวแบบไม่ขยับ · เห็นราคาใหม่ทันที (ไม่รอ 1 วินาที)
  v_key := 'trinity';
  v_int := pg_temp.price_of(v_key); v_int2 := pg_temp.n_price(v_key); v_int3 := pg_temp.n_audit(); v_ver0 := pg_temp.ver();
  v_md0 := pg_temp.md_design('{}'); v_md1 := pg_temp.md_price(array[v_key]);
  v_j := pg_temp.sv(pg_temp.mut(pg_temp.base_items(), v_key, 'price_thb', to_jsonb(v_int + 60)));
  select a.id, a.action, a.actor, a.before, a.after into r from analytics.rb_showcase_audit a where a.shop_id = v_shop order by a.id desc limit 1;
  perform pg_temp.chk('T06b1 (N8: เปลี่ยนราคา trinity → changed · ราคาใหม่ · ราคา +1 แถว · audit +1 แถว action=save actor=ผู้ทำ · before/after มีแค่ price_thb ของแบบนั้น · version = id audit ใหม่)',
    (v_j ->> 'changed') = 'true' and pg_temp.price_of(v_key) = v_int + 60 and pg_temp.n_price(v_key) = v_int2 + 1 and pg_temp.n_audit() = v_int3 + 1
    and r.action = 'save' and r.actor = v_actor
    and r.before = jsonb_build_object(v_key, jsonb_build_object('price_thb', v_int)) and r.after = jsonb_build_object(v_key, jsonb_build_object('price_thb', v_int + 60))
    and (v_j ->> 'config_version')::bigint = r.id and r.id > v_ver0,
    coalesce(left(r.after::text, 120), 'null'));
  perform pg_temp.chk('T06b2 (H20: เปลี่ยนแค่ราคา → แถวแบบทุกแถวไม่ขยับ (รวม updated_at) · ราคาของแบบอื่นไม่ขยับ)',
    pg_temp.md_design('{}') = v_md0 and pg_temp.md_price(array[v_key]) = v_md1, 'design_md_same=' || (pg_temp.md_design('{}') = v_md0));
  perform pg_temp.chk('T06b3 (แถวราคาใหม่ created_by = ผู้ทำ)',
    (select p.created_by from analytics.rb_showcase_price p where p.shop_id = v_shop and p.design_key = v_key order by p.effective_from desc limit 1) = v_actor);
  select p.effective_from into v_eff from analytics.rb_showcase_price p where p.shop_id = v_shop and p.design_key = v_key order by p.effective_from desc limit 1;
  v_cat := analytics.rb_showcase_public(v_shop);
  if pg_temp.cat_price(v_cat, v_key) is null then
    perform pg_temp.skip('T06b4 (ราคาใหม่มีผลทันทีที่ฝั่งลูกค้า · ตรวจย้อนตามเวลาได้)', v_key || ' ไม่ได้เปิดอยู่');
  else
    perform pg_temp.chk('T06b4 (ราคาใหม่มีผลทันที (ไม่บวกเวลา) · p_at ก่อนเสี้ยววินาทีนั้น = ราคาเก่า · p_at = เวลานั้นพอดี = ราคาใหม่)',
      pg_temp.cat_price(v_cat, v_key) = v_int + 60
      and pg_temp.cat_price(analytics.rb_showcase_public(v_shop, v_eff - interval '1 microsecond'), v_key) = v_int
      and pg_temp.cat_price(analytics.rb_showcase_public(v_shop, v_eff), v_key) = v_int + 60,
      coalesce(pg_temp.cat_price(v_cat, v_key)::text, 'null'));
  end if;

  -- T06c — ข้อ 17: ยิงใส่ "ทุกแบบที่มีจริง" ทีละแบบ (เปลี่ยน lead + ไซซ์ต่ำสุด) · audit มีแค่แบบนั้น · แถว/ราคาของแบบอื่นไม่ขยับ
  v_fails := '';
  for r in select d.design_key as k, d.lead_days as ld, d.size_min as sm from analytics.rb_showcase_design d where d.shop_id = v_shop order by d.sort, d.design_key loop
    v_md0 := pg_temp.md_design(array[r.k]); v_md1 := pg_temp.md_price('{}'); v_int := pg_temp.n_audit();
    v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.mut(pg_temp.base_items(), r.k, 'lead_days', to_jsonb(r.ld + 1)), r.k, 'size_min', to_jsonb(r.sm - 1)));
    select a.before, a.after into v_j, v_j2 from analytics.rb_showcase_audit a where a.shop_id = v_shop order by a.id desc limit 1;
    if v_s <> 'OK'
       or v_j2 is distinct from jsonb_build_object(r.k, jsonb_build_object('lead_days', r.ld + 1, 'size_min', r.sm - 1))
       or v_j is distinct from jsonb_build_object(r.k, jsonb_build_object('lead_days', r.ld, 'size_min', r.sm))
       or pg_temp.md_design(array[r.k]) <> v_md0 or pg_temp.md_price('{}') <> v_md1 or pg_temp.n_audit() <> v_int + 1 then
      v_fails := v_fails || format('[%s: %s] ', r.k, v_s);
    end if;
  end loop;
  select count(*) into v_int from analytics.rb_showcase_design d where d.shop_id = v_shop;
  perform pg_temp.chk('T06c (ข้อ 17/H20: ทุกแบบที่มีจริง (' || v_int || ' แบบ) บันทึกผ่านทีละแบบ · audit เฉพาะแบบนั้น · แถวอื่นไม่ขยับ · ไม่แตะราคา)', v_fails = '' and v_int >= 8, v_fails);

  -- T06d — ขอบค่าที่ต้องผ่าน (ต้องไม่พังที่ขอบ)
  v_int := pg_temp.price_of('channel6');
  v_fails := pg_temp.try_ok_field('channel6', 'price_thb', array['100', '100000', v_int::text], true)
          || pg_temp.try_ok_field('channel4', 'size_min', array['45'], false)
          || pg_temp.try_ok_field('channel4', 'size_max', array['45', '68'], false)
          || pg_temp.try_ok_field('channel4', 'size_min', array['68', '45', '50'], false)
          || pg_temp.try_ok_field('channel4', 'size_max', array['60'], false)
          || pg_temp.try_ok_field('scroll6', 'lead_days', array['1', '120', '21'], false)
          || pg_temp.try_ok_field('small7', 'sort', array['0', '10000', '80'], false);
  select d.name, d.short_name into v_name, v_short from analytics.rb_showcase_design d where d.shop_id = v_shop and d.design_key = 'bar7';
  v_fails := v_fails
          || pg_temp.try_ok_field('bar7', 'name', array[to_jsonb(repeat('ก', 40))::text, to_jsonb(v_name)::text], false)
          || pg_temp.try_ok_field('bar7', 'short_name', array[to_jsonb(repeat('ก', 20))::text, to_jsonb(v_short)::text], false);
  perform pg_temp.chk('T06d (ขอบค่า: ราคา 100/100000 · ไซซ์ 45..45/68..68/45..68 · lead 1/120 · sort 0/10000 · ชื่อ 40 ตัว/ชื่อสั้น 20 ตัว ผ่านและอ่านกลับตรง)', v_fails = '', v_fails);

  -- T06e — H13: ขอบ 2 เท่า/ครึ่งพอดีต้องผ่านโดยไม่ยืนยัน · เกินขอบต้องยืนยัน
  v_key := 'trinity';
  v_int := pg_temp.price_of(v_key);
  v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), v_key, 'price_thb', to_jsonb(v_int * 2)));
  v_int2 := pg_temp.price_of(v_key);
  v_s2 := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), v_key, 'price_thb', to_jsonb(v_int)));
  v_int3 := pg_temp.price_of(v_key);
  v_s3 := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), v_key, 'price_thb', to_jsonb(v_int * 2 + 1)));
  v_s4 := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), v_key, 'price_thb', to_jsonb(v_int * 2 + 1)), true);
  v_int4 := pg_temp.price_of(v_key);
  v_s5 := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), v_key, 'price_thb', to_jsonb(v_int)), true);
  perform pg_temp.chk('T06e (H13: พอดี 2 เท่าผ่าน · พอดีครึ่งผ่าน · 2 เท่า+1 ไม่ยืนยันตก · ยืนยันผ่าน · ลดกลับแรงๆ ต้องยืนยันก็ผ่าน)',
    v_s = 'OK' and v_int2 = v_int * 2 and v_s2 = 'OK' and v_int3 = v_int and v_s3 = '22023:big_change_unconfirmed' and v_s4 = 'OK' and v_int4 = v_int * 2 + 1
    and v_s5 = 'OK' and pg_temp.price_of(v_key) = v_int,
    v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4 || ' ' || v_s5);

  -- T06f — สลับ default · ปิดแบบ → ลูกค้าไม่เห็นเลย (ชื่อ/ราคา/key) · เปิดกลับ · เหลือเปิดแบบเดียว
  select d.design_key into v_defkey from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default;
  v_key2 := case when v_defkey = 'trinity' then 'channel4' else 'trinity' end;
  v_key3 := case when v_key2 = 'channel4' then 'bar7' else 'channel4' end;
  v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.mut(pg_temp.base_items(), v_key2, 'is_default', 'true'), v_defkey, 'is_default', 'false'));
  perform pg_temp.chk('T06f1 (สลับแบบเริ่มต้นในการบันทึกครั้งเดียว: OK · default ใหม่ = ' || v_key2 || ' · มี default 1 แบบพอดี — เขียนแถวที่เสียสถานะก่อน ไม่ชน unique)',
    v_s = 'OK' and (select d.design_key from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default) = v_key2
    and (select count(*) from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default) = 1, v_s);
  select d.name, d.short_name into v_name, v_short from analytics.rb_showcase_design d where d.shop_id = v_shop and d.design_key = v_key2;
  v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.mut(pg_temp.mut(pg_temp.base_items(), v_key2, 'is_enabled', 'false'), v_key2, 'is_default', 'false'), v_key3, 'is_default', 'true'));
  v_cat := analytics.rb_showcase_public(v_shop);
  v_adm := analytics.rb_showcase_admin(v_shop, v_actor);
  select e into v_j from jsonb_array_elements(v_adm -> 'designs') e where e ->> 'key' = v_key2;
  perform pg_temp.chk('T06f2 (H10/ต้องไม่พัง: ปิดแบบ + ย้าย default พร้อมกัน → ลูกค้าไม่เห็น key/ชื่อ/ชื่อสั้นของแบบที่ปิดเลย · default_key = ' || v_key3 || ' · หลังบ้านยังเห็นแบบที่ปิด + ราคาไม่หาย)',
    v_s = 'OK' and position('"' || v_key2 || '"' in v_cat::text) = 0 and position(v_name in v_cat::text) = 0 and position(v_short in v_cat::text) = 0
    and (v_cat ->> 'default_key') = v_key3 and (v_j ->> 'is_enabled') = 'false' and (v_j ->> 'price_thb') is not null,
    v_s || ' ' || coalesce(v_cat ->> 'default_key', 'null'));
  v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), v_key2, 'is_enabled', 'true'));
  perform pg_temp.chk('T06f3 (เปิดแบบกลับ → โผล่ในฝั่งลูกค้าพร้อมราคา)', v_s = 'OK' and pg_temp.cat_price(analytics.rb_showcase_public(v_shop), v_key2) = pg_temp.price_of(v_key2),
    v_s || ' ' || coalesce(pg_temp.cat_price(analytics.rb_showcase_public(v_shop), v_key2)::text, 'null'));
  v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.all_set(pg_temp.base_items(), 'is_enabled', 'false'), v_key3, 'is_enabled', 'true'));
  v_cat := analytics.rb_showcase_public(v_shop);
  v_s2 := pg_temp.sv_try(pg_temp.all_set(pg_temp.base_items(), 'is_enabled', 'false'));
  v_s3 := pg_temp.sv_try(pg_temp.all_set(pg_temp.base_items(), 'is_enabled', 'true'));
  perform pg_temp.chk('T06f4 (เปิดแบบเดียวได้ · catalog มี 1 แบบ = default · ปิดแบบสุดท้ายไม่ได้ (none_enabled) · เปิดทั้งหมดกลับได้)',
    v_s = 'OK' and jsonb_array_length(v_cat -> 'designs') = 1 and pg_temp.cat_keys(v_cat) = v_key3 and (v_cat ->> 'default_key') = v_key3
    and v_s2 = '22023:none_enabled' and v_s3 = 'OK', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || pg_temp.cat_keys(v_cat));

  -- T06g — ลำดับ: sort เปลี่ยน → catalog + หลังบ้านเรียงใหม่
  v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), 'small7', 'sort', '5'));
  v_cat := analytics.rb_showcase_public(v_shop);
  v_adm := analytics.rb_showcase_admin(v_shop, v_actor);
  perform pg_temp.chk('T06g (ลำดับ: sort ของ small7 = 5 → เป็นแบบแรกทั้งฝั่งลูกค้าและหลังบ้าน)',
    v_s = 'OK' and (v_cat -> 'designs' -> 0 ->> 'key') = 'small7' and (v_adm -> 'designs' -> 0 ->> 'key') = 'small7', v_s || ' ' || coalesce(v_cat -> 'designs' -> 0 ->> 'key', 'null'));
  v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), 'small7', 'sort', '80'));

  -- T06i — ประวัติราคา ≤ 10 รายการ/แบบ · audit ≤ 30 รายการ · เรียงใหม่สุดก่อน
  v_fails := '';
  for v_i in 1..12 loop
    v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), 'solitaire', 'price_thb', to_jsonb(800 + (v_i % 2))));
    if v_s <> 'OK' then v_fails := v_fails || format('[price %s: %s] ', v_i, v_s); end if;
  end loop;
  for v_i in 1..32 loop
    v_s := pg_temp.sv_try(pg_temp.mut(pg_temp.base_items(), 'bypass2', 'sort', to_jsonb(20 + (v_i % 2))));
    if v_s <> 'OK' then v_fails := v_fails || format('[sort %s: %s] ', v_i, v_s); end if;
  end loop;
  v_adm := analytics.rb_showcase_admin(v_shop, v_actor);
  select e into v_j from jsonb_array_elements(v_adm -> 'designs') e where e ->> 'key' = 'solitaire';
  perform pg_temp.chk('T06i1 (ประวัติราคาใน payload หลังบ้าน = 10 รายการล่าสุด/แบบ · ใหม่สุดก่อน · ราคาปัจจุบัน = รายการแรก)',
    v_fails = '' and jsonb_array_length(v_j -> 'price_history') = 10 and (v_j -> 'price_history' -> 0 ->> 'effective_from') > (v_j -> 'price_history' -> 9 ->> 'effective_from')
    and (v_j ->> 'price_thb') = (v_j -> 'price_history' -> 0 ->> 'price_thb'), v_fails || ' len=' || coalesce(jsonb_array_length(v_j -> 'price_history')::text, 'null'));
  perform pg_temp.chk('T06i2 (audit ใน payload = 30 รายการล่าสุด · ใหม่สุดก่อน · id แรก = เวอร์ชันปัจจุบัน)',
    jsonb_array_length(v_adm -> 'audit') = 30 and (v_adm -> 'audit' -> 0 ->> 'id')::bigint = pg_temp.ver()
    and (v_adm -> 'audit' -> 0 ->> 'id')::bigint > (v_adm -> 'audit' -> 29 ->> 'id')::bigint and (v_adm ->> 'config_version')::bigint = pg_temp.ver(),
    'len=' || jsonb_array_length(v_adm -> 'audit'));

  -- T06j — ใต้ role service_role จริง (ทางที่แอปใช้): save (DEFINER) · public (INVOKER) · admin · select ตาราง
  select d.lead_days into v_int from analytics.rb_showcase_design d where d.shop_id = v_shop and d.design_key = 'small7';
  v_items := pg_temp.mut(pg_temp.base_items(), 'small7', 'lead_days', to_jsonb(v_int + 1));
  v_s := pg_temp.t_as('service_role', format('select analytics.rb_showcase_save(%L, %L, %s, %L::jsonb, false)', v_shop, v_actor, pg_temp.ver(), v_items));
  v_s2 := pg_temp.t_as('service_role', format('select analytics.rb_showcase_public(%L)', v_shop));
  v_s3 := pg_temp.t_as('service_role', format('select analytics.rb_showcase_admin(%L, %L)', v_shop, v_actor));
  v_s4 := pg_temp.t_as('service_role', 'select count(*) from analytics.rb_showcase_design');
  perform pg_temp.chk('T06j (ใต้ role service_role จริง: save/public/admin/select ตาราง = OK · lead ถูกเขียนจริง)',
    v_s = 'OK' and v_s2 = 'OK' and v_s3 = 'OK' and v_s4 = 'OK'
    and (select d.lead_days from analytics.rb_showcase_design d where d.shop_id = v_shop and d.design_key = 'small7') = v_int + 1,
    v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);

  -- --------------------------------------------------------------------
  -- T07 — H15 + ตารางตอบโต้การเขียนตรง (เจ้าของตารางก็ไม่ผ่านด่าน trigger/CHECK) · ใช้ t_try/t_probe — ไม่ทิ้งแถว
  -- --------------------------------------------------------------------
  v_s := pg_temp.t_try('update analytics.rb_showcase_price set price_thb = price_thb + 1');
  v_s2 := pg_temp.t_try('delete from analytics.rb_showcase_price');
  v_s3 := pg_temp.t_try('update analytics.rb_showcase_audit set action = action');
  v_s4 := pg_temp.t_try('delete from analytics.rb_showcase_audit');
  perform pg_temp.chk('T07a (H15: UPDATE/DELETE ประวัติราคา และ audit = 55000 append_only แม้เป็นเจ้าของตาราง)',
    v_s = '55000:append_only' and v_s2 = '55000:append_only' and v_s3 = '55000:append_only' and v_s4 = '55000:append_only', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);
  v_s := pg_temp.t_try('truncate analytics.rb_showcase_price');
  v_s2 := pg_temp.t_try('truncate analytics.rb_showcase_audit');
  v_s3 := pg_temp.t_try('truncate analytics.rb_showcase_design');
  perform pg_temp.chk('T07b1 (H15: TRUNCATE ราคา/audit = 55000 no_truncate · TRUNCATE ตารางแบบ (มี FK ชี้) ล้มเช่นกัน)', v_s = '55000:no_truncate' and v_s2 = '55000:no_truncate' and v_s3 <> 'OK', v_s || ' ' || v_s2 || ' ' || v_s3);
  v_s := pg_temp.t_try('delete from analytics.rb_showcase_design');
  v_s2 := pg_temp.t_try('update analytics.rb_showcase_design set design_key = design_key || ''x''');
  v_s3 := pg_temp.t_try('update analytics.rb_showcase_design set created_at = created_at + interval ''1 second''');
  v_s4 := pg_temp.t_try(format('update analytics.rb_showcase_design set shop_id = %L', gen_random_uuid()));
  perform pg_temp.chk('T07b2 (H15: ลบแบบ = 55000 no_delete · แก้ key/วันที่สร้าง = immutable · แก้ร้านไม่ได้)',
    v_s = '55000:no_delete' and v_s2 = '55000:immutable' and v_s3 = '55000:immutable' and v_s4 <> 'OK', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);

  v_fails := '';
  for r in
    select * from (values
      ('price 0',          format('insert into analytics.rb_showcase_price (shop_id, design_key, effective_from, price_thb) values (%L, ''trinity'', clock_timestamp(), 0)', v_shop), '23514:'),
      ('price 99',         format('insert into analytics.rb_showcase_price (shop_id, design_key, effective_from, price_thb) values (%L, ''trinity'', clock_timestamp(), 99)', v_shop), '23514:'),
      ('price 100001',     format('insert into analytics.rb_showcase_price (shop_id, design_key, effective_from, price_thb) values (%L, ''trinity'', clock_timestamp(), 100001)', v_shop), '23514:'),
      ('price แบบไม่มี',   format('insert into analytics.rb_showcase_price (shop_id, design_key, effective_from, price_thb) values (%L, ''zzz'', clock_timestamp(), 900)', v_shop), '23503:'),
      ('price ถูกต้อง',    format('insert into analytics.rb_showcase_price (shop_id, design_key, effective_from, price_thb) values (%L, ''trinity'', clock_timestamp(), 900)', v_shop), 'OK'),
      ('key Bad-Key',      pg_temp.ins_design('Bad-Key', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, false, false, 0), '23514:'),
      ('key ขึ้นต้นเลข',   pg_temp.ins_design('1abc', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, false, false, 0), '23514:'),
      ('key 17 ตัว',       pg_temp.ins_design('abcdefghijklmnopq', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, false, false, 0), '23514:'),
      ('ชื่อ zero-width',  pg_temp.ins_design('zz1', 'ท' || chr(8203) || 'ด', 'ทดสอบ', 50, 60, 21, false, false, 0), '23514:'),
      ('ชื่อสั้น 21 ตัว',  pg_temp.ins_design('zz1', 'ทดสอบ', repeat('ก', 21), 50, 60, 21, false, false, 0), '23514:'),
      ('size_min 44',      pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 44, 60, 21, false, false, 0), '23514:'),
      ('size_max 69',      pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 50, 69, 21, false, false, 0), '23514:'),
      ('min > max',        pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 60, 50, 21, false, false, 0), '23514:'),
      ('lead 0',           pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 50, 60, 0, false, false, 0), '23514:'),
      ('lead 121',         pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 50, 60, 121, false, false, 0), '23514:'),
      ('sort -1',          pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, false, false, -1), '23514:'),
      ('sort 10001',       pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, false, false, 10001), '23514:'),
      ('default แต่ปิด',   pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, false, true, 0), '23514:'),
      ('default ซ้ำ',      pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, true, true, 0), '23505:'),
      ('แบบที่ 9 (ปิด)',   pg_temp.ins_design('zz1', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, false, false, 90), 'OK'),
      ('audit action แปลก', format('insert into analytics.rb_showcase_audit (shop_id, actor, action, after) values (%L, %L, ''hack'', ''{}''::jsonb)', v_shop, v_actor), '23514:'),
      ('audit save ไม่มี actor', format('insert into analytics.rb_showcase_audit (shop_id, actor, action, after) values (%L, null, ''save'', ''{}''::jsonb)', v_shop), '23514:'),
      ('audit before ไม่ใช่ object', format('insert into analytics.rb_showcase_audit (shop_id, actor, action, before) values (%L, %L, ''save'', ''[]''::jsonb)', v_shop, v_actor), '23514:'),
      ('audit seed ไม่มี actor', format('insert into analytics.rb_showcase_audit (shop_id, actor, action, after) values (%L, null, ''seed'', ''{}''::jsonb)', v_shop), 'OK'),
      ('default เป็นแถวปิด (update)', format('update analytics.rb_showcase_design set is_enabled = false where shop_id = %L and is_default', v_shop), '23514:'),
      ('default 2 แถว (update)', format('update analytics.rb_showcase_design set is_default = true where shop_id = %L and design_key = (select min(x.design_key) from analytics.rb_showcase_design x where x.shop_id = %L and not x.is_default and x.is_enabled)', v_shop, v_shop), '23505:')
    ) as t(label, stmt, want)
  loop
    v_s := pg_temp.t_probe(r.stmt);
    if v_s <> r.want then
      v_fails := v_fails || format('[%s: got %s want %s] ', r.label, v_s, r.want);
    end if;
  end loop;
  perform pg_temp.chk('T07c (H1/H2/H4/H14: เขียนตารางตรงด้วยเจ้าของตาราง — CHECK/unique/FK ตอบโต้ทุกข้อ · แบบที่ 9 แบบปิด + audit seed ที่ถูกต้องยังเขียนได้)', v_fails = '', v_fails);

  -- T07e — constraint trigger deferred (กำแพงสุดท้ายเมื่อเขียนตรง): ตรวจตอนบังคับ immediate
  v_s := pg_temp.t_probe(format('update analytics.rb_showcase_design set is_enabled = false, is_default = false where shop_id = %L', v_shop));
  v_s2 := pg_temp.t_probe(format('update analytics.rb_showcase_design set is_default = false where shop_id = %L and is_default', v_shop));
  v_s3 := pg_temp.t_probe(format('update analytics.rb_showcase_design set sort = sort where shop_id = %L', v_shop));
  v_s4 := pg_temp.t_probe(format('update analytics.rb_showcase_design set is_default = false where shop_id = %L and is_default; update analytics.rb_showcase_design set is_default = true where shop_id = %L and design_key = %L',
                                 v_shop, v_shop, (select d.design_key from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_enabled and not d.is_default order by d.sort limit 1)));
  perform pg_temp.chk('T07e (H3/H4: ปิดทุกแบบ → set_invalid · ไม่มี default แต่ยังมีแบบเปิด → set_invalid · update ที่ไม่เปลี่ยนค่า OK · สลับ default 2 statement ในทรานแซกชันเดียวผ่านเมื่อจบครบ (deferred))',
    v_s = '23514:rb_showcase_set_invalid' and v_s2 = '23514:rb_showcase_set_invalid' and v_s3 = 'OK' and v_s4 = 'OK', v_s || ' ' || v_s2 || ' ' || v_s3 || ' ' || v_s4);

  -- --------------------------------------------------------------------
  -- T08 — H7/H8: จำลองวันที่กำแพงชั้นนอกหลุด (grant usage on schema กลับเข้าไป) แล้วยิงจริงใต้ role (ข้อ 18.5) · service_role เขียนตารางตรงไม่ได้
  --   ส่ง null ทุกพารามิเตอร์: Postgres เช็ค EXECUTE ก่อน body รัน ⇒ ไม่มีทางเข้าถึงเนื้อฟังก์ชันที่เขียนข้อมูล
  -- --------------------------------------------------------------------
  v_pre_auth := has_schema_privilege('authenticated', 'analytics', 'usage');
  v_pre_anon := has_schema_privilege('anon', 'analytics', 'usage');
  grant usage on schema analytics to authenticated, anon;
  v_fails := '';
  foreach v_s in array array['authenticated', 'anon'] loop
    v_s2 := pg_temp.t_as(v_s, 'select analytics.rb_showcase_save(null::uuid, null::uuid, null::bigint, null::jsonb, null::boolean)');
    v_s3 := pg_temp.t_as(v_s, 'select analytics.rb_showcase_admin(null::uuid, null::uuid)');
    v_s4 := pg_temp.t_as(v_s, 'select analytics.rb_showcase_public(null::uuid, null::timestamptz)');
    if v_s2 not like '42501:permission denied for function%' or v_s3 not like '42501:permission denied for function%' or v_s4 not like '42501:permission denied for function%' then
      v_fails := v_fails || format('[%s fn: %s | %s | %s] ', v_s, v_s2, v_s3, v_s4);
    end if;
    v_s2 := pg_temp.t_as(v_s, 'select count(*) from analytics.rb_showcase_design');
    v_s3 := pg_temp.t_as(v_s, 'select count(*) from analytics.rb_showcase_price');
    v_s4 := pg_temp.t_as(v_s, 'select count(*) from analytics.rb_showcase_audit');
    if v_s2 not like '42501:permission denied for table%' or v_s3 not like '42501:permission denied for table%' or v_s4 not like '42501:permission denied for table%' then
      v_fails := v_fails || format('[%s tbl: %s | %s | %s] ', v_s, v_s2, v_s3, v_s4);
    end if;
  end loop;
  if not v_pre_auth then revoke usage on schema analytics from authenticated; end if;
  if not v_pre_anon then revoke usage on schema analytics from anon; end if;
  perform pg_temp.chk('T08a (H7: เมื่อ usage ของสคีมารั่วถึง authenticated/anon — RPC ทั้ง 3 = 42501 permission denied for function · อ่านตารางทั้ง 3 = 42501 permission denied for table)', v_fails = '', v_fails);
  perform pg_temp.chk('T08b (กลับสู่สถานะเดิม: usage ของ authenticated/anon เท่าก่อนทดสอบ)',
    has_schema_privilege('authenticated', 'analytics', 'usage') = v_pre_auth and has_schema_privilege('anon', 'analytics', 'usage') = v_pre_anon,
    'auth=' || has_schema_privilege('authenticated', 'analytics', 'usage') || ' anon=' || has_schema_privilege('anon', 'analytics', 'usage'));

  v_fails := '';
  for r in
    select * from (values
      ('insert price',  format('insert into analytics.rb_showcase_price (shop_id, design_key, effective_from, price_thb) values (%L, ''trinity'', clock_timestamp(), 900)', v_shop)),
      ('update price',  'update analytics.rb_showcase_price set price_thb = price_thb'),
      ('update design', 'update analytics.rb_showcase_design set sort = sort'),
      ('insert design', pg_temp.ins_design('zz2', 'ทดสอบ', 'ทดสอบ', 50, 60, 21, false, false, 91)),
      ('delete design', 'delete from analytics.rb_showcase_design'),
      ('insert audit',  format('insert into analytics.rb_showcase_audit (shop_id, actor, action, after) values (%L, null, ''seed'', ''{}''::jsonb)', v_shop)),
      ('delete audit',  'delete from analytics.rb_showcase_audit'),
      ('truncate price', 'truncate analytics.rb_showcase_price'),
      ('internal payload', format('select analytics.rb_showcase_admin_payload(%L)', v_shop)),
      ('internal int',  'select analytics.rb_showcase_int(''5''::jsonb, 1, 10)')
    ) as t(label, stmt)
  loop
    v_s := pg_temp.t_as('service_role', r.stmt);
    if v_s not like '42501:permission denied%' then
      v_fails := v_fails || format('[%s: %s] ', r.label, v_s);
    end if;
  end loop;
  perform pg_temp.chk('T08c (H8: service_role เขียนตารางตรงทุกแบบ/เรียกฟังก์ชันภายในไม่ได้ → 42501 — เขียนได้ทาง RPC เท่านั้น)', v_fails = '', v_fails);

  -- --------------------------------------------------------------------
  -- T09 — N7: ฟังก์ชัน rb_* ของ 0196 ไม่ถูกแตะ (definition + ACL) — ต้องมี snapshot ก่อน migration
  -- --------------------------------------------------------------------
  if to_regclass('pg_temp._rb0196_before') is null then
    perform pg_temp.skip('T09 (N7: rb_* ของ 0196 ไม่ถูกแตะ)', 'ไม่มี snapshot ก่อน migration — รันแบบรวมไฟล์ที่ขึ้นต้นด้วย verify-0197-snapshot.sql');
  else
    select count(*) into v_int
      from _rb0196_before b
      left join (select p.oid::regprocedure::text as sig, md5(pg_get_functiondef(p.oid)) as h, coalesce(p.proacl::text, '') as acl
                   from pg_proc p where p.pronamespace = 'analytics'::regnamespace and p.proname like 'rb\_%' and p.proname not like 'rb\_showcase\_%') n on n.sig = b.sig
     where n.sig is null or n.h <> b.h or n.acl <> b.acl;
    select count(*) into v_int2 from pg_proc p where p.pronamespace = 'analytics'::regnamespace and p.proname like 'rb\_%' and p.proname not like 'rb\_showcase\_%';
    select count(*) into v_int3 from _rb0196_before;
    perform pg_temp.chk('T09 (N7: ฟังก์ชัน rb_* ของ 0196 ' || v_int3 || ' ตัว definition + ACL เท่าก่อน migration เป๊ะ · จำนวนไม่เพิ่ม/ไม่หาย)', v_int = 0 and v_int2 = v_int3 and v_int3 >= 20, 'changed=' || v_int || ' now=' || v_int2 || ' before=' || v_int3);
  end if;

  -- --------------------------------------------------------------------
  -- T10 — ปลายทาง: ACL ยังสะอาด · ไม่มี overload (ไม่มีอะไรถูก create or replace ลบสิทธิ์)
  -- --------------------------------------------------------------------
  perform pg_temp.chk('T10a (ปลายทาง: ไม่มี EXECUTE รั่วให้ PUBLIC/anon/authenticated บนฟังก์ชันใดในสคีมา)', pg_temp.fn_leaks() = 0, 'leaks=' || pg_temp.fn_leaks());
  select count(*) into v_int from (select proname from pg_proc where pronamespace = 'analytics'::regnamespace and proname like 'rb\_%' group by proname having count(*) > 1) d;
  perform pg_temp.chk('T10b (ปลายทาง: ไม่มี overload)', v_int = 0, 'dup=' || v_int);
  select count(*) into v_int from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_default;
  select count(*) into v_int2 from analytics.rb_showcase_design d where d.shop_id = v_shop and d.is_enabled;
  perform pg_temp.chk('T10c (ปลายทาง: default 1 แบบพอดี · เปิดอย่างน้อย 1 แบบ)', v_int = 1 and v_int2 >= 1, 'default=' || v_int || ' enabled=' || v_int2);

  -- --------------------------------------------------------------------
  select count(*) filter (where ok is true), count(*) filter (where ok is null), count(*) filter (where ok is false)
    into v_pass, v_skip, v_fail from _vr;
  select string_agg(format('%s: %s%s', name,
                           case when ok is null then 'SKIP' when ok then 'PASS' else 'FAIL' end,
                           case when ok is true then '' else ' — ' || coalesce(detail, '') end), E'\n' order by n)
    into v_log from _vr;
  raise exception E'\n=== verify-0197 (ring_showcase_admin) ===\n%\n--- PASS=% SKIP=% FAIL=% (ทั้งก้อน rollback แล้ว — DB ไม่ขยับ) ---', v_log, v_pass, v_skip, v_fail;
end;
$verify0197$;

-- scripts/verify/verify-0197-snapshot.sql
-- ภาพถ่าย "ก่อน" ของฟังก์ชัน rb_* ของ 0196 (md5 ของ definition + ACL) เพื่อให้ verify-0197 เคส N7 พิสูจน์ได้ว่า 0197 ไม่แตะของเดิม
-- ใช้เฉพาะตอนซ้อมแบบรวมไฟล์ — ต้องอยู่ "หน้า" migration ในไฟล์รวม (ตารางชั่วคราว on commit drop · ไม่มีผลถาวร):
--   cat scripts/verify/verify-0197-snapshot.sql supabase/migrations/0197_ring_showcase_admin.sql scripts/verify/verify-0197.sql > <ไฟล์รวม ใน scratchpad>
-- รัน verify-0197.sql เดี่ยวหลัง apply = ไม่มี snapshot → เคส N7 ขึ้น SKIP (ไม่ใช่ผ่าน)

create temp table _rb0196_before (
  sig text primary key,
  h   text not null,
  acl text not null
) on commit drop;

insert into _rb0196_before (sig, h, acl)
select p.oid::regprocedure::text, md5(pg_get_functiondef(p.oid)), coalesce(p.proacl::text, '')
  from pg_proc p
 where p.pronamespace = 'analytics'::regnamespace
   and p.proname like 'rb\_%'
   and p.proname not like 'rb\_showcase\_%';

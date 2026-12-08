-- verify-0199-before.sql — snapshot "ก่อน seed" สำหรับโหมดซ้อม 0199 (ต่อไฟล์: before + 0199 + 0199 + verify-0199 ในทรานแซกชันเดียว)
-- นิยาม pg_temp.s199_snap() ที่เดียว แล้ว verify-0199.sql เรียกฟังก์ชันเดียวกันหลัง seed เพื่อเทียบ
-- (ถ้า migration แตะแถวเดิมใดๆ / content_type เดิม / ฟังก์ชัน / view แม้แต่ updated_at ตัวเดียว ค่า hash จะเปลี่ยน)
-- ไฟล์นี้ไม่เขียนข้อมูลใดๆ นอกจากฟังก์ชันชั่วคราวใน pg_temp + GUC ที่หมดอายุพร้อมทรานแซกชัน · LF

create or replace function pg_temp.s199_snap() returns text language sql as $f$
  select
    (select count(*)::text || ':' || md5(coalesce(string_agg(x, E'\n' order by x), '')) from (
       select 'c|' || concat_ws('|', c.id, c.name, c.status, c.anchor_date, c.updated_at) x from analytics.campaign c where c.name <> 'Story รายวัน ธ.ค.–ม.ค.'
       union all select 's|' || concat_ws('|', s.id, s.campaign_id, s.status, s.piece_status, s.hold_reason, s.title, s.content_type_code, s.updated_at)
                   from analytics.campaign_step s where s.campaign_id not in (select c2.id from analytics.campaign c2 where c2.name = 'Story รายวัน ธ.ค.–ม.ค.')
       union all select 'a|' || concat_ws('|', a.id, a.step_id, a.status, a.content_body, a.clip_brief::text, a.note, a.updated_at)
                   from analytics.step_artifact a where a.step_id not in (select s2.id from analytics.campaign_step s2 join analytics.campaign c2 on c2.id = s2.campaign_id where c2.name = 'Story รายวัน ธ.ค.–ม.ค.')
       union all select 'g|' || concat_ws('|', g.step_id, g.gate_kind, g.status, g.passed_at, g.updated_at)
                   from analytics.step_gate g where g.step_id not in (select s2.id from analytics.campaign_step s2 join analytics.campaign c2 on c2.id = s2.campaign_id where c2.name = 'Story รายวัน ธ.ค.–ม.ค.')
       union all select 'e|' || concat_ws('|', e.id, e.step_id, e.event_kind, e.to_status)
                   from analytics.content_piece_event e where e.step_id not in (select s2.id from analytics.campaign_step s2 join analytics.campaign c2 on c2.id = s2.campaign_id where c2.name = 'Story รายวัน ธ.ค.–ม.ค.')
       union all select 'p|' || concat_ws('|', p.id, p.status, p.updated_at) from analytics.content_post p
       union all select 'h|' || concat_ws('|', h.id, h.text, h.step_id, h.updated_at) from analytics.content_hook h
       union all select 'sg|' || concat_ws('|', sg.id, sg.status, sg.picked_step_id, sg.updated_at) from analytics.content_signal sg
       union all select 't|' || concat_ws('|', t.code, t.label_th, t.color_hex, t.sort_order, t.is_active) from analytics.content_type t where t.code <> 'story'
     ) q)
    || '|' || (select count(distinct s.updated_at)::text from analytics.campaign_step s
                where s.campaign_id not in (select c2.id from analytics.campaign c2 where c2.name = 'Story รายวัน ธ.ค.–ม.ค.'))
    || '|' || (select count(*)::text || ':' || md5(coalesce(string_agg(p.oid::regprocedure::text || '=' || pg_get_functiondef(p.oid), E'\n' order by p.oid::regprocedure::text), ''))
                 from pg_proc p where p.pronamespace = 'analytics'::regnamespace and p.prokind = 'f')
    || '|' || (select count(*)::text || ':' || md5(coalesce(string_agg(c.relname || '=' || pg_get_viewdef(c.oid), E'\n' order by c.relname), ''))
                 from pg_class c where c.relnamespace = 'analytics'::regnamespace and c.relkind = 'v')
$f$;

select set_config('s199.before', pg_temp.s199_snap(), true);

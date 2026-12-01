-- scripts/verify/verify-0197-isolation.sql
-- เคส Low-1 (security): rb_showcase_save ต้องปฏิเสธเมื่อ isolation ไม่ใช่ read committed (22023 hint isolation)
-- แยกไฟล์เพราะเปลี่ยน isolation ได้เฉพาะ "ก่อน query แรกของทรานแซกชัน" — statement แรกของไฟล์ต้องเป็นบรรทัดข้างล่าง (run-sql เปิด begin ให้แล้ว)
-- รันหลัง apply: node scripts/run-sql.mjs scripts/verify/verify-0197-isolation.sql (rollback เสมอ · ผลอยู่ในข้อความ error)
set transaction isolation level repeatable read;

do $iso0197$
declare
  v_shop uuid; v_actor uuid; v_s text; v_s2 text; v_hint text;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  select m.shop_id, m.user_id into v_shop, v_actor from public.shop_member m
   where m.role in ('owner', 'admin') and exists (select 1 from analytics.rb_showcase_design d where d.shop_id = m.shop_id) limit 1;
  v_s2 := current_setting('transaction_isolation');
  begin
    perform analytics.rb_showcase_save(v_shop, v_actor, 0, '[]'::jsonb, false);
    v_s := 'OK(ไม่ควรผ่าน)';
  exception when others then
    get stacked diagnostics v_hint = pg_exception_hint;
    v_s := sqlstate || ':' || coalesce(v_hint, '');
  end;
  raise exception E'isolation=% result=% => %', v_s2, v_s, case when v_s = '22023:isolation' and v_s2 = 'repeatable read' then 'PASS' else 'FAIL' end;
end;
$iso0197$;

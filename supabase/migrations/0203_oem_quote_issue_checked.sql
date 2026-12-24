-- 0203_oem_quote_issue_checked.sql
-- ทำไม: หน้าคิดราคาเปิดค้างไว้แล้วเรต/ราคาเงินเปลี่ยน กด "ออกใบเสนอราคา" จะได้ใบราคาใหม่โดยไม่มีใครเห็นตัวเลขนั้นก่อน
-- วิธี: ห่อ oem_quote_save (ไม่แตะตัวเดิม) รับยอดที่จอแสดง แล้วเทียบกับยอดที่ DB เพิ่งบันทึก · ไม่ตรง = raise
--       ทั้งทรานแซกชันย้อนกลับ (ไม่เกิดใบ · ร่างเดิมและรายการในร่างยังอยู่ · เลขที่ใบคิดจากแถวที่มีจริงจึงไม่ข้าม)
-- บันทึกร่างไม่ผ่านฟังก์ชันนี้ (ร่างไม่ถึงลูกค้า)

create or replace function analytics.oem_quote_issue_checked(
  p_shop_id uuid,
  p_items jsonb,
  p_expected_total numeric,
  p_quote_id uuid default null,
  p_approval_note text default null,
  p_customer_name text default null,
  p_customer_contact text default null,
  p_discount_thb numeric default 0,
  p_discount_reason text default null,
  p_bar_valid_until date default null,
  p_actor_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path to 'public', 'analytics', 'extensions', 'pg_temp'
as $function$
declare
  v_id uuid;
  v_total numeric;
begin
  -- ด่านสิทธิ์และด่านราคาทั้งหมดอยู่ใน oem_quote_save
  v_id := analytics.oem_quote_save(
    p_shop_id => p_shop_id,
    p_items => p_items,
    p_quote_id => p_quote_id,
    p_status => 'quoted',
    p_approval_note => p_approval_note,
    p_customer_name => p_customer_name,
    p_customer_contact => p_customer_contact,
    p_discount_thb => p_discount_thb,
    p_discount_reason => p_discount_reason,
    p_bar_valid_until => p_bar_valid_until,
    p_actor_id => p_actor_id
  );

  select q.grand_total into v_total from analytics.oem_quote q where q.id = v_id and q.shop_id = p_shop_id;

  -- "is not true" ครอบ null/NaN ของทั้งสองฝั่ง · 0.01 = เผื่อเศษทศนิยมจากฝั่งจอ
  if (abs(v_total - p_expected_total) < 0.01) is not true then
    raise exception 'oem_quote_issue_checked: ราคาเปลี่ยนจากที่แสดงบนจอ ยังไม่ได้ออกใบ' using errcode = 'OQ001';
  end if;

  return v_id;
end;
$function$;

revoke all on function analytics.oem_quote_issue_checked(uuid, jsonb, numeric, uuid, text, text, text, numeric, text, date, uuid) from public, anon, authenticated;
grant execute on function analytics.oem_quote_issue_checked(uuid, jsonb, numeric, uuid, text, text, text, numeric, text, date, uuid) to service_role;

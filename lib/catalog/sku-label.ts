/** ข้อความของตัวเลือก SKU ใน <datalist> — ช่องค้นหาจับคู่ค่าที่พิมพ์กลับด้วยข้อความนี้ ทุกจอต้องใช้รูปแบบเดียวกัน */
export const skuOptionLabel = (o: { sku: string; name: string }): string => `${o.sku} · ${o.name}`;

"use client";

import { useEffect, useRef } from "react";
import { GEMS_EXCLUDED_NOTE, METAL_LABEL, NOT_A_QUOTE, VAT_INCLUDED_NOTE } from "@/lib/oem-estimate/copy";
import type { EstimateItem } from "@/lib/oem-estimate/schema";
import { LINE_OA_URL } from "@/lib/shop/line";
import { BTN_OUTLINE, BTN_PRIMARY, H2, HELP } from "./styles";

export function SubmitSuccess({
  items,
  photosMissing,
  totalThb,
  onReset,
}: {
  items: EstimateItem[];
  photosMissing: number;
  /** ยอดที่ server คิดตอนบันทึก (อาจต่างจากที่กดคิดไว้ก่อนหน้า) · null = ไม่มีราคา */
  totalThb: number | null;
  onReset: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div className="space-y-4 text-center">
      <h2 ref={headingRef} tabIndex={-1} className={`${H2} outline-none`}>
        ส่งข้อมูลเรียบร้อย
      </h2>
      <p>ทีมจะติดต่อกลับทางช่องทางที่คุณให้ไว้</p>
      {totalThb !== null && (
        <div>
          <p className="text-lg font-semibold">ราคาประมาณ ณ ตอนส่ง {totalThb.toLocaleString("th-TH")} บาท</p>
          <p className={HELP}>
            {VAT_INCLUDED_NOTE} · {NOT_A_QUOTE}
            {items.some((it) => it.hasGems) && ` · ${GEMS_EXCLUDED_NOTE}`}
          </p>
        </div>
      )}
      {photosMissing > 0 && (
        <p role="alert" className="rounded-xl bg-[#FFF1DA] px-3.5 py-2.5 text-[#6B4300]">
          มีรูปที่อัปโหลดไม่สำเร็จ {photosMissing} รูป ส่งรูปให้ทีมทาง LINE ได้
        </p>
      )}
      <ul className={`${HELP} space-y-1 text-left`}>
        {items.map((it, i) => (
          <li key={i} className="rounded-xl border border-[var(--gq-border)] px-3 py-2">
            แบบที่ {i + 1} · {it.kind} · {METAL_LABEL[it.metal]} · {it.qty.toLocaleString("th-TH")} {it.kind === "ต่างหู" ? "คู่" : "ชิ้น"}
          </li>
        ))}
      </ul>
      <a href={LINE_OA_URL} className={BTN_PRIMARY}>
        ทักทาง LINE
      </a>
      <button type="button" className={BTN_OUTLINE} onClick={onReset}>
        ประเมินแบบใหม่
      </button>
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { METAL_LABEL } from "@/lib/oem-estimate/copy";
import type { EstimateItem } from "@/lib/oem-estimate/schema";
import { LINE_OA_URL } from "@/lib/shop/line";
import { BTN_OUTLINE, BTN_PRIMARY, H2, HELP } from "./styles";

export function SubmitSuccess({ items, photosMissing, onReset }: { items: EstimateItem[]; photosMissing: number; onReset: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div className="space-y-4 text-center">
      <h2 ref={headingRef} tabIndex={-1} className={`${H2} outline-none`}>
        ส่งข้อมูลเรียบร้อย
      </h2>
      <p>ทีมจะติดต่อกลับทางช่องทางที่คุณให้ไว้</p>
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

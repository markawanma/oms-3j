"use client";

import { useEffect, useRef, useState } from "react";
import { copyText } from "@/lib/ring-builder/showcase/clipboard";
import { GEMS_EXCLUDED_NOTE, METAL_LABEL, NOT_A_QUOTE, VAT_INCLUDED_NOTE } from "@/lib/oem-estimate/copy";
import type { EstimateItem } from "@/lib/oem-estimate/schema";
import { lineOaMessageUrl } from "@/lib/shop/line";
import { BTN_OUTLINE, BTN_PRIMARY, H2, HELP } from "./styles";

/** ข้อความที่ลูกค้ากดส่งเข้า LINE ร้านเอง — ไม่ใส่เบอร์ (ร้านมีในหลังบ้านแล้ว) */
export function lineSummary(name: string, items: EstimateItem[], totalThb: number | null): string {
  return [
    "ส่งคำขอประเมินราคาจากหน้าเว็บแล้ว",
    `ชื่อ: ${name}`,
    ...items.map((it, i) =>
      [
        `แบบที่ ${i + 1}: ${it.kind} ${METAL_LABEL[it.metal]}`,
        `${it.qty.toLocaleString("th-TH")} ${it.kind === "ต่างหู" ? "คู่" : "ชิ้น"}`,
        it.weightG === null ? "ไม่ทราบน้ำหนัก" : `${it.weightG} กรัม`,
        `ขัด${it.polish}`,
        it.plating ? `ชุบ${it.plating}` : "ไม่ชุบ",
        it.hasGems ? "มีพลอย" : "ไม่มีพลอย",
      ].join(" · ")
    ),
    ...(totalThb === null
      ? []
      : [`ราคาประมาณ ${totalThb.toLocaleString("th-TH")} บาท (${VAT_INCLUDED_NOTE}${items.some((it) => it.hasGems) ? ` · ${GEMS_EXCLUDED_NOTE}` : ""})`]),
  ].join("\n");
}

export function SubmitSuccess({
  name,
  items,
  photoUrls,
  photosMissing,
  totalThb,
  onReset,
}: {
  name: string;
  items: EstimateItem[];
  /** รูปที่ลูกค้าแนบ (object URL ในเครื่อง) — กดค้างคัดลอกไปวางในแชทได้ */
  photoUrls: string[];
  photosMissing: number;
  /** ยอดที่ server คิดตอนบันทึก (อาจต่างจากที่กดคิดไว้ก่อนหน้า) · null = ไม่มีราคา */
  totalThb: number | null;
  onReset: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const [copied, setCopied] = useState<boolean | null>(null);
  const message = lineSummary(name, items, totalThb);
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
      <a href={lineOaMessageUrl(message)} target="_blank" rel="noopener noreferrer" className={BTN_PRIMARY}>
        ส่งสรุปเข้า LINE ร้าน
      </a>
      <p className={HELP}>กดแล้วข้อความจะขึ้นในแชทร้าน กดส่งได้เลย ทีมจะตอบได้เร็วขึ้น</p>
      <button type="button" className={BTN_OUTLINE} onClick={async () => setCopied(await copyText(message))}>
        {copied ? "คัดลอกแล้ว" : "คัดลอกข้อความ"}
      </button>
      {copied === false && (
        <textarea readOnly rows={6} value={message} aria-label="ข้อความสรุป กดค้างเพื่อคัดลอก" onFocus={(e) => e.currentTarget.select()} className="w-full rounded-xl border border-[var(--gq-border)] bg-white p-3 text-sm" />
      )}
      {photoUrls.length > 0 && (
        <div className="space-y-2">
          <p className={HELP}>ส่งรูปด้วย: กดค้างที่รูป เลือกคัดลอก แล้ววางในแชทร้าน</p>
          <div className="grid grid-cols-3 gap-2">
            {photoUrls.map((url, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt={`รูปแนบ ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />
            ))}
          </div>
        </div>
      )}
      <button type="button" className={BTN_OUTLINE} onClick={onReset}>
        ประเมินแบบใหม่
      </button>
    </div>
  );
}

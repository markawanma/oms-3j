"use client";

import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import type { EstimateItem } from "@/lib/oem-estimate/schema";
import styles from "../oem-estimate.module.css";
import { useEstimate } from "./EstimateProvider";
import { FOCUS } from "./styles";

export function FlipPhotoCard({
  name,
  metal,
  kind,
  icon,
  photo,
  showPlaceholder,
  className = "",
}: {
  name: string;
  metal?: EstimateItem["metal"];
  kind?: EstimateItem["kind"];
  icon: ReactNode;
  photo?: StaticImageData;
  /** กรอบ "รอรูป" แสดงเฉพาะ preview — production ที่ยังไม่มีรูปแสดงแค่ icon + ชื่อ */
  showPlaceholder: boolean;
  className?: string;
}) {
  const { sendPrefill } = useEstimate();
  return (
    <a
      href="#estimate"
      onClick={() => sendPrefill({ metal, kind })}
      className={`${styles.card} block overflow-clip rounded-2xl border border-[var(--gq-border)] bg-white ${FOCUS} ${className}`}
    >
      <span className={`${styles.stage} bg-[var(--gq-burgundy-soft)]`}>
        <span className="absolute inset-0 flex items-center justify-center text-[var(--gq-burgundy)]" aria-hidden="true">
          {icon}
        </span>
        {photo ? (
          <span className={`${styles.photo} block overflow-hidden rounded-xl shadow-lg`}>
            {/* eager: รูปเริ่มนอกกรอบ clip — lazy จะไม่โหลดจนกว่าจะเลื่อน/hover แล้วการ์ดว่าง */}
            <Image src={photo} alt="" sizes="(max-width: 560px) 45vw, 240px" loading="eager" />
          </span>
        ) : showPlaceholder ? (
          <span className={`${styles.photo} flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#8A827C] bg-white p-2 text-center text-[13px] text-[var(--gq-text-muted)] shadow-lg`} aria-hidden="true">
            <span>รอรูป 4:5</span>
            <span>1200×1500</span>
          </span>
        ) : null}
      </span>
      <span className="relative block border-t border-[var(--gq-border)] bg-white px-2 py-3 text-center text-base font-semibold">{name}</span>
    </a>
  );
}

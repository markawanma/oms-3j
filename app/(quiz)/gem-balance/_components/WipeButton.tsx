"use client";

import { useState } from "react";
import { BTN_PLAIN } from "./ui";

/** ลบข้อมูลต้องกดยืนยันอีกครั้ง — กันแตะพลาดแล้วผลดวงหาย */
export function WipeButton({ onWipe, className = "" }: { onWipe: () => void; className?: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={`${BTN_PLAIN} ${className}`} onClick={() => setAsking(true)}>
        ลบข้อมูลของฉัน
      </button>
    );
  }
  return (
    <div role="group" aria-label="ยืนยันลบข้อมูล" className="grid w-full gap-2 rounded-xl border-[1.5px] border-[var(--gq-burgundy)] p-3">
      <p className="text-sm">ลบผลดวงและข้อมูลเกิดในเครื่องนี้ใช่ไหม</p>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className={`${BTN_PLAIN} flex-1`} onClick={() => setAsking(false)}>ไม่ลบ</button>
        <button type="button" className={`${BTN_PLAIN} flex-1`} onClick={onWipe}>ยืนยันลบ</button>
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";

/** กดการ์ดด้านบน (#z<n>) แล้วกางการ์ดนั้นให้อ่านเลย — ถ้า JS ไม่ทำงาน ลิงก์ยังเลื่อนไปถึงการ์ดตามปกติ */
export function OpenOnHash() {
  useEffect(() => {
    const open = () => {
      const card = /^#z\d+$/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null;
      const details = card?.querySelector("details");
      if (!card || !details) return;
      details.open = true;
      card.scrollIntoView();
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}

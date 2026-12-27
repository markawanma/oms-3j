"use client";
import { useEffect, useRef, useState } from "react";
import { TH } from "@/lib/gem-balance/copy";
import type { Reading } from "@/lib/gem-balance/engine";
import { GEMS } from "@/lib/gem-balance/rank";
import { deliverImage } from "@/lib/ring-builder/save-image/deliver";
import { makeCard, type CardData } from "../card-image";
import { BTN_GO, BTN_PLAIN, SMALL } from "./ui";

const HOLD = "บันทึกจากปุ่มไม่ได้ กดค้างที่รูป (คลิกขวาบนคอม) แล้วเลือกบันทึก";
type Card = { state: "loading" | "error" } | { state: "ready"; url: string; file: File };

export function ResultCard({ r }: { r: Reading }) {
  const data: CardData = { dayMaster: r.dayMaster, top: r.top, shares: r.shares, recommended: r.gems[0].status === "recommended" };
  return (
    <SaveImage
      dataKey={JSON.stringify(data)}
      make={(key, serif, sans) => makeCard(JSON.parse(key) as CardData, serif, sans)}
      fileName="gem-balance.png"
      alt={`การ์ดผล ${r.top.map((id) => GEMS.find((g) => g.id === id)!.th).join(" ")} ธาตุประจำตัว${TH[r.dayMaster.element]}`}
      frame="aspect-[4/5] max-w-[380px]"
      label="บันทึก / แชร์รูป"
    />
  );
}

/** ทำรูปจาก canvas → แสดงบนหน้า → บันทึก/แชร์ · dataKey เปลี่ยน = ทำรูปใหม่ */
export function SaveImage({ dataKey: key, make, fileName, alt, frame, label }: {
  dataKey: string;
  make: (key: string, serif: string, sans: string) => Promise<Blob>;
  fileName: string;
  alt: string;
  frame: string;
  label: string;
}) {
  const [card, setCard] = useState<Card>({ state: "loading" });
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true, url = "";
    setCard({ state: "loading" });
    setMessage("");
    // ฟอนต์ของ (quiz)/layout: อ่าน font-family ที่ resolve แล้วจาก element ในหน้า
    const family = (name: string) => {
      const el = box.current!.querySelector(`[data-font="${name}"]`)!;
      return getComputedStyle(el).fontFamily || "sans-serif";
    };
    make(key, family("serif"), family("sans")).then(
      (blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setCard({ state: "ready", url, file: new File([blob], fileName, { type: "image/png" }) });
      },
      () => alive && setCard({ state: "error" }),
    );
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- make เปลี่ยนทุก render แต่ผลขึ้นกับ key เท่านั้น
  }, [key, attempt]);

  // มือถือ: เมนูแชร์ · คอม: ดาวน์โหลด
  const save = async (c: Extract<Card, { state: "ready" }>) => {
    if (window.matchMedia("(pointer:coarse)").matches) {
      if ((await deliverImage(c.file)) === "needSheet") setMessage(HOLD);
      return;
    }
    const a = document.createElement("a");
    a.href = c.url;
    a.download = c.file.name;
    a.click();
    setMessage("ถ้ารูปไม่ถูกบันทึก ให้กดค้างที่รูปแล้วเลือกบันทึก");
  };

  return (
    <div ref={box} className="grid gap-2.5">
      <span hidden data-font="serif" className="font-quiz-serif" />
      <span hidden data-font="sans" className="font-quiz-sans" />
      {card.state === "ready" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={card.url} alt={alt} className={`w-full ${frame} justify-self-center rounded-2xl border border-[var(--gq-border)]`} />
      )}
      {card.state === "error" ? (
        <>
          <p role="alert" className={SMALL}>ทำรูปไม่สำเร็จ</p>
          <button type="button" className={BTN_PLAIN} onClick={() => setAttempt(attempt + 1)}>ลองทำรูปอีกครั้ง</button>
        </>
      ) : (
        <>
          <button type="button" className={BTN_GO} disabled={card.state !== "ready"} onClick={() => card.state === "ready" && save(card)}>{label}</button>
          <p role="status" className={SMALL}>{card.state === "loading" ? "กำลังทำรูป…" : message || "บนมือถือ เลือก “บันทึกภาพ” ในเมนูที่ขึ้นมา หรือกดค้างที่รูป (คลิกขวาบนคอม) แล้วเลือกบันทึก"}</p>
        </>
      )}
    </div>
  );
}

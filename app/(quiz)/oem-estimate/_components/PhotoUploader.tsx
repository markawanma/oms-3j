"use client";

import { useRef } from "react";
import { MAX_PHOTOS } from "@/lib/oem-estimate/schema";
import { BTN_OUTLINE, ERROR, FOCUS, H3, HELP } from "./styles";

export interface Photo {
  id: number;
  status: "preparing" | "ready";
  blob?: Blob;
  url?: string;
}

export function PhotoUploader({
  photos,
  error,
  onAdd,
  onRemove,
}: {
  photos: Photo[];
  error: string | null;
  onAdd: (files: File[]) => void;
  onRemove: (id: number) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const full = photos.length >= MAX_PHOTOS;
  return (
    <section aria-labelledby="oem-photos-heading">
      <h3 id="oem-photos-heading" className={H3}>
        รูปแบบงาน (ไม่บังคับ)
      </h3>
      <p className={HELP}>แนบได้รวม 3 รูป ถ้ามีหลายแบบ เขียนในรายละเอียดว่ารูปไหนคือแบบไหน</p>
      <p className={HELP}>ส่งเฉพาะแบบที่คุณมีสิทธิ์ใช้</p>

      {photos.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-4">
          {photos.map((p, i) => (
            <li key={p.id} className="flex flex-col items-center">
              {p.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- blob: preview ในเครื่องลูกค้า
                <img src={p.url} alt={`รูปที่ ${i + 1}`} className="h-[88px] w-[88px] rounded-xl border border-[var(--gq-border)] object-cover" />
              ) : (
                <span role="status" className="flex h-[88px] w-[88px] items-center justify-center rounded-xl border border-dashed border-[#8A827C] p-1 text-center text-[13px]">
                  กำลังเตรียมรูป…
                </span>
              )}
              <button type="button" aria-label={`ลบรูปที่ ${i + 1}`} onClick={() => onRemove(p.id)} className={`mt-1 min-h-11 min-w-11 rounded-md text-sm underline ${FOCUS}`}>
                ลบ
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        data-testid="oem-photo-input"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // เลือกรูปเดิมซ้ำหลังลบได้
          if (files.length) onAdd(files);
        }}
      />
      {full ? (
        <p className="mt-3 text-[15px] font-medium">ครบ 3 รูปแล้ว</p>
      ) : (
        <button type="button" className={`${BTN_OUTLINE} mt-3`} onClick={() => inputRef.current?.click()}>
          เลือกรูป ({photos.length}/{MAX_PHOTOS})
        </button>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </section>
  );
}

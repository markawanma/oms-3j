"use client";

// ผลราคา — แสดงค่าจาก API อย่างเดียว ห้ามบวก/คูณ/ปัดเงิน · "ไม่มีราคา" ใช้ข้อความเดียวทุกกรณี
import { GEMS_EXCLUDED_NOTE, NOT_A_QUOTE, NO_PRICE_TEXT, VAT_INCLUDED_NOTE } from "@/lib/oem-estimate/copy";
import type { DesignForm } from "@/lib/oem-estimate/form";
import type { PriceResponse } from "@/lib/oem-estimate/schema";
import { BTN_TEXT, HELP } from "./styles";

export type PriceState =
  | { status: "empty" }
  | { status: "loading" }
  | { status: "success"; data: PriceResponse }
  | { status: "stale" }
  | { status: "error" }
  | { status: "limited" };

const thb = (v: number) => v.toLocaleString("th-TH");

export function PriceSummary({ state, designs, onRetry }: { state: PriceState; designs: DesignForm[]; onRetry: () => void }) {
  return (
    <div aria-live="polite" className="mt-3 rounded-2xl border border-[var(--gq-border)] bg-[var(--gq-burgundy-soft)] p-4">
      {state.status === "empty" && <p className={HELP}>กรอกข้อมูลแล้วกด &quot;คิดราคาประมาณ&quot;</p>}
      {state.status === "stale" && <p className={HELP}>ข้อมูลเปลี่ยนแล้ว กดคิดราคาอีกครั้ง</p>}
      {state.status === "loading" && (
        <div>
          <p className={HELP}>กำลังคิด…</p>
          <div aria-hidden="true" className="mt-2 space-y-2">
            {designs.map((d) => (
              <div key={d.key} className="h-5 rounded bg-white motion-safe:animate-pulse" />
            ))}
          </div>
        </div>
      )}
      {state.status === "limited" && <p className="text-[15px]">กดคิดราคาถี่เกินไป รอสักครู่แล้วลองใหม่ · ยังส่งให้ทีมได้</p>}
      {state.status === "error" && (
        <div>
          <p className="text-[15px]">คิดราคาไม่ได้ตอนนี้ ลองใหม่ หรือส่งให้ทีมเสนอราคาได้เลย</p>
          <button type="button" className={BTN_TEXT} onClick={onRetry}>
            ลองใหม่
          </button>
        </div>
      )}
      {state.status === "success" &&
        (state.data.items.every((i) => i.estimateThb === null) ? (
          <div>
            <p className="text-lg font-semibold">{NO_PRICE_TEXT}</p>
            <p className={HELP}>กรอกช่องทางติดต่อด้านล่างแล้วส่งได้เลย</p>
          </div>
        ) : (
          <div>
            <ul className="space-y-2">
              {state.data.items.map((item, i) => {
                const d = designs[i];
                if (!d) return null;
                const unit = d.kind === "ต่างหู" ? "คู่" : "ชิ้น";
                return (
                  <li key={d.key} className="break-words text-base">
                    แบบที่ {i + 1} · {d.kind} —{" "}
                    {item.estimateThb === null ? (
                      NO_PRICE_TEXT
                    ) : (
                      <>
                        ประมาณ <strong>{thb(item.estimateThb)}</strong> บาท (รวม {d.qty.trim()} {unit})
                        {d.hasGems && <span className="block text-sm font-medium">{GEMS_EXCLUDED_NOTE}</span>}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            {/* ยอดรวมมาจาก API · แบบเดียวไม่ต้องซ้ำ */}
            {state.data.items.length > 1 && (
              <p className="mt-3 break-words border-t border-[var(--gq-burgundy-border)] pt-3 text-lg font-semibold">
                {state.data.totalThb === null ? "ยอดรวม ทีมจะเสนอให้" : `รวมประมาณ ${thb(state.data.totalThb)} บาท`}
              </p>
            )}
            <p className={`${HELP} mt-2`}>{VAT_INCLUDED_NOTE}</p>
            <p className={HELP}>{NOT_A_QUOTE}</p>
          </div>
        ))}
    </div>
  );
}

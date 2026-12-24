"use client";

import { METAL_LABEL, RING_WEIGHT_CTA, RING_WEIGHT_G, RING_WEIGHT_HINT, UI_KINDS } from "@/lib/oem-estimate/copy";
import { designFieldId, type DesignForm, type Errors } from "@/lib/oem-estimate/form";
import { METALS, PLATINGS, POLISHES } from "@/lib/oem-estimate/schema";
import { Chips } from "./Chips";
import { TextField } from "./TextField";
import { BTN_OUTLINE, BTN_TEXT, H3, HELP } from "./styles";

const KIND_OPTIONS = UI_KINDS.map((v) => ({ value: v, label: v }));
const METAL_OPTIONS = METALS.map((v) => ({ value: v, label: METAL_LABEL[v] }));
const POLISH_OPTIONS = POLISHES.map((v) => ({ value: v, label: v }));
const PLATING_LABEL: Record<string, string> = { ทอง: "ทอง", โรเดียม: "โรเดียม (ชุบสีเงิน)", พิงค์โกลด์: "พิงค์โกลด์" };
const PLATING_OPTIONS = [{ value: "" as const, label: "ไม่ชุบ" }, ...PLATINGS.map((v) => ({ value: v, label: PLATING_LABEL[v] }))];

export function designSummary(d: DesignForm, n: number): string {
  const qty = d.qty.trim() ? `${d.qty.trim()} ${d.kind === "ต่างหู" ? "คู่" : "ชิ้น"}` : "";
  return [`แบบที่ ${n}`, d.kind, d.metal ? METAL_LABEL[d.metal] : "", qty].filter(Boolean).join(" · ");
}

export function DesignItemCard({
  design: d,
  index,
  open,
  removable,
  confirming,
  errors,
  onChange,
  onOpen,
  onAskRemove,
  onRemove,
  onCancelRemove,
}: {
  design: DesignForm;
  index: number;
  open: boolean;
  removable: boolean;
  confirming: boolean;
  errors: Errors;
  onChange: (patch: Partial<DesignForm>) => void;
  onOpen: () => void;
  onAskRemove: () => void;
  onRemove: () => void;
  onCancelRemove: () => void;
}) {
  const n = index + 1;
  const earring = d.kind === "ต่างหู";
  const id = (field: string) => designFieldId(d.key, field);
  const err = (field: string) => errors[id(field)];

  return (
    <div className="rounded-2xl border border-[var(--gq-border)] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 id={id("head")} tabIndex={-1} className={`${H3} min-w-0 outline-none`}>
          {open ? `แบบที่ ${n}` : <span className="text-base">{designSummary(d, n)}</span>}
        </h3>
        <div className="flex flex-none items-center">
          {!open && (
            <button type="button" className={BTN_TEXT} aria-expanded={false} aria-label={`แก้แบบที่ ${n}`} onClick={onOpen}>
              แก้
            </button>
          )}
          {removable && (
            <button type="button" className={BTN_TEXT} aria-label={`ลบแบบที่ ${n}`} onClick={onAskRemove}>
              ลบ
            </button>
          )}
        </div>
      </div>

      {confirming && (
        <div role="group" aria-label={`ยืนยันลบแบบที่ ${n}`} className="mt-3 rounded-xl bg-[var(--gq-burgundy-soft)] p-3">
          <p className="text-[15px] font-semibold">ลบแบบที่ {n}?</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" className={BTN_OUTLINE} onClick={onRemove}>
              ยืนยันลบ
            </button>
            <button type="button" className={BTN_OUTLINE} onClick={onCancelRemove}>
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {open && (
        <div className="mt-3 space-y-5">
          <Chips id={id("kind")} legend="ประเภทงาน" options={KIND_OPTIONS} value={d.kind as (typeof UI_KINDS)[number] | ""} onChange={(kind) => onChange({ kind })} error={err("kind")} />
          <Chips id={id("metal")} legend="โลหะ" options={METAL_OPTIONS} value={d.metal} onChange={(metal) => onChange({ metal })} error={err("metal")} columns />
          <TextField id={id("qty")} label={earring ? "จำนวน (คู่)" : "จำนวน (ชิ้น)"} inputMode="numeric" autoComplete="off" value={d.qty} onValue={(qty) => onChange({ qty })} error={err("qty")} />
          <div>
            <TextField
              id={id("weight")}
              label={earring ? "น้ำหนักต่อข้าง (กรัม)" : "น้ำหนักต่อชิ้น (กรัม)"}
              inputMode="decimal"
              autoComplete="off"
              disabled={d.unknownWeight}
              value={d.weight}
              onValue={(weight) => onChange({ weight })}
              error={err("weight")}
            />
            {d.kind === "แหวน" && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2">
                <p className={HELP}>{RING_WEIGHT_HINT}</p>
                <button type="button" className={BTN_TEXT} onClick={() => onChange({ weight: RING_WEIGHT_G, unknownWeight: false })}>
                  {RING_WEIGHT_CTA}
                </button>
              </div>
            )}
            <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
              <input
                type="checkbox"
                className="h-5 w-5 flex-none accent-[#A2191D]"
                checked={d.unknownWeight}
                onChange={(e) => onChange(e.target.checked ? { unknownWeight: true, weight: "" } : { unknownWeight: false })}
              />
              ไม่ทราบน้ำหนัก
            </label>
          </div>
          <Chips id={id("polish")} legend="งานขัด" options={POLISH_OPTIONS} value={d.polish} onChange={(polish) => onChange({ polish })} />
          <Chips id={id("plating")} legend="ชุบ" options={PLATING_OPTIONS} value={d.plating} onChange={(plating) => onChange({ plating })} columns />
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold">
            <input type="checkbox" className="h-5 w-5 flex-none accent-[#A2191D]" checked={d.hasGems} onChange={(e) => onChange({ hasGems: e.target.checked })} />
            มีพลอยฝัง
          </label>
        </div>
      )}
    </div>
  );
}

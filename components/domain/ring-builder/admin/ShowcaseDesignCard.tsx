"use client";

// การ์ด 1 แบบของแท็บ "หน้าแบบของ 3J" (ux-ring-builder-d2-admin §3.2) — ควบคุมจาก parent ทั้งหมด (ไม่มี state ของตัวเอง)
// 🔴 ราคาเป็น text numeric (ไม่ใช่ type=number) · ไม่คิด %/ส่วนต่าง — แสดง เก่า→ใหม่ ตามที่พิมพ์ · ชื่อ/ข้อความแสดงผ่าน React (escape) ไม่มี dangerouslySetInnerHTML
import { AlertTriangle, ArrowDown, ArrowUp, ExternalLink } from "lucide-react";
import { RING_BUILDER_SIZES } from "@/lib/ring-builder/config";
import { cpLength } from "@/lib/ring-builder/util";
import { NAME_LIMIT, SHORT_NAME_LIMIT, type DiffField, type DraftRow, type RowErrors } from "@/lib/ring-builder/showcase/admin-form";
import type { ShowcaseAdminDesign } from "@/lib/ring-builder/showcase/admin-types";
import { formatThaiDateTimeBkk } from "@/lib/ring-builder/showcase/admin-audit";
import { fmtThb } from "@/lib/ring-builder/admin-ui";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { Field, RB_FIELD } from "./ui";

const SIZES = Array.from({ length: RING_BUILDER_SIZES.max - RING_BUILDER_SIZES.min + 1 }, (_, i) => RING_BUILDER_SIZES.min + i);

export interface ShowcaseCardProps {
  row: DraftRow;
  /** ค่าที่บันทึกใน DB ตอนโหลด (ไม่ใช่ที่กำลังพิมพ์) */
  saved: ShowcaseAdminDesign;
  position: number;
  total: number;
  errors: RowErrors;
  /** ช่องที่ผู้ใช้แตะแล้ว (blur) — แสดง error เฉพาะช่องที่แตะ */
  touched: ReadonlySet<string>;
  changed: readonly DiffField[];
  temporaryName: boolean;
  conflictNote: string | null;
  disabled: boolean;
  onChange: (patch: Partial<DraftRow>) => void;
  onTouch: (field: string) => void;
  onMove: (dir: "up" | "down") => void;
  onMakeDefault: () => void;
  onRevert: () => void;
  onUseMine: (() => void) | null;
}

const BTN = "inline-flex h-11 w-11 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:cursor-not-allowed disabled:opacity-40";

export function ShowcaseDesignCard(p: ShowcaseCardProps) {
  const { row, saved, errors, changed } = p;
  const id = `sc-${row.key}`;
  const err = (field: keyof RowErrors): string | null => (p.touched.has(`${row.key}.${field}`) ? (errors[field] ?? null) : null);
  const dirty = changed.length > 0;
  const lockAll = p.disabled || !row.known;
  const priceChanged = changed.includes("price");
  const nameCount = cpLength(row.name.trim());
  const shortCount = cpLength(row.shortName.trim());

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`rounded-lg border bg-white p-3 sm:p-4 ${dirty ? "border-l-4 border-primary-600 border-y-zinc-200 border-r-zinc-200" : "border-zinc-200"} ${row.known ? "" : "bg-zinc-50 opacity-80"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-sm font-bold tabular-nums text-zinc-800" aria-label={`ลำดับที่ ${p.position} จาก ${p.total}`}>
          {p.position}
        </span>
        <button type="button" id={`${id}-up`} className={BTN} disabled={lockAll || p.position === 1} onClick={() => p.onMove("up")} aria-label={`เลื่อน ${saved.name} ขึ้น`}>
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" id={`${id}-down`} className={BTN} disabled={lockAll || p.position === p.total} onClick={() => p.onMove("down")} aria-label={`เลื่อน ${saved.name} ลง`}>
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </button>
        <h3 id={`${id}-title`} className="min-w-0 flex-1 break-words text-base font-bold text-zinc-900">
          {saved.name}
        </h3>
        {dirty && <span className="rounded bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-800">แก้แล้ว · ยังไม่บันทึก</span>}
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={row.enabled}
            aria-label={`เปิดให้ลูกค้าเห็น ${saved.name}`}
            disabled={lockAll}
            onClick={() => p.onChange({ enabled: !row.enabled })}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${row.enabled ? "border-green-700 bg-green-700" : "border-zinc-400 bg-zinc-300"}`}
          >
            <span aria-hidden="true" className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${row.enabled ? "translate-x-6" : "translate-x-1"}`} />
          </button>
          <span className={`text-sm font-semibold ${row.enabled ? "text-green-800" : "text-zinc-600"}`}>{row.enabled ? "เปิด · ลูกค้าเห็น" : "ปิด · ลูกค้าไม่เห็น"}</span>
        </div>
      </div>

      {!row.known && <p className="mt-2 rounded-md border border-zinc-200 bg-zinc-100 p-2 text-xs text-zinc-700">ยังไม่มีในเวอร์ชันนี้ — แก้ไม่ได้ (ระบบส่งค่าเดิมกลับตอนบันทึก)</p>}
      {p.temporaryName && (
        <p className="mt-2 inline-flex items-center gap-1 rounded-md bg-[#FFF1D6] px-2 py-1 text-xs font-semibold text-[#7A4B00]">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          ชื่อชั่วคราว · ยังไม่ยืนยัน — ลูกค้าเห็นชื่อนี้อยู่
        </p>
      )}
      {p.conflictNote && (
        <div role="status" className="mt-2 flex flex-wrap items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
          <span>{p.conflictNote}</span>
          {p.onUseMine && (
            <button type="button" onClick={p.onUseMine} className="min-h-11 rounded px-2 font-semibold underline">
              ใช้ค่าของฉัน
            </button>
          )}
        </div>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="ชื่อเต็ม" error={err("name")} hint={`${nameCount}/${NAME_LIMIT}`} className="sm:col-span-1 lg:col-span-2">
          {(f) => <input {...f} type="text" autoComplete="off" className={RB_FIELD} value={row.name} disabled={lockAll} onChange={(e) => p.onChange({ name: e.target.value })} onBlur={() => p.onTouch(`${row.key}.name`)} />}
        </Field>
        <Field label="ชื่อสั้น" error={err("shortName")} hint={`ใช้บนปุ่ม/การ์ดเล็ก · ${shortCount}/${SHORT_NAME_LIMIT}`} className="lg:col-span-2">
          {(f) => <input {...f} type="text" autoComplete="off" className={RB_FIELD} value={row.shortName} disabled={lockAll} onChange={(e) => p.onChange({ shortName: e.target.value })} onBlur={() => p.onTouch(`${row.key}.shortName`)} />}
        </Field>

        <Field label="ราคา (บาท)" error={err("price")} className="lg:col-span-1">
          {(f) => (
            <div className="flex items-center gap-1">
              <span aria-hidden="true" className="text-base font-semibold text-zinc-700">฿</span>
              <input {...f} type="text" inputMode="numeric" autoComplete="off" className={`${RB_FIELD} tabular-nums`} value={row.price} disabled={lockAll} onChange={(e) => p.onChange({ price: e.target.value })} onBlur={() => p.onTouch(`${row.key}.price`)} />
            </div>
          )}
        </Field>
        <div className="flex flex-col justify-end gap-1 text-xs text-zinc-600 lg:col-span-1">
          <span>ราคาที่บันทึกไว้ (หน้าลูกค้าเห็นภายใน 1 นาที): <span className="font-semibold tabular-nums text-zinc-800">{fmtThb(saved.priceThb)}</span></span>
          {priceChanged && (
            <span className="inline-flex items-center gap-1 rounded bg-[#FFF1D6] px-1.5 py-0.5 font-semibold text-[#7A4B00]">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              แก้แล้ว: {fmtThb(saved.priceThb)} → {/^[0-9,]+$/.test(row.price) && row.price !== "" ? `฿${row.price}` : `"${row.price}"`}
            </span>
          )}
        </div>

        <Field label="ไซซ์ต่ำสุด" error={err("sizeMin")}>
          {(f) => (
            <select {...f} className={RB_FIELD} value={row.sizeMin} disabled={lockAll} onChange={(e) => p.onChange({ sizeMin: Number.parseInt(e.target.value, 10) })} onBlur={() => p.onTouch(`${row.key}.sizeMin`)}>
              {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
        </Field>
        <Field label="ไซซ์สูงสุด" error={err("sizeMax")}>
          {(f) => (
            <select {...f} className={RB_FIELD} value={row.sizeMax} disabled={lockAll} onChange={(e) => { p.onChange({ sizeMax: Number.parseInt(e.target.value, 10) }); p.onTouch(`${row.key}.sizeMax`); }}>
              {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
        </Field>
        <Field label="ระยะทำ (วัน)" error={err("lead")} hint="พรีออเดอร์ — ลูกค้าเห็นเป็น “ทำภายใน n วัน”">
          {(f) => (
            <div className="flex items-center gap-1">
              <input {...f} type="text" inputMode="numeric" autoComplete="off" className={`${RB_FIELD} tabular-nums`} value={row.lead} disabled={lockAll} onChange={(e) => p.onChange({ lead: e.target.value })} onBlur={() => p.onTouch(`${row.key}.lead`)} />
              <span className="text-sm text-zinc-700">วัน</span>
            </div>
          )}
        </Field>
        <div className="flex flex-col justify-end">
          <label className={`inline-flex min-h-11 items-center gap-2 text-sm font-semibold ${row.enabled ? "text-zinc-800" : "text-zinc-500"}`}>
            <input type="radio" name="showcase-default" className="h-5 w-5 accent-primary-600" checked={row.isDefault} disabled={lockAll || !row.enabled} onChange={p.onMakeDefault} />
            ตั้งเป็นแบบเริ่มต้น{!row.enabled && <span className="text-xs font-normal"> (ต้องเปิดก่อน)</span>}
          </label>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {saved.isEnabled && saved.known ? (
          <a href={`${TOOLS_ORIGIN}/ring-builder?r=${encodeURIComponent(row.key)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary-800 underline underline-offset-2">
            ดูหน้าจริง <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">(เปิดแท็บใหม่ · ค่าที่บันทึกแล้ว)</span>
          </a>
        ) : (
          <span className="text-zinc-600">ปิดอยู่ ลูกค้าไม่เห็น</span>
        )}
        {dirty && (
          <button type="button" onClick={p.onRevert} disabled={p.disabled} className="min-h-11 px-1 font-semibold text-zinc-700 underline underline-offset-2 disabled:opacity-50">
            คืนค่าเดิม
          </button>
        )}
      </div>

      <details className="mt-1">
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold text-zinc-700">ประวัติราคา ({saved.priceHistory.length})</summary>
        <ul className="space-y-1 pb-2 pl-1 text-sm text-zinc-700">
          {saved.priceHistory.map((h, i) => (
            <li key={`${h.effectiveFrom}-${i}`} className="tabular-nums">
              <span className="font-semibold">{fmtThb(h.priceThb)}</span> · {i === 0 ? `ตั้งแต่ ${formatThaiDateTimeBkk(h.effectiveFrom)} – ปัจจุบัน` : `ตั้งแต่ ${formatThaiDateTimeBkk(h.effectiveFrom)}${i === saved.priceHistory.length - 1 ? " (ก่อนหน้านั้น)" : ""}`}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

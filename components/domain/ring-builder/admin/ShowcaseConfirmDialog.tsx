"use client";

// Dialog สรุปก่อนบันทึก (ux §3.4) — ราคา เก่า→ใหม่ขึ้นก่อนเสมอ · ติ๊กยืนยันเฉพาะเปลี่ยนแรง (รีเซ็ตทุกครั้งที่เปิด) · ไม่คำนวณ % ใน client
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { fmtThb } from "@/lib/ring-builder/admin-ui";
import { bigPriceChanges, diffSet, sortedRows, type DraftRow } from "@/lib/ring-builder/showcase/admin-form";
import { hasTemporaryName } from "@/lib/ring-builder/showcase/admin-unconfirmed";
import { ErrorLine } from "./ui";

const parseThb = (s: string): number | null => (/^[0-9,]+$/.test(s) ? Number.parseInt(s.replace(/,/g, ""), 10) : null);

export interface ShowcaseConfirmProps {
  open: boolean;
  base: readonly DraftRow[];
  draft: readonly DraftRow[];
  busy: boolean;
  /** ข้อความจาก server รอบก่อน (ไม่ใช่ stale) — แสดงใน dialog */
  serverError: string | null;
  /** server ตอบ big_change_unconfirmed แม้ pre-check ไม่เห็น (เช่น ฐานเปลี่ยน) → บังคับแสดงกล่องติ๊ก */
  forceBig: boolean;
  onBack: () => void;
  onConfirm: (confirmBig: boolean) => void;
}

export function ShowcaseConfirmDialog(p: ShowcaseConfirmProps) {
  return (
    <Modal open={p.open} onClose={() => { if (!p.busy) p.onBack(); }} title="ตรวจก่อนเผยแพร่">
      {/* เปิดใหม่ทุกครั้ง = mount ใหม่ = ติ๊กรีเซ็ต (U4) */}
      {p.open && <Body {...p} />}
    </Modal>
  );
}

function Body({ base, draft, busy, serverError, forceBig, onBack, onConfirm }: ShowcaseConfirmProps) {
  const [checked, setChecked] = useState(false);
  const diff = diffSet(base, draft);
  const rows = sortedRows(draft);
  const big = bigPriceChanges(base, draft);
  const needTick = big.length > 0 || forceBig;
  const nameOf = (k: string) => base.find((r) => r.key === k)?.name ?? k;
  const priceRows = rows.filter((r) => diff.get(r.key)?.includes("price"));
  const turnedOff = rows.filter((r) => diff.get(r.key)?.includes("enabled") && !r.enabled);
  const turnedOn = rows.filter((r) => diff.get(r.key)?.includes("enabled") && r.enabled);
  const oldDefault = base.find((r) => r.isDefault);
  const newDefault = draft.find((r) => r.isDefault);
  const defaultChanged = oldDefault?.key !== newDefault?.key;
  const orderChanged = [...diff.values()].some((f) => f.includes("sort"));
  const others: string[] = [];
  for (const r of rows) {
    const f = diff.get(r.key) ?? [];
    const b = base.find((x) => x.key === r.key);
    if (!b) continue;
    if (f.includes("name")) others.push(`ชื่อ: ${b.name} → ${r.name.trim()}`);
    if (f.includes("shortName")) others.push(`ชื่อสั้น ${b.name}: ${b.shortName} → ${r.shortName.trim()}`);
    if (f.includes("size")) others.push(`ไซซ์ ${r.name.trim()}: ${b.sizeMin}–${b.sizeMax} → ${r.sizeMin}–${r.sizeMax}${r.sizeMin > b.sizeMin || r.sizeMax < b.sizeMax ? " (ช่วงแคบลง — ลูกค้าที่เลือกไซซ์นอกช่วงใหม่ต้องเลือกใหม่)" : ""}`);
    if (f.includes("lead")) others.push(`ระยะทำ ${r.name.trim()}: ${b.lead} → ${r.lead} วัน`);
  }
  const count = [...diff.values()].reduce((n, f) => n + f.length, 0);

  return (
    <div className="space-y-3 text-sm text-zinc-800">
      <h3 className="text-base font-bold text-zinc-900">เปลี่ยน {count} รายการใน {diff.size} แบบ</h3>

      {priceRows.length > 0 && (
        <div>
          <p className="font-semibold">ราคา</p>
          <ul className="mt-1 space-y-1">
            {priceRows.map((r) => {
              const b = base.find((x) => x.key === r.key)!;
              const o = parseThb(b.price), n = parseThb(r.price);
              return (
                <li key={r.key} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words">{b.name}</span>
                  <span className="shrink-0 text-right font-semibold tabular-nums">{o === null ? b.price : fmtThb(o)} → {n === null ? r.price : fmtThb(n)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {needTick && (
        <div className="rounded-md border border-amber-300 bg-[#FFF1D6] p-3 text-[#7A4B00]">
          <p className="flex items-center gap-1 font-semibold"><AlertTriangle className="h-4 w-4" aria-hidden="true" />ราคาเปลี่ยนมากผิดปกติ</p>
          {big.length > 0 ? (
            <ul className="mt-1 space-y-0.5">
              {big.map((c) => <li key={c.key} className="tabular-nums">{nameOf(c.key)}: {fmtThb(c.from)} → {fmtThb(c.to)} (เกิน 2 เท่าหรือต่ำกว่าครึ่งของเดิม)</li>)}
            </ul>
          ) : (
            <p className="mt-1">ระบบตรวจพบว่าราคาบางแบบเปลี่ยนแรงเมื่อเทียบกับค่าล่าสุด — ตรวจราคาทุกแบบด้านบนอีกครั้ง</p>
          )}
          <label className="mt-2 flex min-h-11 items-center gap-2 font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-primary-600" checked={checked} onChange={(e) => setChecked(e.target.checked)} disabled={busy} />
            ฉันตรวจแล้ว ราคาถูกต้อง
          </label>
        </div>
      )}

      {(turnedOn.length > 0 || turnedOff.length > 0 || defaultChanged || orderChanged || others.length > 0) && (
        <div>
          <p className="font-semibold">อื่นๆ</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {turnedOn.map((r) => <li key={`on-${r.key}`}>เปิดแบบ “{r.name.trim()}”{hasTemporaryName(r.key, base.find((b) => b.key === r.key)?.name ?? "") && r.name.trim() === base.find((b) => b.key === r.key)?.name ? " — แบบนี้ยังใช้ชื่อชั่วคราว" : ""}</li>)}
            {turnedOff.map((r) => <li key={`off-${r.key}`}>ปิดแบบ “{base.find((b) => b.key === r.key)?.name}” — ลูกค้าที่เปิดลิงก์แบบนี้จะเห็นแบบเริ่มต้นแทน และไม่เห็นชื่อ/ราคาแบบนี้เลย</li>)}
            {defaultChanged && <li>แบบเริ่มต้น: “{oldDefault?.name}” → “{newDefault?.name.trim()}” (ลิงก์ที่ไม่ระบุแบบ รวมปุ่มจาก quiz จะเปิดแบบใหม่แทน)</li>}
            {orderChanged && <li>ลำดับใหม่: {rows.map((r, i) => `${i + 1}. ${r.name.trim()}`).join(" · ")}</li>}
            {others.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
      )}

      <p className="rounded-md bg-zinc-50 p-2 text-xs text-zinc-700">
        หน้าลูกค้าเปลี่ยนทันทีที่บันทึก (อย่างช้า 1 นาที) · ลูกค้าที่เปิดหน้าค้างไว้เห็นราคาเดิมจนรีโหลด — ถ้าลูกค้าส่ง LINE มาด้วยราคาเดิม ให้ยึดราคาในข้อความที่ลูกค้าส่ง
      </p>

      <ErrorLine message={serverError} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onBack} disabled={busy}>กลับไปแก้</Button>
        <Button type="button" loading={busy} aria-busy={busy} disabled={needTick && !checked} onClick={() => onConfirm(needTick && checked)}>
          {busy ? "กำลังบันทึก…" : "บันทึกและเผยแพร่ทันที"}
        </Button>
      </div>
    </div>
  );
}

"use client";

// OemWebSettingSection — /oem/rates: ขั้นค่ากำเหน็จต่อกรัม (เงิน 925) ของหน้าเว็บ + สวิตช์แสดงราคา (oem_setting_set_web)
// ฟอร์มแยกจาก OemPolicySection เพราะคนละ RPC · โหลดไม่สำเร็จ = ไม่ให้บันทึก (กันทับค่าจริงด้วยค่าว่าง)
// 🔴 ไม่มีตัวเลขตั้งต้น/ตัวอย่างในโค้ด — ค่าจริงเจ้าของกรอกเอง

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { saveOemWebSetting } from "@/lib/actions/oem-requests";
import { OEM_WEB_TIERS_MAX, type OemWebSetting } from "@/lib/oem-estimate/admin-types";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/ErrorState";
import { useToast } from "@/components/ui/Toast";

const inputCls = "min-h-11 w-full min-w-0 rounded-md border border-zinc-300 px-2.5 text-sm tabular-nums text-zinc-900";

type Props = { setting: OemWebSetting | null; loadError: string | null };

// โหลดพังแล้วกด "ลองใหม่" (router.refresh เก็บ client state ไว้) ต้อง mount ใหม่ — ไม่งั้นฟอร์มว่างจะทับค่าจริงตอนบันทึก
export function OemWebSettingSection(props: Props) {
  return <WebSettingForm key={props.setting ? "loaded" : "failed"} {...props} />;
}

function WebSettingForm({ setting, loadError }: Props) {
  const router = useRouter();
  const toast = useToast();
  const initial = (setting?.tiers ?? []).map((t, i) => ({ key: i, minQty: String(t.minQty), rate: String(t.makingThbPerGram) }));
  const nextKey = useRef(initial.length + 1);
  const [rows, setRows] = useState(initial.length ? initial : [{ key: 0, minQty: "", rate: "" }]);
  const [enabled, setEnabled] = useState(setting?.webPriceEnabled ?? false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const change = (key: number, patch: { minQty?: string; rate?: string }) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const tiers: OemWebSetting["tiers"] = [];
    for (const [i, row] of rows.entries()) {
      const minQty = Number(row.minQty.trim());
      const rate = Number(row.rate.trim());
      if (!/^\d+$/.test(row.minQty.trim()) || minQty <= 0) return setError(`ขั้นที่ ${i + 1}: จำนวนชิ้นต้องเป็นจำนวนเต็มมากกว่า 0`);
      if (!/^\d+(\.\d{1,2})?$/.test(row.rate.trim()) || rate <= 0) return setError(`ขั้นที่ ${i + 1}: ค่ากำเหน็จต้องมากกว่า 0 (ทศนิยมไม่เกิน 2 ตำแหน่ง)`);
      if (i > 0 && minQty <= tiers[i - 1].minQty) return setError(`ขั้นที่ ${i + 1}: จำนวนชิ้นต้องมากกว่าขั้นก่อนหน้า`);
      tiers.push({ minQty, makingThbPerGram: rate });
    }
    startTransition(async () => {
      const result = await saveOemWebSetting({ tiers, webPriceEnabled: enabled });
      if (!result.ok) {
        setError(result.error);
        toast.push(result.error, "error");
        return;
      }
      toast.push("บันทึกการตั้งค่าหน้าเว็บแล้ว");
      router.refresh();
    });
  }

  return (
    <section aria-labelledby="oem-web-heading" className="rounded-lg border border-zinc-200 bg-white p-3.5 shadow-sm">
      <h2 id="oem-web-heading" className="text-sm font-bold text-zinc-800">
        หน้าเว็บประเมินราคา (ลูกค้าเห็น)
      </h2>
      {!setting ? (
        <div className="mt-3">
          <ErrorBanner message={loadError ?? "โหลดการตั้งค่าราคาหน้าเว็บไม่สำเร็จ"} onRetry={() => router.refresh()} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-3">
          <p className="text-xs text-zinc-500">ค่ากำเหน็จต่อกรัมของเงิน 925 แยกตามจำนวนชิ้นต่อแบบ (1-{OEM_WEB_TIERS_MAX} ขั้น เรียงจากน้อยไปมาก)</p>
          <ul className="max-w-md space-y-2">
            {rows.map((row, i) => (
              <li key={row.key} className="flex items-end gap-2">
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold text-zinc-600">
                  ตั้งแต่กี่ชิ้น (ขั้นที่ {i + 1})
                  <input type="text" inputMode="numeric" value={row.minQty} onChange={(e) => change(row.key, { minQty: e.target.value })} className={inputCls} />
                </label>
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold text-zinc-600">
                  กำเหน็จ บาท/กรัม (ขั้นที่ {i + 1})
                  <input type="text" inputMode="decimal" value={row.rate} onChange={(e) => change(row.key, { rate: e.target.value })} className={inputCls} />
                </label>
                <Button type="button" variant="ghost" size="md" disabled={rows.length === 1} aria-label={`ลบขั้นที่ ${i + 1}`} onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}>
                  ลบ
                </Button>
              </li>
            ))}
          </ul>
          {rows.length < OEM_WEB_TIERS_MAX && (
            <Button type="button" variant="secondary" size="sm" onClick={() => setRows((prev) => [...prev, { key: nextKey.current++, minQty: "", rate: "" }])}>
              เพิ่มขั้น
            </Button>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-zinc-800">
            <input type="checkbox" role="switch" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-5 w-5 accent-primary-600" />
            เปิดแสดงราคาบนเว็บ
          </label>
          <p className="text-xs text-zinc-500">
            ปิดอยู่ = ลูกค้ายังส่งคำขอได้ แต่ไม่เห็นตัวเลขราคา · นโยบายเปิดราคาเดิมห้ามแสดงราคา OEM ในที่สาธารณะ เปิดเมื่อเจ้าของยืนยันข้อยกเว้นแล้วเท่านั้น
          </p>
          {error && (
            <p role="alert" className="text-xs text-red-600">
              {error}
            </p>
          )}
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={pending}>
              บันทึกการตั้งค่าหน้าเว็บ
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

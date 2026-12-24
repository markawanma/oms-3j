"use client";

// QuoteCalculatorClient — /oem/quote (T5v2). Left: N job items, each
// collapsible (QuoteJobItemCard). Right: whole-quote summary + discount +
// save actions (QuoteResultPanel). This file owns form/orchestration state
// only — every displayed price/margin number comes from
// analytics.oem_price_calc via calcPrices()/saveQuote(); no arithmetic here
// (QuoteResultPanel's aggregate preview sums already-computed numbers only,
// see lib/oem/quoteForm.ts).
//
// SKU picker (T-next): page.tsx loads products with
// getOemProducts() and they are handed down to every QuoteJobItemCard. Selecting a
// SKU only sets productId/skuSnapshot/productNameSnapshot on that item's
// JobForm — it is deliberately excluded from buildJobInput()'s
// OemPriceCalcInput (see quoteForm.ts), so changing/clearing a SKU never
// touches itemSnapshots and therefore never re-triggers the debounced
// calcPrices() call below.

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { calcPrices, saveQuote } from "@/lib/actions/oem";
import { formatTHB } from "@/lib/format";
import type { SkuPrefixRow } from "@/lib/catalog/sku-prefix";
import type { OemPriceCalcResult, OemProductOption, OemSettingData, SaveQuoteInput } from "@/lib/oem/types";
import { OEM_BAR_SIZE_LABEL_TH } from "@/lib/oem/types";
import { roundTo } from "@/lib/oem/display";
import type { JobForm } from "@/lib/oem/quoteForm";
import {
  OEM_DEFAULT_PURITY,
  applyProductSelection,
  barSizeForSku,
  buildJobInput,
  createJobForm,
  enterProductMode,
  jobHasBarOverride,
  shouldAutoSwitchToProduct,
} from "@/lib/oem/quoteForm";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { QuoteJobItemCard } from "./QuoteJobItemCard";
import { QuoteResultPanel } from "./QuoteResultPanel";

/** เปิดจากคำขอหน้าเว็บ (/oem/quote?request=) — ค่าตั้งต้นของฟอร์ม + action ผูกใบกับคำขอ (ส่งเป็น prop จาก page.tsx) */
export interface QuoteRequestPrefill {
  requestId: string;
  customerName: string;
  customerContact: string;
  jobs: JobForm[];
  linkQuote: (requestId: string, quoteId: string) => Promise<{ ok: boolean }>;
}

function genKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);
}

interface ItemState {
  key: string;
  job: JobForm;
  collapsed: boolean;
  calc: OemPriceCalcResult | null;
  calcLoading: boolean;
  calcError: string | null;
}

const inputCls = "min-h-11 w-full rounded-md border border-zinc-300 px-2.5 text-sm text-zinc-900";
const labelCls = "flex flex-col gap-1 text-xs font-semibold text-zinc-600";

export function QuoteCalculatorClient({
  setting,
  initialProducts = [],
  productsError = null,
  prefixes = [],
  prefixesError = null,
  request,
}: {
  setting: OemSettingData;
  initialProducts?: OemProductOption[];
  productsError?: string | null;
  prefixes?: SkuPrefixRow[];
  prefixesError?: string | null;
  request?: QuoteRequestPrefill;
}) {
  const router = useRouter();
  const toast = useToast();

  const defaultMarginPct = roundTo(setting.marginTargetPct * 100, 2);

  const [customerName, setCustomerName] = useState(request?.customerName ?? "");
  const [customerContact, setCustomerContact] = useState(request?.customerContact ?? "");
  const [items, setItems] = useState<ItemState[]>(() =>
    (request?.jobs.length ? request.jobs : [createJobForm(defaultMarginPct)]).map((job) => ({
      key: genKey(),
      job,
      collapsed: false,
      calc: null,
      calcLoading: false,
      calcError: null,
    }))
  );
  const [discountThb, setDiscountThb] = useState("0");
  const [discountReason, setDiscountReason] = useState("");
  const [approvalNote, setApprovalNote] = useState("");
  // 0163: วันยืนราคาของใบที่มีราคาพิเศษ (YYYY-MM-DD) — ระดับใบ ไม่ใช่ระดับรายการ
  const [barValidUntil, setBarValidUntil] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [quoteId, setQuoteId] = useState<string | null>(null);
  const [savingDraft, startDraft] = useTransition();
  const [savingQuote, startQuote] = useTransition();
  // 0203: DB ปฏิเสธเพราะราคาเปลี่ยน -> บวกเลขนี้เพื่อให้ effect คำนวณใหม่ทั้งที่ input เดิม
  const [priceRefresh, setPriceRefresh] = useState(0);

  // โหลดมาจาก page.tsx พร้อมหน้า — state เพราะ SKU ที่สร้างใหม่กลางคันถูกเติมเข้ารายการ (updateItemSku)
  const [products, setProducts] = useState<OemProductOption[]>(initialProducts);

  function addItem() {
    setItems((prev) => [
      ...prev,
      { key: genKey(), job: createJobForm(defaultMarginPct), collapsed: false, calc: null, calcLoading: false, calcError: null },
    ]);
    setQuoteId(null);
  }

  function removeItem(key: string) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((it) => it.key !== key)));
    setQuoteId(null);
  }

  function toggleCollapse(key: string) {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, collapsed: !it.collapsed } : it)));
  }

  function updateItemField<K extends keyof JobForm>(key: string, field: K, value: JobForm[K]) {
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        // 0166: เปลี่ยนเป็น "สินค้า/บริการ" — ถ้ามี SKU ผูกอยู่ ใช้ราคาแคตตาล็อกเป็นราคาตั้งต้น (ช่องราคาว่างเท่านั้น)
        if (field === "metal" && value === "product") return { ...it, job: enterProductMode(it.job, products) };
        const nextJob = { ...it.job, [field]: value };
        if (field === "metal") nextJob.purity = OEM_DEFAULT_PURITY[value as JobForm["metal"]];
        return { ...it, job: nextJob };
      })
    );
    setQuoteId(null); // editing any item starts a fresh (unsaved) quote
  }

  /** Sets/clears an item's SKU label atomically (all 3 fields in one
   * update) — separate from updateItemField() so a selection never fires 3
   * separate setState calls for fields that never feed buildJobInput().
   *
   * 0078: also the ONE deliberate auto-switch in this form — picking a
   * เงินแท่ง SKU (see barSizeForSku's mapping table) sets metal='silver999'
   * + the matching barSize. Never silent: the toast below says out loud
   * what changed and that it's still editable — "S-1A" and any unknown SKU
   * are simply absent from the table, so they fall through untouched. */
  function updateItemSku(key: string, product: OemProductOption | null) {
    const barSize = barSizeForSku(product?.sku);
    // 0166: เลือก SKU ที่ไม่ใช่แท่งบนรายการที่ยังไม่ได้กรอกงานผลิต → สลับเป็น "สินค้า/บริการ" + ราคาตั้งต้นจากแคตตาล็อก
    // (รายการที่กรอกงานผลิตไปแล้ว SKU ยังเป็น label เหมือนเดิม — ไม่ทำลายงานที่กรอกค้าง) · ไม่เขียนกลับ catalog
    const current = items.find((x) => x.key === key)?.job;
    const switchToProduct = !barSize && product != null && current != null && shouldAutoSwitchToProduct(current);
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        const base: JobForm = switchToProduct ? { ...it.job, metal: "product", purity: OEM_DEFAULT_PURITY.product } : it.job;
        const job: JobForm = applyProductSelection(base, product);
        if (barSize) {
          job.metal = "silver999";
          job.barSize = barSize;
        }
        return { ...it, job };
      })
    );
    // CreateSkuDialog also routes through here (onCreated -> onSelectSku) —
    // a SKU minted mid-session isn't in the once-fetched `products` list yet,
    // so without this the picker "loses" it the moment the dialog closes
    // (X un-selects, and re-opening the picker can't find it until a full
    // page refresh re-runs getOemProducts). Dedupe by productId since this
    // also runs for ordinary picker selections, where the product is already
    // in the list.
    if (product) {
      setProducts((prev) => (prev.some((p) => p.productId === product.productId) ? prev : [...prev, product]));
    }
    if (barSize && product) {
      toast.push(
        `สลับเป็นโหมด "เงินแท่ง 99.99% ขนาด ${OEM_BAR_SIZE_LABEL_TH[barSize]}" ให้อัตโนมัติจาก SKU ${product.sku} — แก้ไขเองได้ที่การ์ดรายการนี้`
      );
      setQuoteId(null); // auto-switch changes the priced input — same as any other field edit
    } else if (switchToProduct && product) {
      toast.push(
        `สลับเป็นรายการ "สินค้า/บริการ" ให้อัตโนมัติจาก SKU ${product.sku} — ราคาตั้งต้นจากแคตตาล็อก แก้ราคาได้ที่การ์ดรายการนี้ (ไม่เขียนกลับแคตตาล็อก)`
      );
      setQuoteId(null);
    }
  }

  // Snapshot of {key, input} per item, recomputed whenever any job field
  // changes — keyed (not index-based) so an add/remove mid-debounce can't
  // misalign a stale result onto the wrong item.
  const itemSnapshots = useMemo(() => items.map((it) => ({ key: it.key, input: buildJobInput(it.job) })), [items]);
  const allInputsValid = itemSnapshots.every((s) => s.input != null);

  // Debounced live preview — 300ms. Every change cancels the previous timer AND
  // drops any response still in flight, so an older price can never land on
  // newer input. All valid items go in one request.
  useEffect(() => {
    const withInput = itemSnapshots.filter((s) => s.input != null);
    if (withInput.length === 0) {
      setItems((prev) => prev.map((it) => ({ ...it, calc: null, calcLoading: false, calcError: null })));
      return;
    }

    setItems((prev) =>
      prev.map((it) => {
        const snap = itemSnapshots.find((s) => s.key === it.key);
        return snap?.input ? { ...it, calcLoading: true } : { ...it, calc: null, calcLoading: false, calcError: null };
      })
    );

    let cancelled = false;
    const timer = setTimeout(async () => {
      const failed = (error: string) => ({ ok: false as const, error });
      let batch: Awaited<ReturnType<typeof calcPrices>>;
      try {
        batch = await calcPrices(withInput.map((s) => s.input!));
      } catch {
        batch = failed("คำนวณราคาไม่สำเร็จ — ตรวจการเชื่อมต่อแล้วลองใหม่อีกครั้ง");
      }
      if (cancelled) return;
      setItems((prev) =>
        prev.map((it) => {
          const idx = withInput.findIndex((s) => s.key === it.key);
          if (idx < 0) return it; // this item had no valid input — already cleared above
          const result = batch.ok ? batch.data[idx] : failed(batch.error);
          if (!result.ok) return { ...it, calc: null, calcLoading: false, calcError: result.error };
          return { ...it, calc: result.data, calcLoading: false, calcError: null };
        })
      );
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(itemSnapshots), priceRefresh]);

  function buildPayloadItems(): SaveQuoteInput["items"] | null {
    const payload: SaveQuoteInput["items"] = [];
    for (const snap of itemSnapshots) {
      if (!snap.input) return null;
      const it = items.find((x) => x.key === snap.key);
      payload.push({
        input: snap.input,
        productId: it?.job.productId ?? null,
        skuSnapshot: it?.job.skuSnapshot ?? null,
        productNameSnapshot: it?.job.productNameSnapshot ?? null,
      });
    }
    return payload;
  }

  // 0163: ส่งวันก็ต่อเมื่อมีรายการราคาพิเศษจริง — DB ปฏิเสธ "ส่งวันแต่ไม่มี override"
  // (วันค้างใน state หลังผู้ใช้ล้างราคาพิเศษ ต้องไม่หลุดไปกับ payload)
  function barValidUntilPayload(): string | null {
    return items.some((it) => jobHasBarOverride(it.job)) && barValidUntil ? barValidUntil : null;
  }

  // ผูกไม่สำเร็จ = เตือนเท่านั้น (ใบบันทึกแล้ว ห้ามรายงานว่าบันทึกไม่สำเร็จ)
  async function linkRequest(savedQuoteId: string) {
    if (!request) return;
    let linked = false;
    try {
      linked = (await request.linkQuote(request.requestId, savedQuoteId)).ok;
    } catch {
      linked = false;
    }
    if (!linked) toast.push("บันทึกใบแล้ว แต่ผูกกับคำขอจากเว็บไม่สำเร็จ", "error");
  }

  function handleSaveDraft() {
    const payloadItems = buildPayloadItems();
    if (!payloadItems) return;
    setSaveError(null);
    startDraft(async () => {
      const result = await saveQuote({
        items: payloadItems,
        quoteId,
        status: "draft",
        customerName: customerName.trim() || null,
        customerContact: customerContact.trim() || null,
        discountThb: Number(discountThb) || 0,
        discountReason: discountReason.trim() || null,
        barValidUntil: barValidUntilPayload(),
      });
      if (!result.ok) {
        setSaveError(result.error);
        toast.push(result.error, "error");
        return;
      }
      setQuoteId(result.data.quoteId);
      toast.push("บันทึกร่างแล้ว");
      await linkRequest(result.data.quoteId);
      router.refresh();
    });
  }

  function handleIssueQuote(shownTotal: number) {
    const payloadItems = buildPayloadItems();
    if (!payloadItems) return;
    setSaveError(null);
    startQuote(async () => {
      const result = await saveQuote({
        items: payloadItems,
        quoteId,
        status: "quoted",
        approvalNote: approvalNote.trim() || null,
        customerName: customerName.trim() || null,
        customerContact: customerContact.trim() || null,
        discountThb: Number(discountThb) || 0,
        discountReason: discountReason.trim() || null,
        barValidUntil: barValidUntilPayload(),
        expectedTotal: shownTotal,
      });
      if (!result.ok) {
        // ด่านเดิมของ DB (22023) อาจติดเพราะราคาเปลี่ยนได้เหมือนกัน — คำนวณใหม่ทุกครั้งให้จอ (และช่องเหตุผล) ตรงกับราคาล่าสุด
        setPriceRefresh((n) => n + 1);
        const message =
          "priceChanged" in result
            ? `${result.error} — เดิมแสดง ${formatTHB(shownTotal)} ตรวจยอดใหม่แล้วกด "ออกใบเสนอราคา" อีกครั้ง`
            : result.error;
        setSaveError(message);
        toast.push(message, "error");
        return;
      }
      toast.push("ออกใบเสนอราคาแล้ว");
      await linkRequest(result.data.quoteId);
      router.push(`/oem/quotes/${result.data.quoteId}`);
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-zinc-900">คิดราคางาน OEM</h1>
        <p className="mt-0.5 text-sm text-zinc-500">ราคาคำนวณสดจากต้นทุนที่กรอกไว้ที่หน้า &quot;ต้นทุน&quot; — ใส่ได้หลายรายการต่อ 1 ใบเสนอราคา</p>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_380px] md:items-start">
        {/* left: customer + N job items */}
        <div className="space-y-4">
          <section className="rounded-lg border border-zinc-200 bg-white p-3.5 shadow-sm">
            <h2 className="text-sm font-bold text-zinc-800">ลูกค้า</h2>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className={labelCls}>
                ชื่อลูกค้า
                <input type="text" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={inputCls} placeholder="เช่น ร้าน ABC" />
              </label>
              <label className={labelCls}>
                ช่องทางติดต่อ
                <input type="text" value={customerContact} onChange={(e) => setCustomerContact(e.target.value)} className={inputCls} placeholder="เบอร์โทร / LINE" />
              </label>
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-800">รายการงาน ({items.length})</h2>
              <Button type="button" variant="secondary" size="sm" onClick={addItem}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                เพิ่มรายการ
              </Button>
            </div>

            <div className="space-y-2.5">
              {items.map((it, idx) => (
                <QuoteJobItemCard
                  key={it.key}
                  index={idx}
                  job={it.job}
                  collapsed={it.collapsed}
                  canRemove={items.length > 1}
                  calc={it.calc}
                  calcLoading={it.calcLoading}
                  calcError={it.calcError}
                  products={products}
                  productsLoading={false}
                  productsError={productsError}
                  prefixes={prefixes}
                  prefixesLoading={false}
                  prefixesError={prefixesError}
                  onChange={(field, value) => updateItemField(it.key, field, value)}
                  onSelectSku={(product) => updateItemSku(it.key, product)}
                  onRemove={() => removeItem(it.key)}
                  onToggleCollapse={() => toggleCollapse(it.key)}
                />
              ))}
            </div>
          </section>
        </div>

        {/* right: whole-quote result (desktop sticky, mobile stacked below) */}
        <div className="md:sticky md:top-[7.5rem]">
          <QuoteResultPanel
            items={items.map((it) => ({ key: it.key, job: it.job, calc: it.calc, calcLoading: it.calcLoading, calcError: it.calcError }))}
            setting={setting}
            allInputsValid={allInputsValid}
            discountThb={discountThb}
            onDiscountThbChange={setDiscountThb}
            discountReason={discountReason}
            onDiscountReasonChange={setDiscountReason}
            approvalNote={approvalNote}
            onApprovalNoteChange={setApprovalNote}
            barValidUntil={barValidUntil}
            onBarValidUntilChange={setBarValidUntil}
            onSaveDraft={handleSaveDraft}
            onIssueQuote={handleIssueQuote}
            savingDraft={savingDraft}
            savingQuote={savingQuote}
            saveError={saveError}
          />
        </div>
      </div>
    </div>
  );
}

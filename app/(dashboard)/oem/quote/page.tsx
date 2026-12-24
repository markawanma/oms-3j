import { Lock } from "lucide-react";
import { getOemProducts, getOemSetting } from "@/lib/actions/oem";
import { listSkuPrefixes } from "@/lib/actions/catalog-sku";
import { getEffectiveRole } from "@/lib/auth/role";
import { isOwnerOrAdmin } from "@/lib/auth/owner-admin";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { QuoteCalculatorClient, type QuoteRequestPrefill } from "@/components/domain/oem/QuoteCalculatorClient";
import { OemRequestBanner } from "@/components/domain/oem/OemRequestBanner";
import { getOemRequestPrefill, linkOemRequestQuote } from "@/lib/actions/oem-requests";
import { jobFormFromRequest } from "@/lib/oem/requestPrefill";
import { roundTo } from "@/lib/oem/display";

export const dynamic = "force-dynamic";

// /oem/quote — OEM price calculator (T5). Owner/admin only, same reasoning
// as /oem/rates (cost/margin breakdown is shown live on this page).
export default async function OemQuotePage({ searchParams }: { searchParams: Promise<{ request?: string | string[] }> }) {
  if (!isOwnerOrAdmin(await getEffectiveRole())) {
    return (
      <EmptyState
        icon={Lock}
        title="หน้านี้จำกัดสิทธิ์"
        description="เฉพาะเจ้าของร้าน/แอดมินเท่านั้นที่คิดราคางาน OEM ได้"
      />
    );
  }

  let settingResult, productsResult, prefixesResult;
  try {
    [settingResult, productsResult, prefixesResult] = await Promise.all([getOemSetting(), getOemProducts(), listSkuPrefixes()]);
  } catch (err) {
    return <ErrorState message={err instanceof Error ? err.message : "เกิดข้อผิดพลาดที่ไม่คาดคิด"} />;
  }
  if (!settingResult.ok) return <ErrorState message={settingResult.error} />;

  // ?request= : เติมฟอร์มจากคำขอหน้าเว็บ · เปิดไม่สำเร็จ = ฟอร์มเปล่า + แถบบอกเหตุ
  const requestParam = (await searchParams).request;
  let prefill: QuoteRequestPrefill | undefined;
  let banner = null;
  if (typeof requestParam === "string" && requestParam) {
    const result = await getOemRequestPrefill(requestParam);
    if (result.ok) {
      const { request, inputs } = result.data;
      const defaultMarginPct = roundTo(settingResult.data.marginTargetPct * 100, 2);
      prefill = {
        requestId: request.id,
        customerName: request.name,
        customerContact: [request.phone, request.lineId].filter(Boolean).join(" / "),
        jobs: inputs.map((input, i) => jobFormFromRequest(input, request.items[i], defaultMarginPct)),
        linkQuote: linkOemRequestQuote,
      };
      banner = <OemRequestBanner request={request} />;
    } else {
      banner = (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {result.error} — ฟอร์มด้านล่างเป็นฟอร์มเปล่า
        </p>
      );
    }
  }

  // SKU/prefix โหลดไม่ได้ = คิดราคาต่อได้ ช่องเลือก SKU แสดง error เอง
  const calculator = (
    <QuoteCalculatorClient
      // เปลี่ยนคำขอ (หรือกลับหน้าเปล่า) ต้องเริ่ม state ใหม่
      // ผูกกับ URL ไม่ใช่ผลโหลด: refresh หลังบันทึกที่อ่านคำขอไม่ได้ชั่วคราว ต้องไม่ล้างฟอร์ม
      key={typeof requestParam === "string" && requestParam ? requestParam : "new"}
      request={prefill}
      setting={settingResult.data}
      initialProducts={productsResult.ok ? productsResult.data : []}
      productsError={productsResult.ok ? null : productsResult.error}
      prefixes={prefixesResult.ok ? prefixesResult.data : []}
      prefixesError={prefixesResult.ok ? null : prefixesResult.error}
    />
  );
  return (
    <div className="space-y-4">
      {banner}
      {calculator}
    </div>
  );
}

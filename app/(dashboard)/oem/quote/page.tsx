import { Lock } from "lucide-react";
import { getOemProducts, getOemSetting } from "@/lib/actions/oem";
import { listSkuPrefixes } from "@/lib/actions/catalog-sku";
import { getEffectiveRole } from "@/lib/auth/role";
import { isOwnerOrAdmin } from "@/lib/auth/owner-admin";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { QuoteCalculatorClient } from "@/components/domain/oem/QuoteCalculatorClient";

export const dynamic = "force-dynamic";

// /oem/quote — OEM price calculator (T5). Owner/admin only, same reasoning
// as /oem/rates (cost/margin breakdown is shown live on this page).
export default async function OemQuotePage() {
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

  // SKU/prefix โหลดไม่ได้ = คิดราคาต่อได้ ช่องเลือก SKU แสดง error เอง
  return (
    <QuoteCalculatorClient
      setting={settingResult.data}
      initialProducts={productsResult.ok ? productsResult.data : []}
      productsError={productsResult.ok ? null : productsResult.error}
      prefixes={prefixesResult.ok ? prefixesResult.data : []}
      prefixesError={prefixesResult.ok ? null : prefixesResult.error}
    />
  );
}

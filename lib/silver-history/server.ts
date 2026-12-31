// lib/silver-history/server.ts — อ่านราคาเงินแท่งย้อนหลังสำหรับหน้าสาธารณะ /silver-history (server-only · อ่านอย่างเดียว)
// 🔴 หน้านี้สาธารณะ: ระบุคอลัมน์ทีละตัว ห้าม select("*") · ห้ามดึงราคารับซื้อ · ห้าม import lib/actions หรือ "use server"
import "server-only";
import { unstable_cache } from "next/cache";
import { getDevShopId } from "@/lib/dev/context";
import { getServiceClient } from "@/lib/supabase/server";
import { firstDay, SIZES, toHistoryRow, type HistoryRow } from "./sizes";

const COLUMNS = ["as_of_date", ...SIZES.map((s) => s.column)].join(",");

async function load(since: string): Promise<HistoryRow[]> {
  const { data, error } = await getServiceClient()
    .schema("analytics")
    .from("silver_price_daily")
    .select(COLUMNS)
    .eq("shop_id", getDevShopId())
    .gte("as_of_date", since)
    .order("as_of_date", { ascending: true })
    .limit(120)
    .abortSignal(AbortSignal.timeout(5000));
  // throw เพื่อไม่ให้ผลที่พังถูกแคช
  if (error) throw new Error("silver history read failed");
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(toHistoryRow).filter((r): r is HistoryRow => r !== null);
}

const cached = unstable_cache(load, ["silver-history-v1"], { revalidate: 900 });

/** null = อ่านไม่ได้ (หน้าจอแสดงข้อความแทน ไม่ใช่กราฟว่าง) */
export async function readSilverHistory(now = new Date()): Promise<HistoryRow[] | null> {
  try {
    return await cached(firstDay(now));
  } catch {
    console.error("[silver-history] read failed");
    return null;
  }
}

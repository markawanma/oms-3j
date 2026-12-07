// lib/ring-builder/showcase/admin-server.ts — ฝั่ง server ของแท็บ "หน้าแบบของ 3J" (D2 P3) · ไม่ใช่ "use server" (ไม่เป็น endpoint)
//  - toShowcasePayload(): payload ดิบจาก RPC → ShowcaseAdminPayload · แปลง actor uuid → ป้ายผู้บันทึก (ไม่ส่ง uuid ไป client)
//  - checkSaveInput(): รูปร่าง input ก่อนถึง DB (ชนิด/จำนวน/key) · ค่าในช่วงไหนเป็นหน้าที่ DB
// 🔴 ห้าม log ค่า/ข้อผิดพลาดทั้งก้อน (PII) · ห้าม re-export ฟังก์ชัน revalidate ของ catalog ไปไฟล์ "use server"
import "server-only";
import { getServiceClient } from "@/lib/supabase/server";
import { cpLength, isInt, isObj } from "../util";
import { isShowcaseDesignId } from "./designs";
import { auditActorIds, mapShowcaseAdmin } from "./admin-map";
import type { ShowcaseAdminPayload, ShowcaseSaveInput, ShowcaseSaveItem } from "./admin-types";

const ACTOR_LOOKUP_CAP = 10;

async function lookupActors(ids: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  await Promise.all(
    ids.slice(0, ACTOR_LOOKUP_CAP).map(async (id) => {
      try {
        const { data } = await getServiceClient().auth.admin.getUserById(id);
        const email = data?.user?.email;
        if (typeof email === "string" && email !== "") out.set(id, email);
      } catch {
        // หาชื่อไม่ได้ = ใช้รหัสย่อ
      }
    }),
  );
  return out;
}

export async function toShowcasePayload(raw: unknown): Promise<ShowcaseAdminPayload | null> {
  const names = await lookupActors(auditActorIds(raw));
  return mapShowcaseAdmin(raw, (actor, action) => {
    if (action === "seed" || actor === null) return "ระบบ (ค่าเริ่มต้นตอนติดตั้ง)";
    return names.get(actor) ?? `ผู้ใช้ที่ไม่พบ (รหัส …${actor.slice(-4)})`;
  });
}

const FIELD_KEYS = ["key", "name", "short_name", "price_thb", "size_min", "size_max", "lead_days", "is_enabled", "is_default", "sort"] as const;
const TEXT_CAP = 200;

/** null = ผ่านรูปร่าง · "unknown_key" = แบบที่โค้ดไม่รู้จักถูกขอให้เปิด (H19) · "invalid" = รูปร่างผิด */
export function checkSaveInput(input: unknown): null | "invalid" | "unknown_key" {
  if (!isObj(input) || !isInt(input.expectedVersion, 0, Number.MAX_SAFE_INTEGER) || typeof input.confirmBigChange !== "boolean") return "invalid";
  const items = input.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > 64) return "invalid";
  let unknown = false;
  for (const it of items) {
    if (!isObj(it) || Object.keys(it).length !== FIELD_KEYS.length || !FIELD_KEYS.every((k) => Object.hasOwn(it, k))) return "invalid";
    if (typeof it.key !== "string" || !/^[a-z][a-z0-9]{0,15}$/.test(it.key)) return "invalid";
    if (typeof it.name !== "string" || cpLength(it.name) > TEXT_CAP || typeof it.short_name !== "string" || cpLength(it.short_name) > TEXT_CAP) return "invalid";
    for (const k of ["price_thb", "size_min", "size_max", "lead_days", "sort"] as const) if (!isInt(it[k], -1_000_000_000, 1_000_000_000)) return "invalid";
    if (typeof it.is_enabled !== "boolean" || typeof it.is_default !== "boolean") return "invalid";
    if (!isShowcaseDesignId(it.key) && (it.is_enabled || it.is_default)) unknown = true;
  }
  return unknown ? "unknown_key" : null;
}

/** ประกอบ p_items แบบ allowlist ทีละ field (ไม่ spread input จาก client) */
export function toRpcItems(input: ShowcaseSaveInput): ShowcaseSaveItem[] {
  return input.items.map((i) => ({
    key: i.key, name: i.name, short_name: i.short_name, price_thb: i.price_thb, size_min: i.size_min, size_max: i.size_max,
    lead_days: i.lead_days, is_enabled: i.is_enabled, is_default: i.is_default, sort: i.sort,
  }));
}

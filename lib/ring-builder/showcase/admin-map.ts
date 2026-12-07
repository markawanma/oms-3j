// lib/ring-builder/showcase/admin-map.ts — payload ดิบของ rb_showcase_admin/save → ShowcaseAdminPayload (pure · fail closed ทั้งก้อน)
// ประกอบทีละ field ไม่ spread (กัน field ใหม่หลุดไป client) · actor ไม่ผ่านไป client — ใช้ labelActor ที่ผู้เรียกส่งมา
import { isInt, isObj, type Raw } from "../util";
import { isShowcaseDesignId } from "./designs";
import type { ShowcaseAdminDesign, ShowcaseAdminPayload, ShowcaseAuditEntry, ShowcasePriceHistoryRow } from "./admin-types";

const str = (v: unknown, max = 200): string | null => (typeof v === "string" && v.length <= max ? v : null);

function mapHistory(raw: unknown): ShowcasePriceHistoryRow[] | null {
  if (!Array.isArray(raw)) return null;
  const out: ShowcasePriceHistoryRow[] = [];
  for (const h of raw) {
    if (!isObj(h) || !isInt(h.price_thb, 100, 100000)) return null;
    const at = str(h.effective_from, 40);
    if (!at) return null;
    out.push({ priceThb: h.price_thb, effectiveFrom: at });
  }
  return out;
}

function mapDesign(r: unknown): ShowcaseAdminDesign | null {
  if (!isObj(r)) return null;
  const key = str(r.key, 16), name = str(r.name, 200), short = str(r.short_name, 200);
  if (!key || !/^[a-z][a-z0-9]{0,15}$/.test(key) || name === null || short === null) return null;
  if (!isInt(r.price_thb, 100, 100000) || !isInt(r.size_min, 1, 200) || !isInt(r.size_max, 1, 200) || !isInt(r.lead_days, 1, 120) || !isInt(r.sort, 0, 10000)) return null;
  if (typeof r.is_enabled !== "boolean" || typeof r.is_default !== "boolean") return null;
  const hist = mapHistory(r.price_history);
  if (!hist) return null;
  return {
    key, known: isShowcaseDesignId(key), name, shortName: short, priceThb: r.price_thb, priceSince: str(r.price_since, 40),
    sizeMin: r.size_min, sizeMax: r.size_max, leadDays: r.lead_days, isEnabled: r.is_enabled, isDefault: r.is_default, sort: r.sort, priceHistory: hist,
  };
}

/** ฟิลด์ที่ประวัติแสดงได้ (ตรง FIELD_LABEL ใน admin-audit) — ฟิลด์อื่นใน before/after ไม่ส่งไป client */
export const AUDIT_FIELDS: readonly string[] = ["name", "short_name", "price_thb", "size_min", "size_max", "lead_days", "is_enabled", "is_default", "sort"];

function mapChangeSet(v: unknown): Record<string, Record<string, unknown>> | null | undefined {
  if (v === null) return null;
  if (!isObj(v)) return undefined;
  const out: Record<string, Record<string, unknown>> = {};
  for (const [k, val] of Object.entries(v)) {
    if (!isObj(val)) return undefined;
    const kept: Record<string, unknown> = {};
    for (const f of AUDIT_FIELDS) if (Object.hasOwn(val, f)) kept[f] = val[f];
    out[k] = kept;
  }
  return out;
}

function mapAudit(r: unknown, labelActor: (actor: string | null, action: string) => string): ShowcaseAuditEntry | null {
  if (!isObj(r) || !isInt(r.id, 1, Number.MAX_SAFE_INTEGER)) return null;
  const action = str(r.action, 20), at = str(r.created_at, 40);
  const actor = r.actor === null ? null : str(r.actor, 64);
  const before = mapChangeSet(r.before), after = mapChangeSet(r.after);
  if (!action || !at || actor === undefined || before === undefined || after === undefined) return null;
  return { id: r.id, action, actorLabel: labelActor(actor, action), createdAt: at, before, after };
}

/** payload ผิดรูปแถวเดียว = null ทั้งก้อน (ไม่แสดงข้อมูลครึ่งๆ กลางๆ แล้วบันทึกทับ) */
export function mapShowcaseAdmin(raw: unknown, labelActor: (actor: string | null, action: string) => string = () => ""): ShowcaseAdminPayload | null {
  if (!isObj(raw as Raw)) return null;
  const r = raw as Raw;
  const asOf = str(r.as_of, 40);
  if (!isInt(r.config_version, 0, Number.MAX_SAFE_INTEGER) || !asOf || !Array.isArray(r.designs) || !Array.isArray(r.audit)) return null;
  const designs: ShowcaseAdminDesign[] = [];
  for (const d of r.designs) {
    const m = mapDesign(d);
    if (!m) return null;
    designs.push(m);
  }
  const audit: ShowcaseAuditEntry[] = [];
  for (const a of r.audit) {
    const m = mapAudit(a, labelActor);
    if (!m) return null;
    audit.push(m);
  }
  return { configVersion: r.config_version, asOf, designs, audit };
}

/** uuid ที่ผู้เรียกใช้จับคู่ชื่อ (server) — ดึงเฉพาะค่า actor ดิบของ audit */
export function auditActorIds(raw: unknown): string[] {
  if (!isObj(raw as Raw) || !Array.isArray((raw as Raw).audit)) return [];
  const ids = new Set<string>();
  for (const a of (raw as Raw).audit as unknown[]) if (isObj(a) && typeof a.actor === "string") ids.add(a.actor);
  return [...ids];
}

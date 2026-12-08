"use client";

// มุมมอง "ประวัติ" (ux §4) — อ่านอย่างเดียว · 30 รายการล่าสุด ใหม่→เก่า · ประโยคจาก before/after (ไม่โชว์ JSON ดิบ)
import { EmptyState } from "@/components/ui/EmptyState";
import { formatAuditEntry, formatThaiDateTimeBkk } from "@/lib/ring-builder/showcase/admin-audit";
import type { ShowcaseAuditEntry } from "@/lib/ring-builder/showcase/admin-types";

export function ShowcaseHistory({ audit }: { audit: readonly ShowcaseAuditEntry[] }) {
  if (audit.length === 0) return <EmptyState title="ยังไม่มีการแก้ไข" />;
  const onlySeed = audit.every((a) => a.action === "seed" && (a.before === null || a.before === undefined));
  return (
    <div className="space-y-2">
      {onlySeed && <p className="text-sm text-zinc-700">มีแต่ค่าเริ่มต้นจากระบบ ยังไม่เคยมีใครแก้</p>}
      <ol className="space-y-2">
        {audit.map((a) => (
          <li key={a.id} className="rounded-lg border border-zinc-200 bg-white p-3 text-sm">
            <p className="text-xs text-zinc-600">
              <time dateTime={a.createdAt} className="tabular-nums">{formatThaiDateTimeBkk(a.createdAt)}</time> · {a.actorLabel}
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-zinc-900">
              {formatAuditEntry(a).map((t, i) => <li key={i} className="break-words">{t}</li>)}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

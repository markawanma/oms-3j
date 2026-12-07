"use client";

// แท็บ "หน้าแบบของ 3J" (D2 P3 · ux-ring-builder-d2-admin.md) — ตั้งราคา/ไซซ์/lead/เปิดปิด/ลำดับ/แบบเริ่มต้น ของ 8 แบบที่ลูกค้าเห็นที่ /ring-builder
// ทางข้อมูล: getShowcaseAdmin → base (ค่า DB) + draft (ที่พิมพ์) → diff → dialog สรุป → saveShowcaseSet (whole-set + expectedVersion) → รีเซ็ตจากค่าที่ RPC คืน
// 🔴 ไม่คำนวณเงินใน client · UI เป็น pre-check (ด่านจริง DB) · stale_version ห้ามทิ้งค่าที่พิมพ์ · "อัปเดตแล้ว" เฉพาะเมื่อ action สำเร็จจริงและ revalidate ไม่ล้ม
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { getShowcaseAdmin, saveShowcaseSet } from "@/lib/actions/ring-builder";
import { SHOWCASE_UNKNOWN_OUTCOME, showcaseErrorText } from "@/lib/ring-builder/admin-ui";
import {
  SET_ISSUE_MSG, diffSet, hasRowErrors, mergeAfterStale, sortedRows, swapSort, toDraft, toSaveItem, validateRow, validateSet,
  type DraftRow, type MergeConflict, type RowErrors,
} from "@/lib/ring-builder/showcase/admin-form";
import { hasTemporaryName } from "@/lib/ring-builder/showcase/admin-unconfirmed";
import type { ShowcaseAdminPayload } from "@/lib/ring-builder/showcase/admin-types";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";
import { ShowcaseConfirmDialog } from "./ShowcaseConfirmDialog";
import { ShowcaseDesignCard } from "./ShowcaseDesignCard";
import { ShowcaseHistory } from "./ShowcaseHistory";
import { ShowcaseStaleDialog } from "./ShowcaseStaleDialog";

type Banner =
  | { kind: "success"; text: string; note: string | null; links: { label: string; href: string }[] }
  | { kind: "info"; text: string }
  | { kind: "warn"; text: string }
  | { kind: "error"; text: string; reload: boolean }
  | { kind: "unknown"; text: string };

/** hint ที่ต้องโหลดใหม่ถึงจะแก้ได้ (ไม่ใช่ความผิดของผู้ใช้) */
const RELOAD_CODES = new Set(["version_required", "sort_invalid", "flag_invalid", "item_invalid", "items_invalid", "unknown_key", "duplicate_key", "missing_key", "isolation", "invalid", "immutable", "not_found"]);

const FIELD_LABEL: Record<string, string> = { name: "ชื่อ", shortName: "ชื่อสั้น", price: "ราคา", size: "ไซซ์", lead: "ระยะทำ", enabled: "เปิด/ปิด", isDefault: "แบบเริ่มต้น", sort: "ลำดับ" };

function fieldText(r: DraftRow, f: string): string {
  switch (f) {
    case "name": return r.name;
    case "shortName": return r.shortName;
    case "price": return /^[0-9,]+$/.test(r.price) ? `฿${r.price}` : r.price;
    case "size": return `${r.sizeMin}–${r.sizeMax}`;
    case "lead": return `${r.lead} วัน`;
    case "enabled": return r.enabled ? "เปิด" : "ปิด";
    case "isDefault": return r.isDefault ? "แบบเริ่มต้น" : "ไม่ใช่แบบเริ่มต้น";
    default: return String(r.sort);
  }
}

const fromPayload = (p: ShowcaseAdminPayload): DraftRow[] => p.designs.map(toDraft);

export function ShowcaseTab({ onDirtyChange }: { onDirtyChange?: (dirty: boolean) => void }) {
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [loadError, setLoadError] = useState<{ text: string; forbidden: boolean } | null>(null);
  const [payload, setPayload] = useState<ShowcaseAdminPayload | null>(null);
  const [base, setBase] = useState<DraftRow[]>([]);
  const [draft, setDraft] = useState<DraftRow[]>([]);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [conflicts, setConflicts] = useState<MergeConflict[]>([]);
  const [view, setView] = useState<"settings" | "history">("settings");
  const [banner, setBanner] = useState<Banner | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [forceBig, setForceBig] = useState(false);
  const [staleOpen, setStaleOpen] = useState(false);
  const [staleBusy, setStaleBusy] = useState(false);
  const [staleError, setStaleError] = useState<string | null>(null);
  const [live, setLive] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const bannerRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<string | null>(null);
  const savingRef = useRef(false);

  const apply = useCallback((p: ShowcaseAdminPayload) => {
    const rows = fromPayload(p);
    setPayload(p);
    setBase(rows);
    setDraft(rows);
    setTouched(new Set());
    setConflicts([]);
  }, []);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const res = await getShowcaseAdmin();
      if (res.ok) {
        apply(res.data);
        setStatus("ready");
      } else {
        setLoadError({ text: showcaseErrorText(res.code, res.error), forbidden: res.code === "rb_actor_forbidden" });
        setStatus("error");
      }
    } catch {
      setLoadError({ text: "โหลดข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง", forbidden: false });
      setStatus("error");
    }
  }, [apply]);

  useEffect(() => {
    void load();
  }, [load]);

  const diff = useMemo(() => diffSet(base, draft), [base, draft]);
  const dirty = diff.size > 0;
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
  useEffect(() => {
    if (banner?.kind === "success") bannerRef.current?.focus();
  }, [banner]);
  useEffect(() => {
    if (!focusRef.current) return;
    const el = document.getElementById(focusRef.current);
    focusRef.current = null;
    el?.focus();
    el?.scrollIntoView?.({ block: "nearest" });
  });

  const errorsByKey = useMemo(() => {
    const m = new Map<string, RowErrors>();
    for (const r of draft) m.set(r.key, validateRow(r));
    return m;
  }, [draft]);
  const errorCount = useMemo(() => [...errorsByKey.values()].reduce((n, e) => n + Object.keys(e).length, 0), [errorsByKey]);
  const issues = useMemo(() => validateSet(draft), [draft]);
  const ordered = useMemo(() => sortedRows(draft), [draft]);
  const savedByKey = useMemo(() => new Map((payload?.designs ?? []).map((d) => [d.key, d])), [payload]);
  const tempNames = useMemo(() => (payload?.designs ?? []).filter((d) => hasTemporaryName(d.key, d.name)), [payload]);

  const firstError = useMemo(() => {
    for (const r of ordered) {
      const e = errorsByKey.get(r.key);
      if (e && hasRowErrors(e)) return { key: r.key, name: savedByKey.get(r.key)?.name ?? r.key, msg: Object.values(e)[0] as string };
    }
    return null;
  }, [ordered, errorsByKey, savedByKey]);

  const blockReason: string | null = !dirty ? "ยังไม่มีอะไรเปลี่ยน" : firstError ? `ยังบันทึกไม่ได้: แบบ “${firstError.name}” — ${firstError.msg}` : issues.length > 0 ? `ยังบันทึกไม่ได้: ${SET_ISSUE_MSG[issues[0]]}` : null;
  const locked = saving || forbidden;

  const patchRow = (key: string, patch: Partial<DraftRow>) => setDraft((d) => d.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const touch = (field: string) => setTouched((t) => (t.has(field) ? t : new Set(t).add(field)));
  const move = (key: string, dir: "up" | "down") => {
    const next = swapSort(draft, key, dir);
    const idx = sortedRows(next).findIndex((r) => r.key === key);
    setDraft(next);
    setLive(`ย้าย ${savedByKey.get(key)?.name ?? key} ไปลำดับที่ ${idx + 1} จาก ${next.length}`);
    focusRef.current = `sc-${key}-${dir}`;
  };
  const makeDefault = (key: string) => setDraft((d) => d.map((r) => ({ ...r, isDefault: r.key === key })));
  const revertRow = (key: string) => {
    const b = base.find((r) => r.key === key);
    if (!b) return;
    // คืนทุกช่องของแบบนั้น — ยกเว้นแบบเริ่มต้นที่ต้องคงเพียง 1 แบบ: คืนค่า default ทั้งชุดถ้าแบบนี้เกี่ยวข้อง
    const touchesDefault = b.isDefault !== (draft.find((r) => r.key === key)?.isDefault ?? b.isDefault);
    setDraft((d) => d.map((r) => (r.key === key ? { ...b } : touchesDefault ? { ...r, isDefault: base.find((x) => x.key === r.key)?.isDefault ?? false } : r)));
    setConflicts((c) => c.filter((x) => x.key !== key));
  };
  const revertAll = () => {
    setDraft(base.map((r) => ({ ...r })));
    setConflicts([]);
  };
  const jumpToError = () => {
    if (!firstError) return;
    const r = draft.find((x) => x.key === firstError.key);
    const e = errorsByKey.get(firstError.key) ?? {};
    setTouched((t) => {
      const n = new Set(t);
      for (const f of Object.keys(e)) n.add(`${firstError.key}.${f}`);
      return n;
    });
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`#sc-${firstError.key} [aria-invalid="true"]`);
      el?.focus();
      el?.scrollIntoView?.({ block: "center" });
    });
    void r;
  };

  /** โหลดค่าล่าสุดแล้วคงที่ผู้ใช้แก้ไว้ (stale_version · ไม่แน่ใจว่าบันทึกแล้วหรือไม่) */
  const reloadKeepMine = async (): Promise<string | null> => {
    try {
      const res = await getShowcaseAdmin();
      if (!res.ok) return showcaseErrorText(res.code, res.error);
      const latest = fromPayload(res.data);
      const merged = mergeAfterStale(base, draft, latest);
      setPayload(res.data);
      setBase(latest);
      setDraft(merged.rows);
      setConflicts(merged.conflicts);
      return null;
    } catch {
      return "โหลดข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง";
    }
  };

  async function doSave(confirmBig: boolean) {
    if (!payload || savingRef.current) return;
    const items = ordered.map(toSaveItem);
    if (items.some((i) => i === null) || issues.length > 0) return;
    savingRef.current = true;
    setSaving(true);
    setServerError(null);
    const changedKeys = [...diff.keys()];
    try {
      const res = await saveShowcaseSet({ expectedVersion: payload.configVersion, confirmBigChange: confirmBig, items: items as NonNullable<(typeof items)[number]>[] });
      if (res.ok) {
        const d = res.data;
        apply(d.payload);
        setConfirmOpen(false);
        setForceBig(false);
        if (!d.changed) {
          setBanner({ kind: "info", text: "ไม่มีอะไรเปลี่ยน ไม่ได้บันทึก" });
        } else {
          const enabled = d.payload.designs.filter((x) => x.isEnabled && x.known);
          const def = enabled.find((x) => x.isDefault) ?? enabled[0];
          const links = [
            ...(def ? [{ label: "เปิดหน้าลูกค้า", href: `${TOOLS_ORIGIN}/ring-builder?r=${encodeURIComponent(def.key)}` }] : []),
            ...enabled.filter((x) => changedKeys.includes(x.key)).map((x) => ({ label: `ดูแบบ ${x.name}`, href: `${TOOLS_ORIGIN}/ring-builder?r=${encodeURIComponent(x.key)}` })),
          ];
          setBanner(
            d.revalidated
              ? { kind: "success", text: "บันทึกแล้ว — หน้าลูกค้าอัปเดตแล้ว", note: "ลูกค้าที่เปิดหน้าค้างไว้จะเห็นค่าใหม่เมื่อรีโหลด", links }
              : { kind: "success", text: "บันทึกแล้ว แต่หน้าลูกค้าอาจใช้เวลาถึง 1 นาที", note: "ลูกค้าที่เปิดหน้าค้างไว้จะเห็นค่าใหม่เมื่อรีโหลด", links },
          );
        }
        return;
      }
      if (res.code === "stale_version") {
        setConfirmOpen(false);
        setStaleError(null);
        setStaleOpen(true);
      } else if (res.code === "big_change_unconfirmed") {
        setForceBig(true);
        setServerError(showcaseErrorText(res.code));
      } else if (res.code === "unknown_outcome") {
        setConfirmOpen(false);
        setBanner({ kind: "unknown", text: SHOWCASE_UNKNOWN_OUTCOME });
      } else {
        setConfirmOpen(false);
        if (res.code === "rb_actor_forbidden") setForbidden(true);
        setBanner({ kind: "error", text: showcaseErrorText(res.code, res.error), reload: res.code !== undefined && RELOAD_CODES.has(res.code) });
        if (res.code && !RELOAD_CODES.has(res.code)) requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.scrollIntoView?.({ block: "center" }));
      }
    } catch {
      // เรียก action ไม่ถึง/โยน — ไม่รู้ผล
      setConfirmOpen(false);
      setBanner({ kind: "unknown", text: SHOWCASE_UNKNOWN_OUTCOME });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function onKeepMine() {
    setStaleBusy(true);
    setStaleError(null);
    const e = await reloadKeepMine();
    setStaleBusy(false);
    if (e) setStaleError(e);
    else {
      setStaleOpen(false);
      setBanner({ kind: "warn", text: "โหลดค่าล่าสุดแล้ว — ค่าที่คุณแก้ยังอยู่ ตรวจสรุปอีกครั้งก่อนบันทึก" });
    }
  }
  async function onDiscardStale() {
    setStaleBusy(true);
    setStaleError(null);
    try {
      const res = await getShowcaseAdmin();
      if (res.ok) {
        apply(res.data);
        setStaleOpen(false);
        setBanner({ kind: "warn", text: "โหลดค่าล่าสุดแล้ว (ทิ้งที่คุณแก้)" });
      } else setStaleError(showcaseErrorText(res.code, res.error));
    } catch {
      setStaleError("โหลดข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setStaleBusy(false);
    }
  }
  async function onBannerReload() {
    const e = await reloadKeepMine();
    setBanner(e ? { kind: "error", text: e, reload: true } : { kind: "warn", text: "โหลดค่าล่าสุดแล้ว — ตรวจว่าค่าตรงกับที่ต้องการก่อนบันทึก" });
  }

  const useMine = (c: MergeConflict) => {
    setDraft((d) =>
      d.map((r) => {
        if (r.key !== c.key) return c.field === "isDefault" ? { ...r, isDefault: false } : r;
        switch (c.field) {
          case "name": return { ...r, name: c.mine.name };
          case "shortName": return { ...r, shortName: c.mine.shortName };
          case "price": return { ...r, price: c.mine.price };
          case "lead": return { ...r, lead: c.mine.lead };
          case "enabled": return { ...r, enabled: c.mine.enabled };
          case "sort": return { ...r, sort: c.mine.sort };
          case "size": return { ...r, sizeMin: c.mine.sizeMin, sizeMax: c.mine.sizeMax };
          default: return { ...r, isDefault: true };
        }
      }),
    );
    setConflicts((x) => x.filter((y) => y !== c));
  };

  if (status === "loading") {
    return (
      <div role="status" aria-busy="true" aria-label="กำลังโหลด" className="space-y-3">
        {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-36 w-full" />)}
      </div>
    );
  }
  if (status === "error") {
    return <ErrorState message={`โหลดข้อมูลหน้าแบบไม่สำเร็จ — ${loadError?.text ?? ""}`} onRetry={loadError?.forbidden ? undefined : () => void load()} />;
  }
  if (!payload || payload.designs.length === 0) {
    return <EmptyState title="ยังไม่ได้ตั้งค่าหน้าแบบ" description="แจ้งทีมพัฒนา (ไม่ใช่ความผิดของคุณ)" />;
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-zinc-800">แบบสำเร็จรูป {payload.designs.length} แบบที่ลูกค้าเห็นที่หน้า /ring-builder · คนละส่วนกับแท็บ “แบบแหวน” (แหวนแถวที่ลูกค้าออกแบบเอง)</p>
        <p className="mt-0.5 text-xs text-zinc-600">บันทึกแล้วหน้าลูกค้าเปลี่ยนทันที (อย่างช้าไม่เกิน 1 นาที)</p>
        {tempNames.length > 0 && (
          <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#FFF1D6] px-2 py-1 text-xs font-semibold text-[#7A4B00]">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            ชื่อยังไม่ยืนยัน {tempNames.length} แบบ · ลูกค้ากำลังเห็นชื่อเหล่านี้
          </p>
        )}
      </div>

      <div className="flex gap-2" role="group" aria-label="มุมมอง">
        {([["settings", "ตั้งค่า"], ["history", "ประวัติ"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`min-h-11 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 ${view === k ? "border-primary-600 bg-primary-600 text-white" : "border-zinc-300 bg-white text-zinc-700"}`}>
            {label}
          </button>
        ))}
      </div>

      {banner && (
        <div
          ref={bannerRef}
          tabIndex={-1}
          role={banner.kind === "error" || banner.kind === "unknown" ? "alert" : "status"}
          className={`rounded-md border p-3 text-sm focus:outline-none ${banner.kind === "success" ? "border-green-300 bg-[#DDF3EA] text-[#13613F]" : banner.kind === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-300 bg-[#FFF1D6] text-[#7A4B00]"}`}
        >
          <p className="flex items-start gap-1.5 font-semibold">
            {banner.kind === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
            <span className="break-words">{banner.text}</span>
          </p>
          {banner.kind === "success" && (
            <>
              {banner.note && <p className="mt-1 text-xs">{banner.note}</p>}
              <ul className="mt-1 flex flex-wrap gap-x-4">
                {banner.links.map((l) => (
                  <li key={l.href}><a href={l.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">{l.label}<span className="sr-only"> (เปิดแท็บใหม่)</span></a></li>
                ))}
              </ul>
            </>
          )}
          {(banner.kind === "unknown" || (banner.kind === "error" && banner.reload)) && (
            <Button type="button" size="sm" variant="secondary" className="mt-2" onClick={() => void onBannerReload()}>
              {banner.kind === "unknown" ? "โหลดค่าล่าสุดมาเทียบ" : "โหลดค่าล่าสุด"}
            </Button>
          )}
          {banner.kind === "error" && !banner.reload && <p className="mt-1 text-xs">ไปดูแถวที่ขึ้นแดง แล้วแก้ก่อนบันทึกอีกครั้ง</p>}
        </div>
      )}

      {view === "history" ? (
        <ShowcaseHistory audit={payload.audit} />
      ) : (
        <>
          {forbidden && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{showcaseErrorText("rb_actor_forbidden")}</p>}
          {issues.length > 0 && (
            <ul role="alert" className="space-y-0.5 rounded-md border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
              {issues.map((i) => <li key={i}>⚠ {SET_ISSUE_MSG[i]}</li>)}
            </ul>
          )}
          <p className="sr-only" aria-live="polite">{live}</p>
          <div className="space-y-3">
            {ordered.map((r, i) => {
              const saved = savedByKey.get(r.key);
              if (!saved) return null;
              const myConflicts = conflicts.filter((c) => c.key === r.key);
              const c0 = myConflicts[0];
              return (
                <ShowcaseDesignCard
                  key={r.key}
                  row={r}
                  saved={saved}
                  position={i + 1}
                  total={ordered.length}
                  errors={errorsByKey.get(r.key) ?? {}}
                  touched={touched}
                  changed={diff.get(r.key) ?? []}
                  temporaryName={hasTemporaryName(r.key, saved.name)}
                  conflictNote={c0 ? `คนอื่นแก้${FIELD_LABEL[c0.field]} “${c0.theirs.name}” เป็น ${fieldText(c0.theirs, c0.field)} (คุณพิมพ์ ${fieldText(c0.mine, c0.field)})` : null}
                  disabled={locked}
                  onChange={(patch) => patchRow(r.key, patch)}
                  onTouch={touch}
                  onMove={(dir) => move(r.key, dir)}
                  onMakeDefault={() => makeDefault(r.key)}
                  onRevert={() => revertRow(r.key)}
                  onUseMine={c0 ? () => useMine(c0) : null}
                />
              );
            })}
          </div>

          <div className="sticky bottom-0 z-30 border-t border-zinc-200 bg-white/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-zinc-900">
                  แก้ {diff.size} แบบ · ผิด {errorCount} ช่อง
                  {firstError && <button type="button" onClick={jumpToError} className="ml-2 min-h-11 px-1 text-primary-800 underline underline-offset-2">ไปช่องที่ผิดช่องแรก</button>}
                </p>
                {blockReason && <p id="sc-block-reason" className="break-words text-xs text-zinc-600">{blockReason}</p>}
              </div>
              <Button type="button" variant="secondary" disabled={!dirty || locked} onClick={revertAll}>ล้างที่แก้</Button>
              <Button type="button" disabled={blockReason !== null || locked} aria-describedby={blockReason ? "sc-block-reason" : undefined} onClick={() => { setServerError(null); setForceBig(false); setConfirmOpen(true); }}>
                บันทึกการเปลี่ยนแปลง
              </Button>
            </div>
          </div>
        </>
      )}

      <ShowcaseConfirmDialog open={confirmOpen} base={base} draft={draft} busy={saving} serverError={serverError} forceBig={forceBig} onBack={() => setConfirmOpen(false)} onConfirm={(c) => void doSave(c)} />
      <ShowcaseStaleDialog open={staleOpen} busy={staleBusy} error={staleError} onKeepMine={() => void onKeepMine()} onDiscard={() => void onDiscardStale()} />
    </div>
  );
}


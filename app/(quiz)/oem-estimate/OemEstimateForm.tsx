"use client";

// OemEstimateForm — state ทั้งฟอร์ม + เรียก 2 API (/api/oem-estimate/price · /submit)
// ห้าม import "use server" / lib/actions · ห้ามคำนวณเงิน · ไม่มี attribute name บนช่อง PII (ปิด JS แล้วไม่หลุดเข้า URL)
import { useEffect, useRef, useState } from "react";
import { ImageTooLargeError, SourceImageTooLargeError, resizeImageVariant } from "@/lib/images/client";
import { SMALL_ORDER_NOTE, PRIVACY_LINE_LABEL, PRIVACY_TEXT } from "@/lib/oem-estimate/copy";
import {
  EMPTY_CONTACT,
  contactFieldId,
  createDesign,
  designFieldId,
  newClientKey,
  validateContact,
  validateDesigns,
  type ContactForm,
  type DesignForm,
  type Errors,
  type FormItem,
} from "@/lib/oem-estimate/form";
import {
  MAX_ITEMS,
  MAX_PHOTOS,
  type FailureReason,
  type PriceResponse,
  type SubmitResponse,
  PHOTO_MAX_PX,
} from "@/lib/oem-estimate/schema";
import { LINE_OA_URL } from "@/lib/shop/line";
import { LINE_SEND_CTA } from "@/lib/oem-estimate/copy";
import { ContactFields } from "./_components/ContactFields";
import { DesignItemCard } from "./_components/DesignItemCard";
import { useEstimate } from "./_components/EstimateProvider";
import { PhotoUploader, type Photo } from "./_components/PhotoUploader";
import { PriceSummary, type PriceState } from "./_components/PriceSummary";
import { SubmitSuccess } from "./_components/SubmitSuccess";
import { BTN_OUTLINE, BTN_PRIMARY, H2, HELP } from "./_components/styles";

const PRICE_TIMEOUT_MS = 15_000;
const SUBMIT_TIMEOUT_MS = 75_000;

const SUBMIT_ERROR = {
  invalid: "ตรวจข้อมูลอีกครั้ง",
  photo: "เปิดรูปนี้ไม่ได้ ลองใช้ JPG หรือ PNG",
  large: "รูปมีขนาดใหญ่เกินไป ลบบางรูปแล้วส่งใหม่",
  limited: "ส่งถี่เกินไป รอสักครู่แล้วลองใหม่ ข้อมูลของคุณยังอยู่",
  failed: "ส่งไม่สำเร็จ ข้อมูลของคุณยังอยู่ ลองอีกครั้ง หรือทักทาง LINE",
};

function submitErrorText(reason: FailureReason | undefined, status: number): string {
  if (reason === "invalid" || reason === "bad_body") return SUBMIT_ERROR.invalid;
  if (reason === "invalid_photo") return SUBMIT_ERROR.photo;
  if (status === 413) return SUBMIT_ERROR.large;
  if (status === 429) return SUBMIT_ERROR.limited;
  return SUBMIT_ERROR.failed;
}

async function timedFetch(url: string, init: RequestInit, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface Done {
  name: string;
  items: FormItem[];
  photosMissing: number;
  totalThb: number | null;
}

export function OemEstimateForm() {
  const { prefill, setDirty } = useEstimate();
  const nextKey = useRef(2);
  const [designs, setDesigns] = useState<DesignForm[]>(() => [createDesign(1)]);
  const [openKey, setOpenKey] = useState(1);
  const [confirmKey, setConfirmKey] = useState<number | null>(null);
  const [contact, setContact] = useState<ContactForm>(EMPTY_CONTACT);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [price, setPrice] = useState<PriceState>({ status: "empty" });
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  const hpRef = useRef<HTMLInputElement>(null);
  const priceSeq = useRef(0);
  const sendingRef = useRef(false);
  const clientKey = useRef<{ signature: string; key: string } | null>(null);
  const photoSeq = useRef(0);
  const photoCount = useRef(0);
  const liveUrls = useRef(new Set<string>());
  const removedPhotos = useRef(new Set<number>());
  const headingRef = useRef<HTMLHeadingElement>(null);
  const seenPrefill = useRef(0);

  const dirty = !done && (designs.some((d) => d.touched) || photos.length > 0 || Object.values(contact).some((v) => v.trim() !== ""));

  useEffect(() => setDirty(dirty), [dirty, setDirty]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const urls = liveUrls.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  useEffect(() => {
    if (!focusId) return;
    document.getElementById(focusId)?.focus();
    setFocusId(null);
  }, [focusId]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // การ์ดด้านบน: เติมแบบที่ 1 เฉพาะเมื่อผู้ใช้ยังไม่ได้แก้แบบนั้น แล้วย้าย focus ไปหัวฟอร์ม
  useEffect(() => {
    if (!prefill || prefill.seq === seenPrefill.current) return;
    seenPrefill.current = prefill.seq;
    setDesigns((prev) =>
      prev.map((d, i) => (i === 0 && !d.touched ? { ...d, metal: prefill.metal ?? d.metal, kind: prefill.kind ?? d.kind } : d))
    );
    // การ์ดเติมค่าให้แล้ว: ข้อความ "เลือกโลหะ/ประเภท" ของแบบแรกต้องหาย
    const first = designs[0];
    if (first && !first.touched) {
      if (prefill.metal) clearError(designFieldId(first.key, "metal"));
      if (prefill.kind) clearError(designFieldId(first.key, "kind"));
    }
    setTimeout(() => headingRef.current?.focus({ preventScroll: true }), 0);
  }, [prefill]);

  /** ค่าของแบบเปลี่ยน: ทิ้งตัวเลขเก่าและคำตอบที่กำลังจะกลับมา */
  function invalidatePrice() {
    priceSeq.current += 1;
    setPrice((p) => (p.status === "success" || p.status === "loading" ? { status: "stale" } : p));
  }

  function clearError(prefix: string) {
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !k.startsWith(prefix))));
    setSubmitError(null);
  }

  function changeDesign(key: number, patch: Partial<DesignForm>) {
    setDesigns((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch, touched: true } : d)));
    for (const field of Object.keys(patch)) {
      const name = field === "unknownWeight" ? "weight" : field;
      clearError(designFieldId(key, name));
    }
    invalidatePrice();
  }

  function addDesign() {
    if (designs.length >= MAX_ITEMS) return;
    const key = nextKey.current++;
    setDesigns((prev) => [...prev, createDesign(key, prev[prev.length - 1].metal)]);
    setOpenKey(key);
    setConfirmKey(null);
    setFocusId(designFieldId(key, "head"));
    invalidatePrice();
  }

  function removeDesign(key: number) {
    const index = designs.findIndex((d) => d.key === key);
    const rest = designs.filter((d) => d.key !== key);
    if (index < 0 || rest.length === 0) return;
    const neighbor = rest[Math.max(0, index - 1)].key;
    setDesigns(rest);
    setOpenKey(neighbor);
    setConfirmKey(null);
    setFocusId(designFieldId(neighbor, "head"));
    clearError(`oem-d${key}-`);
    invalidatePrice();
  }

  function showErrors(found: Errors) {
    setErrors(found);
    const first = Object.keys(found)[0];
    const match = /^oem-d(\d+)-/.exec(first);
    if (match) setOpenKey(Number(match[1]));
    setFocusId(first);
  }

  async function calculate() {
    if (price.status === "loading" || cooldown > 0) return;
    const { items, errors: found } = validateDesigns(designs);
    if (!items) return showErrors(found);
    setErrors({});
    const seq = ++priceSeq.current;
    setPrice({ status: "loading" });
    try {
      const res = await timedFetch(
        "/api/oem-estimate/price",
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) },
        PRICE_TIMEOUT_MS
      );
      if (seq !== priceSeq.current) return;
      if (res.status === 429) {
        const wait = Number(res.headers.get("Retry-After"));
        setCooldown(Number.isFinite(wait) && wait > 0 ? Math.ceil(wait) : 0);
        return setPrice({ status: "limited" });
      }
      const body = (await res.json()) as PriceResponse;
      if (seq !== priceSeq.current) return;
      if (!res.ok || !Array.isArray(body.items) || body.items.length !== items.length) return setPrice({ status: "error" });
      setPrice({ status: "success", data: body });
    } catch {
      if (seq === priceSeq.current) setPrice({ status: "error" });
    }
  }

  function addPhotos(files: File[]) {
    setSubmitError(null);
    const room = MAX_PHOTOS - photoCount.current;
    const accepted = files.slice(0, Math.max(0, room));
    setPhotoError(files.length > room ? "แนบได้รวม 3 รูป รับไว้เฉพาะรูปแรกที่เลือก" : null);
    for (const file of accepted) {
      const id = ++photoSeq.current;
      photoCount.current += 1;
      setPhotos((prev) => [...prev, { id, status: "preparing" }]);
      resizeImageVariant(file, PHOTO_MAX_PX).then(
        ({ blob }) => {
          if (removedPhotos.current.has(id)) return;
          const url = URL.createObjectURL(blob);
          liveUrls.current.add(url);
          setPhotos((prev) => prev.map((p) => (p.id === id ? { id, status: "ready", blob, url } : p)));
        },
        (err: unknown) => {
          if (removedPhotos.current.has(id)) return;
          photoCount.current -= 1;
          setPhotos((prev) => prev.filter((p) => p.id !== id));
          setPhotoError(err instanceof ImageTooLargeError || err instanceof SourceImageTooLargeError ? SUBMIT_ERROR.large : SUBMIT_ERROR.photo);
        }
      );
    }
  }

  function removePhoto(id: number) {
    const target = photos.find((p) => p.id === id);
    if (!target) return;
    removedPhotos.current.add(id);
    photoCount.current -= 1;
    if (target.url) {
      URL.revokeObjectURL(target.url);
      liveUrls.current.delete(target.url);
    }
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    setPhotoError(null);
    setSubmitError(null);
  }

  async function submit() {
    if (sendingRef.current) return;
    const d = validateDesigns(designs);
    const c = validateContact(contact);
    if (!d.items || !c.contact) return showErrors({ ...d.errors, ...c.errors });
    if (photos.some((p) => p.status === "preparing")) return setSubmitError("กำลังเตรียมรูป รอสักครู่แล้วกดส่งอีกครั้ง");
    setErrors({});
    setSubmitError(null);

    const payload = JSON.stringify({ ...c.contact, items: d.items });
    // key เดิมเมื่อกดลองใหม่โดยไม่แก้อะไร (server คืนแถวเดิม) · แก้ข้อมูล/รูป = key ใหม่
    const signature = `${payload}|${photos.map((p) => p.id).join(",")}`;
    if (clientKey.current?.signature !== signature) clientKey.current = { signature, key: newClientKey() };

    const form = new FormData();
    form.append("clientKey", clientKey.current.key);
    form.append("hp", hpRef.current?.value ?? "");
    form.append("payload", payload);
    photos.forEach((p, i) => p.blob && form.append("photos", p.blob, `photo-${i + 1}.jpg`));

    sendingRef.current = true;
    setSending(true);
    try {
      const res = await timedFetch("/api/oem-estimate/submit", { method: "POST", body: form }, SUBMIT_TIMEOUT_MS);
      const body = (await res.json().catch(() => null)) as (SubmitResponse | { ok: false; reason: FailureReason }) | null;
      if (res.ok && body?.ok) {
        setDone({ name: c.contact.name, items: d.items, photosMissing: Math.max(0, photos.length - body.photosSaved), totalThb: body.totalThb });
      } else {
        setSubmitError(submitErrorText(body && !body.ok ? body.reason : undefined, res.status));
      }
    } catch {
      setSubmitError(SUBMIT_ERROR.failed);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function reset() {
    liveUrls.current.forEach((u) => URL.revokeObjectURL(u));
    liveUrls.current.clear();
    photoCount.current = 0;
    clientKey.current = null;
    priceSeq.current += 1;
    const key = nextKey.current++;
    setDesigns([createDesign(key)]);
    setOpenKey(key);
    setConfirmKey(null);
    setContact(EMPTY_CONTACT);
    setPhotos([]);
    setPhotoError(null);
    setErrors({});
    setPrice({ status: "empty" });
    setSubmitError(null);
    setDone(null);
    setFocusId("oem-form-heading");
  }

  if (done) return <SubmitSuccess name={done.name} photoUrls={photos.flatMap((p) => (p.url ? [p.url] : []))} items={done.items} photosMissing={done.photosMissing} totalThb={done.totalThb} onReset={reset} />;

  const busy = price.status === "loading";
  return (
    <form noValidate onSubmit={(e) => e.preventDefault()} aria-labelledby="oem-form-heading">
      <h2 id="oem-form-heading" ref={headingRef} tabIndex={-1} className={`${H2} outline-none`}>
        ประเมินราคา
      </h2>
      <p className={HELP}>กรอกเท่าที่ทราบ ใส่ได้สูงสุด 5 แบบ</p>
      <p className={HELP}>{SMALL_ORDER_NOTE}</p>
      <a href={LINE_OA_URL} target="_blank" rel="noopener noreferrer" className={`${BTN_OUTLINE} mt-3`}>
        {LINE_SEND_CTA}
      </a>

      <fieldset disabled={sending} className="mt-4 min-w-0 space-y-4">
        {designs.map((d, i) => (
          <DesignItemCard
            key={d.key}
            design={d}
            index={i}
            open={designs.length === 1 || d.key === openKey}
            removable={designs.length > 1}
            confirming={confirmKey === d.key}
            errors={errors}
            onChange={(patch) => changeDesign(d.key, patch)}
            onOpen={() => {
              setOpenKey(d.key);
              setFocusId(designFieldId(d.key, "head"));
            }}
            onAskRemove={() => (d.touched ? setConfirmKey(d.key) : removeDesign(d.key))}
            onRemove={() => removeDesign(d.key)}
            onCancelRemove={() => setConfirmKey(null)}
          />
        ))}

        {designs.length < MAX_ITEMS ? (
          <button type="button" className={BTN_OUTLINE} onClick={addDesign}>
            + เพิ่มแบบ
          </button>
        ) : (
          <p className={HELP}>ครบ 5 แบบแล้ว ถ้ามีมากกว่านี้ เขียนไว้ในรายละเอียด</p>
        )}

        <div>
          <button type="button" className={BTN_OUTLINE} onClick={calculate} aria-busy={busy || undefined} aria-disabled={cooldown > 0 || undefined}>
            {cooldown > 0 ? `คิดราคาประมาณ (รอ ${cooldown} วินาที)` : "คิดราคาประมาณ"}
          </button>
          <PriceSummary state={price} designs={designs} onRetry={calculate} />
        </div>

        <div className="space-y-6 pt-4">
          <PhotoUploader photos={photos} error={photoError} onAdd={addPhotos} onRemove={removePhoto} />
          <ContactFields
            value={contact}
            errors={errors}
            onChange={(patch) => {
              setContact((prev) => ({ ...prev, ...patch }));
              for (const field of Object.keys(patch)) clearError(contactFieldId(field));
              // ข้อความ "อย่างน้อย 1 อย่าง" อยู่ที่ช่องเบอร์ — กรอก LINE แล้วต้องหาย
              if ("lineId" in patch) clearError(contactFieldId("phone"));
            }}
          />
        </div>
      </fieldset>

      {/* honeypot: คนไม่เห็น ไม่โฟกัสได้ */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input ref={hpRef} id="oem-ref-code" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <p className={`${HELP} mt-6 break-words`}>
        {PRIVACY_TEXT}{" "}
        <a href={LINE_OA_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline">
          {PRIVACY_LINE_LABEL}
        </a>
      </p>
      {submitError && (
        <div role="alert" className="mt-3 rounded-xl bg-[#FFF1DA] px-3.5 py-2.5 text-[#6B4300]">
          <p>{submitError}</p>
          <a href={LINE_OA_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline">
            ทักทาง LINE
          </a>
        </div>
      )}
      <button type="submit" className={`${BTN_PRIMARY} mt-3`} onClick={submit} aria-busy={sending || undefined}>
        {sending ? "กำลังส่ง…" : "ส่งให้ทีมเสนอราคา"}
      </button>
      <a href={LINE_OA_URL} target="_blank" rel="noopener noreferrer" className={`${BTN_OUTLINE} mt-3`}>
        {LINE_SEND_CTA}
      </a>
    </form>
  );
}

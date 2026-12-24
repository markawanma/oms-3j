import Link from "next/link";
import { Inbox, Lock } from "lucide-react";
import { getOemRequest, listOemRequests } from "@/lib/actions/oem-requests";
import { getEffectiveRole } from "@/lib/auth/role";
import { getDevShopId } from "@/lib/dev/context";
import { purgeExpiredOemRequests } from "@/lib/oem-estimate/purge";
import { isOwnerOrAdmin } from "@/lib/auth/owner-admin";
import { formatTHB } from "@/lib/format";
import {
  OEM_REQUEST_EMAIL_TH,
  OEM_REQUEST_LIST_LIMIT,
  OEM_REQUEST_STATUSES,
  OEM_REQUEST_STATUS_TH,
  OEM_REQUEST_DELETING_TH,
  OEM_WEB_MARGIN_NOTE_TH,
  priceNoteLines,
  type OemRequestDetail,
  type OemRequestStatus,
} from "@/lib/oem-estimate/admin-types";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { OemRequestDeleteButton } from "@/components/domain/oem/OemRequestDeleteButton";
import { webUnitPrice } from "@/lib/oem/requestPrefill";
import { OemRequestItems } from "@/components/domain/oem/OemRequestItems";
import { OemRequestStatusButtons } from "@/components/domain/oem/OemRequestStatusButtons";

export const dynamic = "force-dynamic";

const when = (iso: string) => new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" });
const total = (v: number | null) => (v === null ? "ไม่ได้แสดงราคา" : formatTHB(v));

function Detail({ request }: { request: OemRequestDetail }) {
  return (
    <section aria-label="รายละเอียดคำขอ" className="min-w-0 space-y-3 rounded-lg border border-zinc-200 bg-white p-3.5 shadow-sm">
      <div>
        <h2 className="break-words text-base font-bold text-zinc-900">{request.name}</h2>
        <p className="text-xs text-zinc-500">{when(request.createdAt)}</p>
      </div>
      <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-zinc-500">โทร</dt>
        <dd className="break-words">{request.phone ? <a className="text-primary-700 underline" href={`tel:${request.phone}`}>{request.phone}</a> : "-"}</dd>
        <dt className="text-zinc-500">LINE ID</dt>
        <dd className="break-all">{request.lineId ?? "-"}</dd>
        <dt className="text-zinc-500">อีเมล</dt>
        <dd className="break-all">{request.email ?? "-"}</dd>
        <dt className="text-zinc-500">รายละเอียด</dt>
        <dd className="whitespace-pre-wrap break-words">{request.detail ?? "-"}</dd>
      </dl>
      <OemRequestItems items={request.items} />
      <p className="text-sm font-semibold text-zinc-800">ยอดรวมที่ระบบคิดตอนส่ง: {total(request.shownTotal)}</p>
      {priceNoteLines(request.priceNote).map((line) => (
        <p key={line} className="text-xs text-zinc-600">
          {line}
        </p>
      ))}
      {request.items.some((item) => webUnitPrice(item) !== null) && <p className="text-xs text-amber-800">{OEM_WEB_MARGIN_NOTE_TH}</p>}
      {request.deleting && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {OEM_REQUEST_DELETING_TH}
        </p>
      )}

      <div>
        <h3 className="text-sm font-bold text-zinc-800">รูปแนบ ({request.photoUrls.length})</h3>
        {request.photoUrls.length === 0 ? (
          <p className="text-sm text-zinc-500">ไม่มีรูปแนบ</p>
        ) : (
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {request.photoUrls.map((url, i) => (
              <li key={i}>
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- signed URL อายุสั้นของ bucket private */}
                    <img src={url} alt={`รูปแนบที่ ${i + 1}`} referrerPolicy="no-referrer" className="h-32 w-32 rounded-md border border-zinc-200 object-cover" />
                  </a>
                ) : (
                  <p className="flex h-32 w-32 items-center justify-center rounded-md border border-dashed border-zinc-300 p-2 text-center text-xs text-zinc-500">
                    โหลดรูปที่ {i + 1} ไม่ได้
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-xs text-zinc-500">{OEM_REQUEST_EMAIL_TH[request.emailStatus]}</p>
      <OemRequestStatusButtons id={request.id} status={request.status} />
      <div className="flex flex-wrap items-center gap-2">
        {request.quoteId ? (
          <>
            <Badge tone="green">ผูกใบเสนอราคาแล้ว</Badge>
            <Link href={`/oem/quotes/${request.quoteId}`} className="inline-flex min-h-11 items-center rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">
              ดูใบเสนอราคาที่ผูกไว้
            </Link>
          </>
        ) : request.deleting ? null : (
          <Link href={`/oem/quote?request=${request.id}`} className="inline-flex min-h-11 items-center rounded-md bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700">
            เปิดในหน้าคิดราคา
          </Link>
        )}
      </div>
      <OemRequestDeleteButton key={request.id} id={request.id} status={request.status} hasQuote={!!request.quoteId} />
    </section>
  );
}

export default async function OemRequestsPage({ searchParams }: { searchParams: Promise<{ status?: string; id?: string }> }) {
  if (!isOwnerOrAdmin(await getEffectiveRole())) {
    return <EmptyState icon={Lock} title="หน้านี้จำกัดสิทธิ์" description="เฉพาะเจ้าของร้าน/แอดมินเท่านั้นที่ดูคำขอจากเว็บได้" />;
  }
  // เก็บกวาดคำขอเกิน 180 วันก่อนโหลดรายการ (ไม่มี cron) · ไม่โยน error
  await purgeExpiredOemRequests(getDevShopId());
  const params = await searchParams;
  const status: OemRequestStatus = OEM_REQUEST_STATUSES.find((s) => s === params.status) ?? "new";
  const id = typeof params.id === "string" ? params.id : "";
  const [list, detail] = await Promise.all([listOemRequests(status), id ? getOemRequest(id) : null]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-zinc-900">คำขอประเมินราคาจากเว็บ</h1>
        <p className="mt-0.5 text-sm text-zinc-500">ลูกค้าส่งจากหน้าประเมินราคางานสั่งผลิต</p>
      </div>

      <nav aria-label="กรองตามสถานะ" className="flex gap-1">
        {OEM_REQUEST_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/oem/requests?status=${s}`}
            aria-current={s === status ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold ${s === status ? "bg-primary-100 text-primary-700" : "text-zinc-600 hover:bg-zinc-100"}`}
          >
            {OEM_REQUEST_STATUS_TH[s]}
          </Link>
        ))}
      </nav>

      <div className="grid gap-4 md:grid-cols-[320px_1fr] md:items-start">
        {!list.ok ? (
          <ErrorState message={list.error} />
        ) : list.data.rows.length === 0 ? (
          <EmptyState icon={Inbox} title={`ไม่มีคำขอสถานะ "${OEM_REQUEST_STATUS_TH[status]}"`} />
        ) : (
          <div>
            <ul className="space-y-2">
              {list.data.rows.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/oem/requests?status=${status}&id=${r.id}`}
                    aria-current={r.id === id ? "true" : undefined}
                    className={`block rounded-lg border bg-white p-3 hover:bg-zinc-50 ${r.id === id ? "border-primary-600" : "border-zinc-200"}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-sm font-semibold text-zinc-900">{r.name}</span>
                      {r.hasGems && <Badge tone="amber">มีพลอย</Badge>}
                      {r.emailStatus === "failed" && <Badge tone="red">อีเมลล้ม</Badge>}
                      {r.quoteId && <Badge tone="green">มีใบแล้ว</Badge>}
                      {r.deleting && <Badge tone="red">{OEM_REQUEST_DELETING_TH}</Badge>}
                    </span>
                    <span className="mt-0.5 block text-xs text-zinc-500">
                      {when(r.createdAt)} · {r.itemCount} แบบ · {total(r.shownTotal)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {list.data.truncated && <p className="mt-2 text-xs text-zinc-500">แสดงเฉพาะ {OEM_REQUEST_LIST_LIMIT} รายการล่าสุด</p>}
          </div>
        )}

        {detail === null ? (
          <p className="hidden rounded-lg border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 md:block">เลือกคำขอเพื่อดูรายละเอียด</p>
        ) : detail.ok ? (
          // บนมือถือรายละเอียดขึ้นก่อนรายการ
          <div className="order-first min-w-0 md:order-none">
            <Detail request={detail.data} />
          </div>
        ) : (
          <ErrorState message={detail.error} />
        )}
      </div>
    </div>
  );
}

"use client";

// ลบคำขอรายตัว (ลูกค้าขอลบข้อมูล) — ต้องกดยืนยันอีกครั้ง ลบแล้วกู้ไม่ได้
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteOemRequest } from "@/lib/actions/oem-requests";
import type { OemRequestStatus } from "@/lib/oem-estimate/admin-types";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export function OemRequestDeleteButton({ id, status, hasQuote }: { id: string; status: OemRequestStatus; hasQuote: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteOemRequest(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.push("ลบคำขอแล้ว");
      router.push(`/oem/requests?status=${status}`);
      router.refresh();
    });
  }

  return (
    <div>
      {confirming ? (
        <div role="group" aria-label="ยืนยันการลบคำขอ" className="space-y-2 rounded-md border border-red-200 bg-red-50 p-3">
          <p className="text-sm text-red-800">
            ลบคำขอและรูปแนบถาวร กู้คืนไม่ได้
            {hasQuote && " · ใบเสนอราคาที่ผูกไว้ไม่ถูกลบ และยังมีชื่อ/ช่องทางติดต่อของลูกค้า"}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" size="sm" disabled={pending} onClick={remove}>
              {pending ? "กำลังลบ…" : "ยืนยันลบ"}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => setConfirming(false)}>
              ยกเลิก
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(true)}>
          ลบคำขอนี้
        </Button>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

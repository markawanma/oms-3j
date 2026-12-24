"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setOemRequestStatus } from "@/lib/actions/oem-requests";
import { OEM_REQUEST_STATUSES, OEM_REQUEST_STATUS_TH, type OemRequestStatus } from "@/lib/oem-estimate/admin-types";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export function OemRequestStatusButtons({ id, status }: { id: string; status: OemRequestStatus }) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: OemRequestStatus) {
    setError(null);
    startTransition(async () => {
      const result = await setOemRequestStatus(id, next);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.push(`เปลี่ยนสถานะเป็น "${OEM_REQUEST_STATUS_TH[next]}" แล้ว`);
      router.refresh();
    });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="เปลี่ยนสถานะคำขอ">
        {OEM_REQUEST_STATUSES.map((s) => (
          <Button key={s} type="button" variant="secondary" size="sm" aria-pressed={s === status} disabled={pending || s === status} onClick={() => change(s)}>
            {OEM_REQUEST_STATUS_TH[s]}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

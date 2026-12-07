"use client";

// stale_version — มีคนบันทึกก่อน (ux §3.6) · ห้ามทิ้งงานที่พิมพ์ · ยังไม่มีอะไรถูกบันทึกจากผู้ใช้
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "./ui";

export function ShowcaseStaleDialog({ open, busy, error, onKeepMine, onDiscard }: { open: boolean; busy: boolean; error: string | null; onKeepMine: () => void; onDiscard: () => void }) {
  return (
    <Modal open={open} onClose={() => { if (!busy) onDiscard(); }} title="มีคนบันทึกหน้านี้ไปก่อน">
      <div className="space-y-3 text-sm text-zinc-800">
        <p>มีคนบันทึกหน้านี้ไปก่อนแล้ว (ตั้งแต่คุณเปิดหน้านี้) — <strong>ยังไม่มีอะไรถูกบันทึกจากคุณ</strong></p>
        <p className="text-xs text-zinc-600">เลือก “คงที่ฉันแก้ไว้” แล้วระบบจะนำค่าที่คุณแก้ไปใส่ทับค่าล่าสุดทีละช่อง จากนั้นต้องตรวจสรุปและกดบันทึกอีกครั้ง</p>
        <ErrorLine message={error} />
        <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
          <Button type="button" loading={busy} onClick={onKeepMine}>โหลดค่าล่าสุด แล้วคงที่ฉันแก้ไว้</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={onDiscard}>ทิ้งที่ฉันแก้ ใช้ค่าล่าสุด</Button>
        </div>
      </div>
    </Modal>
  );
}

"use client";

import { contactFieldId, type ContactForm, type Errors } from "@/lib/oem-estimate/form";
import { DETAIL_MAX } from "@/lib/oem-estimate/schema";
import { TextField } from "./TextField";
import { ERROR, H3, HELP, INPUT, LABEL } from "./styles";

export function ContactFields({ value, errors, onChange }: { value: ContactForm; errors: Errors; onChange: (patch: Partial<ContactForm>) => void }) {
  const id = contactFieldId;
  const detailError = errors[id("detail")];
  const count = [...value.detail].length;
  return (
    <section aria-labelledby="oem-contact-heading" className="space-y-4">
      <h3 id="oem-contact-heading" className={H3}>
        ให้ทีมติดต่อกลับ
      </h3>
      <TextField id={id("name")} label="ชื่อ *" required autoComplete="name" value={value.name} onValue={(name) => onChange({ name })} error={errors[id("name")]} />
      <p id="oem-contact-help" className={HELP}>
        กรอกเบอร์โทรหรือ LINE ID อย่างน้อย 1 อย่าง
      </p>
      <TextField id={id("phone")} label="เบอร์โทร" type="tel" autoComplete="tel" describedBy="oem-contact-help" value={value.phone} onValue={(phone) => onChange({ phone })} error={errors[id("phone")]} />
      <TextField id={id("lineId")} label="LINE ID" autoComplete="off" autoCapitalize="none" spellCheck={false} describedBy="oem-contact-help" value={value.lineId} onValue={(lineId) => onChange({ lineId })} error={errors[id("lineId")]} />
      <TextField id={id("email")} label="อีเมล (ไม่บังคับ)" type="email" autoComplete="email" value={value.email} onValue={(email) => onChange({ email })} error={errors[id("email")]} />
      <div>
        <label htmlFor={id("detail")} className={LABEL}>
          รายละเอียดเพิ่มเติม
        </label>
        <textarea
          id={id("detail")}
          rows={4}
          maxLength={DETAIL_MAX}
          value={value.detail}
          onChange={(e) => onChange({ detail: e.target.value })}
          aria-invalid={detailError ? true : undefined}
          aria-describedby={`oem-detail-count${detailError ? ` ${id("detail")}-error` : ""}`}
          className={`${INPUT} mt-1.5 py-2`}
        />
        <p id="oem-detail-count" className={`${HELP} text-right`}>
          {count}/{DETAIL_MAX}
        </p>
        {detailError && (
          <p id={`${id("detail")}-error`} className={ERROR}>
            {detailError}
          </p>
        )}
      </div>
    </section>
  );
}

import type { ReactNode } from "react";
import type { HubTool } from "@/lib/tools-hub/config";
import { ToolCover } from "./ToolCover";

// ToolCard — การ์ดลิงก์ 1 เครื่องมือ · <a> ทั้งการ์ด (ไม่ใช่ div onClick) · ห้าม next/link (design-tools-hub §1.3: header ติดเฉพาะตอนโหลดหน้าเต็ม)
// ภาพปกต่างกันทุกใบ (ToolCover) · ปาจื้อเป็นการ์ดเด่น ปกสูงและหัวข้อใหญ่กว่า (มติเจ้าของ 29 ธ.ค. 69)
// children = chip ผลวัดล่าสุด (ข้อความธรรมดาในการ์ดเดียวกัน)
const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)]";

export function ToolCard({ tool, children }: { tool: HubTool; children?: ReactNode }) {
  return (
    <li>
      <a
        href={tool.href}
        className={`group block overflow-hidden rounded-2xl border transition-colors ${FOCUS} border-[var(--gq-border)] bg-white text-[var(--gq-text)] hover:border-[var(--gq-burgundy-border)] hover:bg-[var(--gq-burgundy-soft)]`}
      >
        <ToolCover id={tool.id} />
        <div className="flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1">
            <h2 className={`font-quiz-serif ${tool.id === "gem-balance" ? "text-[21px]" : "text-[18px]"} font-semibold leading-snug text-[var(--gq-burgundy-dark)] [overflow-wrap:anywhere]`}>
              {tool.title}
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-[var(--gq-text-muted)] [overflow-wrap:anywhere]">
              {tool.description}
            </p>
            <p className="mt-2 inline-block rounded-full bg-[var(--gq-burgundy-soft)] px-3 py-1 text-[13px] leading-snug text-[var(--gq-burgundy-dark)]">
              {tool.meta}
            </p>
            {children}
          </div>
          <span aria-hidden="true" className="mt-1 text-xl motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5">
            →
          </span>
        </div>
        <span className="sr-only">{tool.cta}</span>
      </a>
    </li>
  );
}

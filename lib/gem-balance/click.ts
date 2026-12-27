// การกดปุ่มบนหน้าผลดวง (นับแบบไม่ระบุตัวตน) · pure — ค่าต้องตรงกับ check ใน migration 0205
import { GEMS, type GemId, type Status } from "./rank";
import { SRC_VALUES, type Src } from "./validate";

export const CLICK_TARGETS = ["line", "ring"] as const;
export type ClickTarget = (typeof CLICK_TARGETS)[number];
const STATUSES: readonly Status[] = ["recommended", "suitable", "caution", "not_recommended"];

export interface Click {
  target: ClickTarget;
  gem: GemId;
  status: Status;
  src: Src;
}

export function validateClick(b: Record<string, unknown>): Click | null {
  const { target, gem, status, src } = b;
  if (!(CLICK_TARGETS as readonly unknown[]).includes(target) || !GEMS.some((g) => g.id === gem)) return null;
  if (!(STATUSES as readonly unknown[]).includes(status) || !(SRC_VALUES as readonly unknown[]).includes(src)) return null;
  return { target, gem, status, src } as Click;
}

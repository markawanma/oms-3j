// whitelist body ของ POST /api/gem-balance/submit — ประกอบใหม่ทีละ field ไม่ spread (field เกิน เช่น วันเกิด ถูกทิ้ง)
import { EL, ENGINE_VERSION, isGoal, type Climate, type Element, type Goal, type Level } from "./rank";

export const SRC_VALUES = ["card", "share", "live", "direct"] as const;
export type Src = (typeof SRC_VALUES)[number];
const LEVELS: readonly Level[] = ["strong", "balanced", "weak"];

export interface Submission {
  goal: Goal;
  dm: Element;
  level: Level;
  climate: Climate;
  src: Src;
  repeat: boolean;
}

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v);

export function validateSubmission(
  body: Record<string, unknown>,
): { ok: true; data: Submission } | { ok: false; kind: "invalid" | "version_mismatch" } {
  const { engineVersion, goal, dm, level, climate, src, repeat } = body;
  if (typeof engineVersion !== "string") return { ok: false, kind: "invalid" };
  if (engineVersion !== ENGINE_VERSION) return { ok: false, kind: "version_mismatch" };
  if (
    !isGoal(goal) ||
    !oneOf(EL, dm) ||
    !oneOf(LEVELS, level) ||
    !(climate === null || climate === "fire" || climate === "water") ||
    !oneOf(SRC_VALUES, src) ||
    typeof repeat !== "boolean"
  ) {
    return { ok: false, kind: "invalid" };
  }
  return { ok: true, data: { goal, dm, level, climate, src, repeat } };
}

// engine + lunar-javascript แยกเป็น chunk โหลดทีหลัง · โหลดล้มแล้วเรียกซ้ำได้ (ไม่ cache promise เอง)
export type Engine = typeof import("@/lib/gem-balance/engine");
export const loadEngine = (): Promise<Engine> => import("@/lib/gem-balance/engine");

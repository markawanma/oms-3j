import { describe, expect, it } from "vitest";
import { EL, GEMS, GOAL, rankBalanceGems, type Climate, type Goal, type Level, type Sex } from "./rank";
import { companion, topicGem, wearable } from "./pairing";
import type { Reading } from "./engine";
import type { TopicId } from "./topics";

const TOPICS: TopicId[] = ["work", "money", "love", "express", "learn", "self"];

describe("พลอยรายเรื่อง + พลอยคู่", () => {
  it("ทุกดวง: พลอยหลักและพลอยคู่ต้องเป็นพลอยที่ดวงใส่ได้ · สีที่ไม่หนุนต้องมีพลอยคู่", () => {
    for (let dm = 0; dm < 5; dm++)
      for (const level of ["strong", "balanced", "weak"] as Level[])
        for (const climate of [null, "fire", "water"] as Climate[])
          for (const goal of Object.keys(GOAL) as Goal[])
            for (const sex of [undefined, "male", "female"] as (Sex | undefined)[]) {
              const r = { dayMaster: { element: EL[dm] }, ...rankBalanceGems(dm, level, climate, goal, sex) } as unknown as Reading;
              for (const g of r.gems) {
                const pair = companion(r, g);
                expect(Boolean(pair)).toBe(!wearable(g));
                if (pair) expect(wearable(pair.gem)).toBe(true);
              }
              for (const t of TOPICS) {
                const { gem, extra } = topicGem(r, t, sex);
                expect(wearable(gem)).toBe(true);
                if (extra) expect(wearable(extra)).toBe(false);
              }
              expect(r.gems).toHaveLength(GEMS.length);
            }
  });
});

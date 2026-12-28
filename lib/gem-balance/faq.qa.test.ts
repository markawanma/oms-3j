// QA sweep: many charts x goals x dates (month/year boundaries, leap days)
import { describe, expect, it } from "vitest";
import { bestGemsText, GOALS } from "./copy";
import { bestDays, LUCK_SHOWN, monthName, months, viewYear } from "./deep";
import * as engine from "./engine";
import { faqAnswer } from "./faq";
import { FAQ_IDS, faqQuestion } from "./faq-ids";
import { companion, wearable } from "./pairing";
import { GEMS } from "./rank";
import { checkInput, toBirth, type Person } from "./saved";

// [y, m, d]: oldest allowed, past the last luck period, leap days, before/after Li Chun, small child
const BIRTHS: [number, number, number][] = [
  [1925, 1, 1], [1925, 12, 31], [1944, 2, 29], [1958, 7, 7], [1972, 2, 3], [1972, 2, 5], [1984, 11, 22], [1990, 6, 15],
  [1996, 2, 29], [2000, 1, 31], [2003, 8, 8], [2012, 10, 1], [2020, 2, 29], [2024, 12, 31], [2026, 9, 1],
];
const DATES = [
  new Date(2026, 11, 31, 23, 59), new Date(2027, 0, 1, 0, 0), new Date(2027, 0, 31), new Date(2027, 8, 30),
  new Date(2027, 9, 1), new Date(2028, 1, 29), new Date(2028, 11, 31),
];

describe("faq sweep", () => {
  it("every answer is complete and consistent with the detail helpers", () => {
    let seen = 0;
    for (const [y, m, d] of BIRTHS)
      for (const sex of ["male", "female"] as const)
        for (const hh of [0, 23, null])
          for (const [goal] of [GOALS[(y + m) % GOALS.length], GOALS[(y + m + 3) % GOALS.length]]) {
            const person: Person = { input: { y, m, d, hh, mm: hh === null ? null : 59, pv: "เชียงใหม่", sex }, goal };
            expect(checkInput(person.input, new Date(2027, 0, 1))).toBe("");
            const r = engine.read(toBirth(person.input), goal);
            const tag = `${y}-${m}-${d} ${sex} ${hh} ${goal}`;

            // gem_wear must not contradict the gem tab: every top gem is worn alone (no companion)
            for (const id of r.top) {
              const g = r.gems.find((x) => x.id === id)!;
              expect(wearable(g), tag).toBe(true);
              expect(companion(r, g), tag).toBeNull();
            }

            for (const now of DATES) {
              seen++;
              for (const id of FAQ_IDS) {
                const a = faqAnswer(id, { engine, r, person, now });
                const keys = a.lines.map((l) => (l.head ?? "") + l.text);
                expect(a.lines.length, `${tag} ${id}`).toBeGreaterThan(0);
                expect(new Set(keys).size, `${tag} ${id} duplicate React key`).toBe(keys.length);
                for (const l of a.lines) {
                  expect(l.text.trim(), `${tag} ${id}`).not.toBe("");
                  if (l.head !== undefined) expect(l.head.trim(), `${tag} ${id}`).not.toBe("");
                }
                expect(`${keys.join(" ")} ${a.button} ${faqQuestion(id, viewYear(now))}`, `${tag} ${id}`).not.toMatch(/undefined|NaN|null|Invalid/);
              }
              expect(faqAnswer("gem_wear", { engine, r, person, now }).lines[0].text).toBe(bestGemsText(r.top));
            }

            const luck = engine.luckPillars(toBirth(person.input)).slice(0, LUCK_SHOWN);
            expect(luck.length, tag).toBeGreaterThan(0);
          }
    expect(seen).toBe(BIRTHS.length * 2 * 3 * 2 * DATES.length);
  }, 120_000);

  it("day_best always lists 3 distinct days inside the next 30 days, across month/year/leap boundaries", () => {
    const person: Person = { input: { y: 1990, m: 6, d: 15, hh: 9, mm: 30, pv: "เชียงใหม่", sex: "female" }, goal: "love" };
    const r = engine.read(toBirth(person.input), person.goal);
    for (const now of DATES) {
      const first = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const last = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 29);
      for (const row of bestDays(engine, r, now, "female")) {
        expect(new Set(row.days.map((x) => +x.t)).size).toBe(3);
        for (const x of row.days) {
          expect(+x.t).toBeGreaterThanOrEqual(+first);
          expect(+x.t).toBeLessThanOrEqual(+last);
        }
      }
    }
  });

  it("outlook: every month listed as top scores >= every unlisted month, every month listed as bottom <=", () => {
    const person: Person = { input: { y: 1984, m: 11, d: 22, hh: null, mm: null, pv: "เชียงใหม่", sex: "male" }, goal: "career" };
    const r = engine.read(toBirth(person.input), person.goal);
    for (const now of DATES)
      for (const topic of ["work", "love"] as const) {
        const list = months(engine, r, now, "male");
        const [top, low] = faqAnswer(`${topic}_outlook`, { engine, r, person, now }).lines;
        const scores = (s: string) => [...s.matchAll(/\((\d+)%\)/g)].map((x) => Number(x[1]));
        // ties at the boundary are not pinned down here, only the ordering between shown and unshown months
        const shown = (text: string) => list.filter((x) => text.includes(monthName(x))).map((x) => x.topics[topic]);
        const hidden = (text: string) => list.filter((x) => !text.includes(monthName(x))).map((x) => x.topics[topic]);
        expect(shown(top.text).length).toBeGreaterThanOrEqual(3);
        expect(shown(low.text).length).toBeGreaterThanOrEqual(2);
        expect(Math.min(...shown(top.text))).toBeGreaterThanOrEqual(Math.max(...hidden(top.text)));
        expect(Math.max(...shown(low.text))).toBeLessThanOrEqual(Math.min(...hidden(low.text)));
        expect(scores(top.text)).toEqual(shown(top.text));
        expect(scores(low.text)).toEqual(shown(low.text));
      }
  });

  it("gem_liked promise holds: every gem is either worn alone or has a companion", () => {
    for (const [y, m, d] of BIRTHS) {
      const r = engine.read(toBirth({ y, m, d, hh: 9, mm: 0, pv: "เชียงใหม่", sex: "female" }), "balance");
      for (const { id } of GEMS) {
        const g = r.gems.find((x) => x.id === id)!;
        const pair = companion(r, g);
        if (wearable(g)) expect(pair).toBeNull();
        else expect(pair!.gem.id).not.toBe(id);
      }
    }
  });
});

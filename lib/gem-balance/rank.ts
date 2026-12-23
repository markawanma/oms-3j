// GEM BALANCE — ส่วนจัดอันดับพลอยของ analyse() (engine v0.5) ตัดออกมาตรงตัว · pure ไม่ import lunar
// สูตรต้องตรงกับ docs/3j-jewelry/analytics/gem-balance-prototype/engine.js (golden test: engine.test.ts)

export const ENGINE_VERSION = "gb-0.5";
export const EL = ["wood", "fire", "earth", "metal", "water"] as const; // each generates the next one
export type Element = (typeof EL)[number];
export type Level = "strong" | "balanced" | "weak";
export type Climate = "fire" | "water" | null;
export type Status = "recommended" | "suitable" | "caution" | "not_recommended";
export type Reason = "supports_strong" | "supports_weak" | "supports_balanced" | "season" | "goal";
export type GemId = "peridot" | "garnet" | "amethyst" | "citrine" | "white_topaz" | "blue_topaz";

export interface Gem {
  id: GemId;
  name: string;
  th: string;
  element: Element;
  symbolic_polarity?: "yang" | "yin";
}

export const GEMS: readonly Gem[] = [
  { id: "peridot", name: "Peridot", th: "เพริดอต", element: "wood" },
  { id: "garnet", name: "Garnet", th: "โกเมน", element: "fire", symbolic_polarity: "yang" },
  { id: "amethyst", name: "Amethyst", th: "อเมทิสต์", element: "fire", symbolic_polarity: "yin" },
  { id: "citrine", name: "Citrine", th: "ซิทริน", element: "earth" },
  { id: "white_topaz", name: "White Topaz", th: "โทแพซขาว", element: "metal" },
  { id: "blue_topaz", name: "Blue Topaz", th: "บลูโทแพซ", element: "water" },
];

// Intention -> element relative to the Day Master (0 peer, 1 output, 2 wealth, 3 officer, 4 resource)
// null = no BaZi element is claimed for this goal
export const GOAL = { balance: null, love: null, wealth: 2, career: 3, expression: 1, learning: 4, confidence: null, focus: null } as const;
export type Goal = keyof typeof GOAL;
// ความรัก = ธาตุคู่ครองตามปาจื้อ (เจ้าของเลือก 23 ธ.ค. 69): ชาย = ธาตุทรัพย์ (2) · หญิง = ธาตุงาน (3)
// 🔴 เพศใช้คำนวณในเครื่องเท่านั้น ห้ามส่ง/เก็บ — server เรียกไม่ใส่ sex ผลของ love จึงเท่าดวงเดิม
export type Sex = "male" | "female";
const SPOUSE: Record<Sex, number> = { male: 2, female: 3 };
export const isGoal = (g: unknown): g is Goal => typeof g === "string" && Object.hasOwn(GOAL, g);

// Goal -> which of two gems of the SAME element comes first. Never changes a status. (GEM BALANCE rule)
const POLARITY: Partial<Record<Goal, "yang" | "yin">> = { confidence: "yang", wealth: "yang", career: "yang", expression: "yang", focus: "yin", learning: "yin" };
export const RANK: Record<Status, number> = { recommended: 0, suitable: 1, caution: 2, not_recommended: 3 };

export interface RankedGem {
  id: GemId;
  element: Element;
  status: Status;
  why: Reason[];
  lead: boolean;
}

export function rankBalanceGems(dm: number, level: Level, climate: Climate, goal: Goal, sex?: Sex) {
  if (!isGoal(goal)) throw new Error("unknown goal: " + goal);
  const roles = { strong: [1, 2, 3], weak: [4, 0], balanced: [] as number[] }[level];
  const useful: Element[] = roles.map((r) => EL[(dm + r) % 5]);
  const rel = goal === "love" && sex ? SPOUSE[sex] : GOAL[goal];
  const goalElement: Element | null = rel === null ? null : EL[(dm + rel) % 5];
  const gems: RankedGem[] = GEMS.map((g) => {
    const why: Reason[] = [];
    const fit = useful.includes(g.element), warm = g.element === climate, aim = g.element === goalElement;
    if (fit) why.push(`supports_${level}`);
    if (warm) why.push("season");
    if (aim) why.push("goal");
    let status: Status;
    // A goal alone never makes a gem 'recommended' (master spec 5.3)
    if (level === "balanced") status = warm ? "recommended" : "suitable";
    else if (fit) status = warm || aim ? "recommended" : "suitable";
    else status = warm || aim ? "caution" : "not_recommended";
    const lead = Boolean(g.symbolic_polarity) && g.symbolic_polarity === POLARITY[goal];
    return { id: g.id, element: g.element, status, why, lead };
  });
  // Best first; ties: more reasons, then polarity. Equal gems keep the catalogue order and are flagged as a tie.
  const cmp = (x: RankedGem, y: RankedGem) => RANK[x.status] - RANK[y.status] || y.why.length - x.why.length || Number(y.lead) - Number(x.lead);
  gems.sort(cmp);
  const top = gems.filter((g) => cmp(gems[0], g) === 0).map((g) => g.id);
  return { useful, goalElement, gems, top };
}

import type { ReactNode } from "react";

// ภาพสัตว์ 12 นักษัตร + ไอคอน วาดเองเป็น SVG ล้วน (ไม่มีรูปจากภายนอก) · เรียงตาม ชวด…กุน
const INK = "#3a2a22";
const dot = (x: number, y: number, r = 2.4) => <circle cx={x} cy={y} r={r} fill={INK} />;
const eyes = (y = 32, dx = 7) => <>{dot(32 - dx, y)}{dot(32 + dx, y)}</>;
const line = (d: string, c = INK, w = 2) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const fill = (d: string, c: string) => <path d={d} fill={c} />;
const oval = (cx: number, cy: number, rx: number, ry: number, c: string) => <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={c} />;

const ANIMAL_ART: ReactNode[] = [
  // ชวด
  <>{oval(17, 19, 11, 11, "#9aa3ad")}{oval(47, 19, 11, 11, "#9aa3ad")}{oval(17, 19, 6, 6, "#f2b8c0")}{oval(47, 19, 6, 6, "#f2b8c0")}{fill("M32 56C20 50 14 42 14 34c0-10 8-17 18-17s18 7 18 17c0 8-6 16-18 22z", "#b9c1ca")}{eyes(34)}{oval(32, 50, 4, 3, "#e8808f")}{line("M24 45 12 43M24 49 13 52M40 45 52 43M40 49 51 52", INK, 1.4)}</>,
  // ฉลู
  <>{line("M18 22C8 22 6 14 9 7M46 22c10 0 12-8 9-15", "#c9a15a", 5)}{oval(11, 29, 8, 5, "#8d5f43")}{oval(53, 29, 8, 5, "#8d5f43")}{oval(32, 33, 18, 20, "#a8714f")}{oval(32, 46, 15, 11, "#f1cdb0")}{eyes(29, 8)}{dot(27, 46, 2.6)}{dot(37, 46, 2.6)}{line("M27 52q5 3 10 0")}</>,
  // ขาล
  <>{oval(15, 17, 8, 8, "#ef8f2f")}{oval(49, 17, 8, 8, "#ef8f2f")}{oval(15, 17, 4, 4, "#fbe0c3")}{oval(49, 17, 4, 4, "#fbe0c3")}{oval(32, 35, 22, 21, "#f4a03c")}{oval(32, 45, 13, 10, "#fff3e2")}{line("M32 15v9M25 16l2 7M39 16l-2 7M11 32l8 2M12 41l8-1M53 32l-8 2M52 41l-8-1", INK, 2.6)}{eyes(33, 9)}{fill("M28 40h8l-4 5z", INK)}{line("M32 45v3q-3 3-6 1M32 48q3 3 6 1", INK, 1.6)}</>,
  // เถาะ
  <>{oval(22, 16, 7, 15, "#f4ecea")}{oval(42, 16, 7, 15, "#f4ecea")}{oval(22, 16, 3, 10, "#f2b8c0")}{oval(42, 16, 3, 10, "#f2b8c0")}{oval(32, 40, 19, 17, "#fbf7f5")}{eyes(37, 8)}{oval(32, 44, 3.5, 2.5, "#e8808f")}{line("M32 46v3q-3 3-6 1M32 49q3 3 6 1", INK, 1.6)}{oval(19, 44, 4, 3, "#f8d3d8")}{oval(45, 44, 4, 3, "#f8d3d8")}</>,
  // มะโรง
  <>{line("M22 18 16 5M19 12l-8-2M42 18l6-13M45 12l8-2", "#c9972b", 4)}{fill("M10 26l8-4-2 10zM54 26l-8-4 2 10zM9 38l9-3-4 9zM55 38l-9-3 4 9z", "#e0b23c")}{oval(32, 31, 18, 17, "#3f9d6d")}{oval(32, 46, 14, 11, "#6cc08f")}{oval(24, 28, 5, 5, "#fff")}{oval(40, 28, 5, 5, "#fff")}{dot(24, 29)}{dot(40, 29)}{dot(27, 44, 2)}{dot(37, 44, 2)}{line("M24 51q8 4 16 0")}{line("M19 44C10 44 9 52 5 52M45 44c9 0 10 8 14 8", "#c9972b", 2)}</>,
  // มะเส็ง
  <>{line("M12 52c0-10 40-4 40-14S16 34 18 25c1-5 8-6 14-6", "#5aa84f", 9)}{line("M12 52h30", "#5aa84f", 9)}{oval(37, 18, 11, 9, "#6fbf62")}{dot(39, 15)}{line("M48 20h8M56 20l4-3M56 20l4 3", "#d0433b", 2)}{dot(22, 40, 1.8)}{dot(34, 37, 1.8)}{dot(45, 40, 1.8)}</>,
  // มะเมีย
  <>{fill("M18 20 16 4l13 10zM46 20l2-16-13 10z", "#a35f35")}{fill("M32 10c-14 4-20 16-20 30l10-10 4-14z", "#4b2c1c")}{fill("M32 12c11 0 17 9 17 20 0 6-3 9-3 15 0 7-6 11-14 11s-14-4-14-11c0-6-3-9-3-15 0-11 6-20 17-20z", "#bb7241")}{oval(32, 48, 13, 10, "#e8c3a0")}{fill("M32 10c-7 3-9 8-9 14 6-1 11-5 13-12z", "#4b2c1c")}{eyes(31, 9)}{dot(27, 49, 2.2)}{dot(37, 49, 2.2)}</>,
  // มะแม
  <>{line("M23 18C18 4 4 8 7 20c2 7 10 6 9 0M41 18c5-14 19-10 16 2-2 7-10 6-9 0", "#c9a15a", 5)}{oval(12, 32, 9, 4.5, "#e6dccb")}{oval(52, 32, 9, 4.5, "#e6dccb")}{fill("M32 15c10 0 16 7 16 16 0 11-8 22-16 22s-16-11-16-22c0-9 6-16 16-16z", "#f6efe2")}{eyes(31)}{fill("M28 42h8l-4 4z", "#c98b7a")}{line("M32 46v3")}{fill("M27 52h10l-5 11z", "#d9cbb2")}</>,
  // วอก
  <>{oval(10, 32, 8, 9, "#8a5a3b")}{oval(54, 32, 8, 9, "#8a5a3b")}{oval(10, 32, 4, 5, "#f0c9a2")}{oval(54, 32, 4, 5, "#f0c9a2")}{oval(32, 32, 21, 22, "#9b6743")}{oval(25, 29, 10, 10, "#f5d3ac")}{oval(39, 29, 10, 10, "#f5d3ac")}{oval(32, 42, 15, 12, "#f5d3ac")}{eyes(30)}{dot(29, 39, 1.5)}{dot(35, 39, 1.5)}{line("M24 45q8 7 16 0")}</>,
  // ระกา
  <>{fill("M22 18c-4-12 6-14 8-6 1-10 12-9 10 1 8-6 13 2 6 9z", "#d0433b")}{oval(32, 36, 19, 21, "#fbf3e3")}{eyes(31, 8)}{fill("M24 38h16l-8 12z", "#f0a524")}{line("M25 39h14", "#c47f10", 1.6)}{fill("M28 48c-5 5-3 12 1 11s4-6 3-9zM36 48c5 5 3 12-1 11s-4-6-3-9z", "#d0433b")}</>,
  // จอ
  <>{oval(32, 34, 19, 20, "#e2b878")}{fill("M17 17C6 15 3 30 9 40c5 6 11 0 11-8zM47 17c11-2 14 13 8 23-5 6-11 0-11-8z", "#8d5f37")}{oval(32, 44, 12, 10, "#fbeeda")}{eyes(30, 8)}{oval(32, 40, 5, 3.6, INK)}{line("M32 44v3q-3 3-6 1M32 47q3 3 6 1", INK, 1.6)}{fill("M29 50h6v4a3 3 0 0 1-6 0z", "#e8707c")}</>,
  // กุน
  <>{fill("M12 26 10 8l18 9zM52 26l2-18-18 9z", "#e98f9c")}{oval(32, 35, 22, 21, "#f5b2bc")}{eyes(29, 10)}{oval(32, 42, 12, 9, "#ec8f9d")}{oval(28, 42, 2, 3.4, INK)}{oval(36, 42, 2, 3.4, INK)}{oval(16, 40, 4, 3, "#f08a9a")}{oval(48, 40, 4, 3, "#f08a9a")}</>,
];

export function AnimalArt({ index, size = 64 }: { index: number; size?: number }) {
  return <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">{ANIMAL_ART[index]}</svg>;
}

const ICONS = {
  temple: "M4 10h16L12 4zM6 10v9M10 10v9M14 10v9M18 10v9M3 20h18",
  gem: "M6 4h12l4 6-10 11L2 10zM2 10h20M9 10l3 11 3-11M9 10l3-6 3 6",
  heart: "M12 20C5 15 3 11 3 8a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 3-2 7-9 12z",
  alert: "M12 3 2 20h20zM12 9v5M12 17v.5",
  half: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v18M12 8h7M12 12h9M12 16h7",
  check: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6",
} as const;

export function Icon({ name, size = 24 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={ICONS[name]} />
    </svg>
  );
}

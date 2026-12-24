// lunar-javascript 1.7.9 ไม่มี type มาให้ — ประกาศเฉพาะ method ที่ engine.ts ใช้
declare module "lunar-javascript" {
  export interface EightChar {
    setSect(sect: number): void;
    getYear(): string;
    getMonth(): string;
    getDay(): string;
    getTime(): string;
    getYun(gender: 0 | 1): { getDaYun(): { getStartYear(): number; getGanZhi(): string }[] };
  }
  export interface Lunar {
    getEightChar(): EightChar;
    getMonth(): number;
    getDay(): number;
  }
  export const Solar: {
    fromYmdHms(y: number, m: number, d: number, hh: number, mm: number, ss: number): { getLunar(): Lunar };
  };
}

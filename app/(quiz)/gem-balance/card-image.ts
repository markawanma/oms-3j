// การ์ดผลเป็นรูป 1080 x 1350 · 🔴 ไม่มีวันเกิด เวลา หรือจังหวัดบนรูป (รับเฉพาะ Reading ส่วนที่วาด)
import { ECOL, GEM_COLOR, HAN, STEM_CHARS, STEM_IMAGE, TH } from "@/lib/gem-balance/copy";
import type { Reading } from "@/lib/gem-balance/engine";
import { EL, GEMS, type GemId } from "@/lib/gem-balance/rank";
import { GEM_URI, STEM_URI } from "./_components/art";

export type CardData = Pick<Reading, "dayMaster" | "top" | "shares"> & { recommended: boolean };

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

/** serif/sans = font-family ที่อ่านจาก element ในหน้า (next/font เปลี่ยนชื่อ family) */
export async function makeCard(r: CardData, SERIF: string, SANS: string): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext("2d");
  if (!x) throw new Error("canvas not supported");
  try {
    await Promise.all([`600 60px ${SERIF}`, `400 30px ${SANS}`, `600 30px ${SANS}`].map((f) => document.fonts.load(f, "พลอย Gem")));
  } catch {}
  const k = STEM_CHARS.indexOf(r.dayMaster.stem), me = r.dayMaster.element, n = r.top.length;
  const T = (t: string, px: number, py: number, font: string, col: string, al: CanvasTextAlign = "left") => {
    x.font = font;
    x.fillStyle = col;
    x.textAlign = al;
    x.fillText(t, px, py);
  };
  const box = (a: number, b: number, w: number, h: number, q: number, col: string) => {
    x.fillStyle = col;
    x.beginPath();
    if (x.roundRect) x.roundRect(a, b, w, h, q);
    else x.rect(a, b, w, h);
    x.fill();
  };
  x.fillStyle = "#FBF7F2";
  x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = "#8E1519";
  x.fillRect(0, 0, 1080, 690);
  T("GEM BALANCE", 540, 92, `600 34px ${SANS}`, "#F3D3B0", "center");
  T(r.recommended ? "พลอยแนะนำของฉัน" : "พลอยที่เหมาะกับฉัน", 540, 182, `600 66px ${SERIF}`, "#FFF6EF", "center");
  const cell = Math.min(330, 960 / n), size = n === 1 ? 300 : Math.min(250, cell - 22), mid = 385;
  for (let i = 0; i < n; i++) {
    const gem = GEMS.find((g) => g.id === r.top[i])!;
    const cx = 540 + (i - (n - 1) / 2) * cell;
    x.fillStyle = "#F3D9B8";
    x.beginPath();
    x.arc(cx, mid, size * 0.47 + 5, 0, 7);
    x.fill();
    x.drawImage(await load(GEM_URI[gem.id]), cx - size / 2, mid - size / 2, size, size);
    T(gem.th, cx, 598, `600 ${n < 4 ? 50 : n < 6 ? 32 : 28}px ${SERIF}`, "#FFF6EF", "center");
    T(n < 4 ? `${gem.name} · ธาตุ${TH[gem.element]}` : `ธาตุ${TH[gem.element]}`, cx, 645, `400 ${n < 4 ? 30 : n < 6 ? 28 : 26}px ${SANS}`, "#F3D3B0", "center");
  }
  box(72, 736, 136, 136, 30, "#F1E6D6");
  x.drawImage(await load(STEM_URI[k]), 86, 750, 108, 108);
  T(`${r.dayMaster.stem}${HAN[me]} ${TH[me]}${k % 2 ? "หยิน" : "หยาง"}`, 240, 800, `600 56px ${SERIF}`, "#2B1E1E");
  T(`ธาตุประจำตัวฉัน เปรียบเหมือน${STEM_IMAGE[k]}`, 240, 854, `400 32px ${SANS}`, "#5C4D49");
  EL.forEach((e, i) => {
    const y = 950 + i * 52;
    T(TH[e], 72, y, `600 32px ${SANS}`, "#2B1E1E");
    box(170, y - 23, 730, 24, 12, "#EFE1D8");
    if (r.shares[e]) box(170, y - 23, Math.max(24, (730 * r.shares[e]) / 100), 24, 12, ECOL[e]);
    T(`${r.shares[e]}%`, 1008, y, `600 32px ${SANS}`, "#2B1E1E", "right");
  });
  try {
    const logo = await load("/3j-logo.png");
    x.drawImage(logo, 72, 1218, (96 * logo.width) / logo.height, 96);
  } catch {
    T("3J Jewelry", 72, 1282, `600 38px ${SERIF}`, "#8E1519");
  }
  T("เป็นความเชื่อส่วนบุคคล", 1008, 1256, `400 28px ${SANS}`, "#5C4D49", "right");
  T("โปรดใช้วิจารณญาณ", 1008, 1296, `400 28px ${SANS}`, "#5C4D49", "right");
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("toBlob failed"))), "image/png"));
}

export interface YearCardData {
  year: number; // พ.ศ.
  yearAnimal: string;
  bornAnimal: string;
  verdict: string; // ผลตามปีเกิด
  bazi: string; // ผลตามปาจื้อ
  clash: boolean;
  gem: GemId;
}

/** รูป 9:16 สำหรับ Story/Reels/TikTok · ข้อความอยู่ในช่วง y 285-1635 (ครอป 4:5 ยังครบ) · 🔴 ไม่มีลิงก์/LINE/QR (TikTok ห้ามพาออกนอกแพลตฟอร์ม) */
export async function makeYearCard(d: YearCardData, SERIF: string, SANS: string): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1920;
  const x = c.getContext("2d");
  if (!x) throw new Error("canvas not supported");
  try {
    await Promise.all([`600 60px ${SERIF}`, `400 30px ${SANS}`, `600 30px ${SANS}`].map((f) => document.fonts.load(f, "พลอย Gem")));
  } catch {}
  const gem = GEMS.find((g) => g.id === d.gem)!, glow = GEM_COLOR[d.gem];
  const T = (t: string, y: number, font: string, col: string) => {
    x.font = font;
    x.fillStyle = col;
    x.textAlign = "center";
    x.fillText(t, 540, y, 920);
  };
  const bg = x.createLinearGradient(0, 0, 0, 1920);
  bg.addColorStop(0, "#141833");
  bg.addColorStop(1, "#2A1B3D");
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1920);
  // ดาวพื้นหลัง (ตำแหน่งคงที่ ไม่สุ่ม)
  x.fillStyle = "#F3D9A4";
  for (let i = 0; i < 90; i++) {
    x.globalAlpha = 0.15 + (i % 5) * 0.1;
    x.beginPath();
    x.arc((i * 467) % 1080, (i * 863) % 1920, 1 + (i % 3), 0, 7);
    x.fill();
  }
  const halo = x.createRadialGradient(540, 1175, 40, 540, 1175, 430);
  halo.addColorStop(0, glow);
  halo.addColorStop(1, "rgba(20,24,51,0)");
  x.globalAlpha = 0.55;
  x.fillStyle = halo;
  x.fillRect(0, 745, 1080, 860);
  x.globalAlpha = 1;
  x.strokeStyle = "#C9A45C";
  x.lineWidth = 3;
  x.strokeRect(44, 44, 992, 1832);
  x.lineWidth = 1;
  x.strokeRect(60, 60, 960, 1800);

  T("GEM BALANCE · ดูดวงปาจื้อ BaZi", 325, `600 36px ${SANS}`, "#C9A45C");
  T(`ปี ${d.year} ปี${d.yearAnimal}`, 430, `600 82px ${SERIF}`, "#FFF6EF");
  T(`ฉันเกิดปี${d.bornAnimal}`, 500, `400 40px ${SANS}`, "#D9D4E8");
  T(d.verdict, 670, `600 ${d.clash ? 160 : 150}px ${SERIF}`, d.clash ? "#F5C86A" : "#9FE0B8");
  T(`ตามปาจื้อ: ${d.bazi}`, 760, `600 46px ${SANS}`, "#FFF6EF");
  T("พลอยประจำปีของฉัน", 885, `400 40px ${SANS}`, "#C9A45C");
  x.drawImage(await load(GEM_URI[d.gem]), 320, 955, 440, 440);
  T(gem.th, 1480, `600 86px ${SERIF}`, "#FFF6EF");
  T(`${gem.name} · ธาตุ${TH[gem.element]}`, 1535, `400 36px ${SANS}`, "#D9D4E8");
  try {
    const logo = await load("/3j-logo.png");
    const w = (80 * logo.width) / logo.height;
    x.fillStyle = "#FBF7F2";
    x.beginPath();
    if (x.roundRect) x.roundRect(540 - w / 2 - 28, 1565, w + 56, 104, 52);
    else x.rect(540 - w / 2 - 28, 1565, w + 56, 104);
    x.fill();
    x.drawImage(logo, 540 - w / 2, 1577, w, 80);
  } catch {
    T("3J Jewelry", 1630, `600 44px ${SERIF}`, "#FFF6EF");
  }
  T("เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ", 1725, `400 28px ${SANS}`, "#A9A3C2");
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("toBlob failed"))), "image/png"));
}

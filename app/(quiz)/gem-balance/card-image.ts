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

/** รูป 9:16 สำหรับ Story/Reels/TikTok · โลโก้อยู่บนสุด ส่วนข้อความผลอยู่กลางภาพ · 🔴 ไม่มีลิงก์/LINE/QR (TikTok ห้ามพาออกนอกแพลตฟอร์ม) */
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
  const T = (t: string, y: number, font: string, col: string, px = 540) => {
    x.font = font;
    x.fillStyle = col;
    x.textAlign = "center";
    x.fillText(t, px, y, 920);
  };
  // ภาพพื้นหลังเป็นของปีนั้นๆ (ตอนนี้มีปีมะแมปีเดียว) · ปีอื่นหรือโหลดไม่ได้ = พื้นไล่สี
  const art = d.yearAnimal === "มะแม" ? await load("/gem-year-goat.jpg").catch(() => null) : null;
  if (art) x.drawImage(art, 0, 0, 1080, 1920);
  else {
    const bg = x.createLinearGradient(0, 0, 0, 1920);
    bg.addColorStop(0, "#141833");
    bg.addColorStop(1, "#2A1B3D");
    x.fillStyle = bg;
    x.fillRect(0, 0, 1080, 1920);
    x.strokeStyle = "#C9A45C";
    x.lineWidth = 3;
    x.strokeRect(44, 44, 992, 1832);
  }
  // โลโก้ด้านบน ย้อมสีทอง (โลโก้จริงสีแดงเข้ม จมบนพื้นกรมท่า)
  try {
    const logo = await load("/3j-logo.png");
    const h = 150, w = (h * logo.width) / logo.height;
    const tint = document.createElement("canvas");
    tint.width = Math.round(w);
    tint.height = h;
    const t = tint.getContext("2d")!;
    t.drawImage(logo, 0, 0, tint.width, h);
    t.globalCompositeOperation = "source-in";
    t.fillStyle = "#EBC77E";
    t.fillRect(0, 0, tint.width, h);
    x.drawImage(tint, 540 - tint.width / 2, 95);
  } catch {
    T("3J Jewelry", 200, `600 56px ${SERIF}`, "#EBC77E");
  }
  x.shadowColor = "rgba(10,8,30,0.85)";
  x.shadowBlur = 14;
  T("GEM BALANCE · ดูดวงปาจื้อ BaZi", 490, `600 36px ${SANS}`, "#EBC77E");
  T(`ปี ${d.year} ปี${d.yearAnimal}`, 595, `600 82px ${SERIF}`, "#FFF6EF");
  T(`ฉันเกิดปี${d.bornAnimal}`, 665, `400 40px ${SANS}`, "#D9D4E8");
  T(d.verdict, 850, `600 ${d.clash ? 160 : 150}px ${SERIF}`, d.clash ? "#F5C86A" : "#9FE0B8");
  T(`ตามปาจื้อ: ${d.bazi}`, 940, `600 46px ${SANS}`, "#FFF6EF");
  // พลอยอยู่ฝั่งซ้ายล่าง หลบแพะในภาพ
  const GX = 345;
  // แสงรอบเม็ดวาดแยกเป็นวงกลม: ถ้าใช้ shadow กับรูป SVG บน iPhone แสงจะออกมาเป็นกรอบสี่เหลี่ยม
  const halo = x.createRadialGradient(GX, 1265, 150, GX, 1265, 300);
  halo.addColorStop(0, `${glow}88`);
  halo.addColorStop(1, `${glow}00`);
  x.shadowColor = "transparent";
  x.fillStyle = halo;
  x.fillRect(GX - 300, 965, 600, 600);
  x.drawImage(await load(GEM_URI[d.gem]), GX - 185, 1080, 370, 370);
  x.shadowColor = "rgba(10,8,30,0.85)";
  x.shadowBlur = 14;
  T("พลอยเสริมประจำปีของฉัน", 1050, `400 40px ${SANS}`, "#EBC77E", GX);
  T(gem.th, 1540, `600 80px ${SERIF}`, "#FFF6EF", GX);
  T(`${gem.name} · ธาตุ${TH[gem.element]}`, 1595, `400 36px ${SANS}`, "#D9D4E8", GX);
  T("เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ", 1828, `400 28px ${SANS}`, "#D9D4E8");
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("toBlob failed"))), "image/png"));
}

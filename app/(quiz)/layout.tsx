import type { ReactNode } from "react";
import localFont from "next/font/local";

// app/(quiz)/layout.tsx — shell ของแบบทดสอบเลือกพลอย v2 (design doc §5).
//
// 🔴 กฎโครงสร้าง (design §1.2 — ดู lib/gem-quiz/config.ts หัวไฟล์สำหรับ
// รายละเอียดเต็ม): ไฟล์นี้และทุกไฟล์ใต้ app/(quiz)/** ห้าม import ไฟล์ที่มี
// "use server" (รวม lib/actions/**) เด็ดขาด ไม่ว่าทางตรงหรือทางอ้อม — หน้านี้
// ถูก exempt จาก auth gate ของ middleware.ts ถ้า Server Action หลุดเข้ามาใน
// module graph ของหน้านี้ มันจะรันได้โดยไม่ผ่าน middleware เลย
// code-reviewer: grep หา "use server" / "lib/actions" ใต้ app/(quiz)/ ต้องว่าง
// เสมอ — มี automated test ยืนยันแล้วที่ lib/gem-quiz/no-server-action-graph.test.ts
//
// ไม่มี header/footer คงที่เหมือน v1 — แต่ละจอ (_screens/*) ออกแบบ header ของ
// ตัวเองตาม mockup (QuizHeader สำหรับ Q1-Q5, custom header สำหรับ landing/
// result) เพราะ mockup ไม่มี header เดียวที่ใช้ร่วมกันได้ทุกจอ (บางจอมี back
// บางจอมี restart บางจอไม่มีอะไรเลย).
//
// ฟอนต์ self-host เป็นไฟล์ woff2 ใน app/fonts/ ผ่าน next/font/local (ไม่มี <link> ไป
// fonts.googleapis.com และ build ไม่ดึงจาก Google). 3 ตระกูล เฉพาะ weight/subset ที่ใช้จริงตาม
// mockup (Quiz.dc.html: Cormorant 500/600 + italic, Noto Serif Thai 500/600, IBM Plex Sans Thai
// 400/500/600). next/font/local ใส่ unicode-range รายไฟล์ไม่ได้ → ตระกูลไทยโหลด 2 call (latin + thai)
// แล้วรวมเป็น stack ใน tailwind.config.ts (font-quiz-serif / font-quiz-sans = latin ก่อน thai).
const cormorantGaramond = localFont({
  // ไม่มี subset ไทย — ใช้กับตัวอักษรละติน/ตัวเลขเท่านั้น (wordmark, hero numerals, tagline); variable font 500-600
  src: [
    { path: "../fonts/cormorant-garamond/CormorantGaramond-latin-variable.woff2", weight: "500 600", style: "normal" },
    { path: "../fonts/cormorant-garamond/CormorantGaramond-latin-italic-variable.woff2", weight: "500 600", style: "italic" },
  ],
  display: "swap",
  preload: false,
  variable: "--font-gem-quiz-display",
});
const notoSerifThaiLatin = localFont({
  src: [{ path: "../fonts/noto-serif-thai/NotoSerifThai-latin-variable.woff2", weight: "500 600", style: "normal" }],
  display: "swap",
  adjustFontFallback: "Times New Roman",
  variable: "--font-gem-quiz-serif-latin",
});
const notoSerifThaiThai = localFont({
  src: [{ path: "../fonts/noto-serif-thai/NotoSerifThai-thai-variable.woff2", weight: "500 600", style: "normal" }],
  display: "swap",
  adjustFontFallback: false,
  variable: "--font-gem-quiz-serif-thai",
});
const ibmPlexSansThaiLatin = localFont({
  src: [
    { path: "../fonts/ibm-plex-sans-thai/IBMPlexSansThai-latin-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/ibm-plex-sans-thai/IBMPlexSansThai-latin-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/ibm-plex-sans-thai/IBMPlexSansThai-latin-600.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
  variable: "--font-gem-quiz-sans-latin",
});
const ibmPlexSansThaiThai = localFont({
  src: [
    { path: "../fonts/ibm-plex-sans-thai/IBMPlexSansThai-thai-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/ibm-plex-sans-thai/IBMPlexSansThai-thai-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/ibm-plex-sans-thai/IBMPlexSansThai-thai-600.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
  adjustFontFallback: false,
  variable: "--font-gem-quiz-sans-thai",
});

// Palette — O1 (design doc §9): แบรนด์เดิม #a2191d (= tailwind.config.ts's
// primary-600) แทน Burgundy #8F1015 ของแพ็กเกจต้นฉบับ. ประกาศเป็น CSS
// variable ที่นี่จุดเดียว (ทุก component ใต้ gem-quiz/** อ้างอิงผ่าน
// `[var(--gq-xxx)]` arbitrary value ของ Tailwind) — เปลี่ยนสีแบรนด์ทั้ง
// ฟีเจอร์นี้ = แก้บรรทัดเดียวที่นี่ ไม่ต้องไล่แก้ทุกไฟล์.
//
// burgundy / burgundy-dark / burgundy-soft / burgundy-border ดึงมาจาก scale
// ที่ derive ไว้แล้วใน tailwind.config.ts (primary-600/700/50/200) ตรงตามที่
// design doc สั่ง ("map #a2191d เป็นเฉด 600 ของ palette, derive เฉดเข้ม/อ่อน
// เอง") — ไม่ใช่เลขที่คิดขึ้นใหม่ลอยๆ ที่นี่. ส่วนที่เหลือ (ivory/text/border
// เฉยๆ) เป็นโทนกลางไม่ใช่สีแบรนด์ คงตามค่าของ mockup ตรงๆ.
const GEM_QUIZ_PALETTE_STYLE = {
  "--gq-burgundy": "#a2191d", // primary-600 — CTA/progress/selected border (mockup เดิม #8F1015)
  "--gq-burgundy-dark": "#801418", // primary-700 — headings/hover (mockup เดิม #650A0D)
  "--gq-burgundy-soft": "#faf5f5", // primary-50 — การ์ด/แถบพื้นหลังอ่อน (mockup เดิม #FBF2F2)
  "--gq-burgundy-border": "#ebcbcc", // primary-200 — เส้นขอบอ่อนรอบพื้นบัง burgundy-soft (mockup เดิม #E3CFCF)
  "--gq-ivory": "#FAF8F4",
  "--gq-text": "#292929",
  "--gq-text-muted": "#6F6A66",
  "--gq-text-faint": "#736C67",
  "--gq-border": "#E5E1DC",
  "--gq-border-soft": "#EEE7E1",
  "--gq-divider": "#F1EDE8",
} as React.CSSProperties;

export default function QuizLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${cormorantGaramond.variable} ${notoSerifThaiLatin.variable} ${notoSerifThaiThai.variable} ${ibmPlexSansThaiLatin.variable} ${ibmPlexSansThaiThai.variable} font-quiz-sans min-h-screen bg-[var(--gq-ivory)] text-[var(--gq-text)]`}
      style={GEM_QUIZ_PALETTE_STYLE}
    >
      {/* Mobile (ต่ำกว่า sm): เต็มจอ 375-430px ตามที่ใช้งานจริงบนมือถือ, ไม่มี
          การ์ด/เงา/ขอบ. Desktop (sm ขึ้นไป): การ์ด 500-600px กลางจอ ลอยอยู่บน
          พื้น ivory รอบๆ (design §5). ไม่ล็อกความสูงคงที่ — ปล่อยให้แต่ละจอ
          (โดยเฉพาะ ResultScreen ที่เนื้อหายาว) ไหลตามเนื้อหาธรรมชาติ. */}
      <div className="mx-auto w-full max-w-[560px] sm:py-10">
        <main className="relative flex min-h-screen w-full flex-col bg-white sm:min-h-0 sm:overflow-hidden sm:rounded-[28px] sm:border sm:border-[var(--gq-border)] sm:shadow-xl sm:shadow-black/5">
          {children}
        </main>
      </div>
    </div>
  );
}

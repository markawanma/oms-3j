import type { ReactNode } from "react";
import type { HubTool } from "@/lib/tools-hub/config";

// ToolCover — ภาพปกของการ์ดในหน้ารวมเครื่องมือ · SVG วาดเอง (ไม่โหลดรูป เปิดเร็วใน LINE browser)
// แต่ละเครื่องมือต่างกันทั้งพื้น เรื่อง และองค์ประกอบ · ห้ามใส่ <text> (เทสต์อ่าน textContent หาราคา/คำต้องห้าม)

const ART: Record<HubTool["id"], { box: string; bg: string; art: ReactNode }> = {
  // กลางคืน + ห้าธาตุ (สีชุดเดียวกับกราฟใน /gem-balance)
  "gem-balance": {
    box: "0 0 360 180",
    bg: "#241317",
    art: (
      <>
        {[[24, 30], [60, 142], [92, 52], [270, 26], [316, 98], [338, 154], [44, 92], [296, 60]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#E9C46A" opacity="0.7" />
        ))}
        <circle cx="180" cy="92" r="66" fill="none" stroke="#E9C46A" strokeOpacity="0.45" />
        <path d="M180 26 219 146 117 72h126l-102 74z" fill="none" stroke="#E9C46A" strokeWidth="1.5" strokeOpacity="0.7" />
        {[[180, 26, "#C23B22"], [243, 72, "#B98312"], [219, 146, "#8B98A0"], [141, 146, "#2C78B0"], [117, 72, "#5E8C31"]].map(([x, y, c]) => (
          <g key={c}>
            <circle cx={x} cy={y} r="19" fill={c as string} opacity="0.3" />
            <circle cx={x} cy={y} r="12" fill={c as string} stroke="#F6E7C1" strokeWidth="1.5" />
          </g>
        ))}
        <circle cx="180" cy="92" r="17" fill="#F6E7C1" />
        <path d="M180 75a17 17 0 0 1 0 34 8.500 8.500 0 0 1 0-17 8.500 8.500 0 0 0 0-17z" fill="#241317" />
      </>
    ),
  },
  // พื้นครีม + ไม้บรรทัดใหญ่ + แหวนกับเหรียญ
  "ring-size": {
    box: "0 0 360 120",
    bg: "#F6E9CF",
    art: (
      <>
        <rect y="80" width="360" height="40" fill="#E8C87E" />
        {Array.from({ length: 37 }, (_, i) => (
          <path key={i} d={`M${i * 10} 80v${i % 5 === 0 ? 22 : 12}`} stroke="#6B4A12" strokeWidth="1.5" />
        ))}
        <circle cx="132" cy="44" r="30" fill="none" stroke="#7A1F2B" strokeWidth="7" />
        <path d="M105 44h54M112 38l-7 6 7 6M152 38l7 6-7 6" fill="none" stroke="#7A1F2B" strokeWidth="2" />
        <circle cx="228" cy="44" r="30" fill="#C9A24B" />
        <circle cx="228" cy="44" r="20" fill="#DADDE0" />
      </>
    ),
  },
  // พื้นน้ำเงิน + พลอยหลายรูปทรง
  "gem-quiz": {
    box: "0 0 360 120",
    bg: "#1F3A63",
    art: (
      <>
        <path d="M62 34h34l14 18-31 40-31-40z" fill="#E5566B" />
        <path d="M48 52h62M62 34l6 18 11 40 11-40 6-18" fill="none" stroke="#fff" strokeOpacity="0.6" />
        <ellipse cx="156" cy="66" rx="25" ry="34" fill="#35B39A" />
        <path d="M156 32v68M131 66h50M139 42l34 48M173 42l-34 48" stroke="#fff" strokeOpacity="0.4" />
        <path d="M220 24l28 28-28 44-28-44z" fill="#F2B84B" />
        <path d="M192 52h56M220 24v72" stroke="#fff" strokeOpacity="0.5" />
        <circle cx="296" cy="64" r="28" fill="#9B7BD4" />
        <path d="M296 46l16 9v18l-16 9-16-9V55z" fill="#B79BE6" />
        {[[30, 24], [122, 18], [268, 22], [336, 98]].map(([x, y]) => (
          <path key={x} d={`M${x} ${y - 8}l2 6 6 2-6 2-2 6-2-6-6-2 6-2z`} fill="#fff" />
        ))}
      </>
    ),
  },
  // พื้นเขียวเข้ม + แหวนเงินวงใหญ่ครอปชิด พลอยสี
  "ring-builder": {
    box: "0 0 360 120",
    bg: "#14433A",
    art: (
      <>
        <circle cx="250" cy="142" r="100" fill="none" stroke="#C8CED3" strokeWidth="20" />
        <circle cx="250" cy="142" r="106" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="2" />
        <path d="M222 30l12-18h32l12 18-28 28z" fill="#3D7FD6" />
        <path d="M222 30h56M234 12l4 18 12 28 12-28 4-18" fill="none" stroke="#fff" strokeOpacity="0.6" />
        {[["#E5566B", 44], ["#F2B84B", 78], ["#9B7BD4", 112]].map(([c, x]) => (
          <circle key={c} cx={x} cy="62" r="13" fill={c as string} stroke="#fff" strokeWidth="2" />
        ))}
      </>
    ),
  },
  // พิมพ์เขียว + แบบจี้ + ดินสอ
  "oem-estimate": {
    box: "0 0 360 120",
    bg: "#E7EEF5",
    art: (
      <>
        {Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${20 + i * 20} 0v120`} stroke="#BCD0E2" />)}
        {[20, 40, 60, 80, 100].map((y) => <path key={y} d={`M0 ${y}h360`} stroke="#BCD0E2" />)}
        <g fill="none" stroke="#1D4F7C" strokeWidth="2">
          <circle cx="140" cy="22" r="9" />
          <path d="M140 31c22 24 34 38 34 52a34 26 0 0 1-68 0c0-14 12-28 34-52z" />
          <circle cx="140" cy="84" r="13" />
          <path d="M190 31v78M185 31h10M185 109h10" strokeDasharray="4 3" />
        </g>
        <g transform="rotate(-38 268 62)">
          <rect x="214" y="53" width="96" height="18" fill="#E0A22E" />
          <path d="M214 53l-26 9 26 9z" fill="#F1D3A8" />
          <path d="M196 59l-8 3 8 3z" fill="#2B2B2B" />
          <rect x="310" y="53" width="14" height="18" fill="#C25B6B" />
        </g>
      </>
    ),
  },
};

export function ToolCover({ id }: { id: HubTool["id"] }) {
  const { box, bg, art } = ART[id];
  return (
    <svg data-cover={id} viewBox={box} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" className={`block w-full ${id === "gem-balance" ? "h-[180px]" : "h-[120px]"}`}>
      <rect x="-200" y="-100" width="760" height="380" fill={bg} />
      {art}
    </svg>
  );
}

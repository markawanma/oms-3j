// กราฟใยแมงมุมห้าธาตุ: ธาตุประจำตัวอยู่บนสุด วนตามลำดับธาตุก่อเกิด (ไม้→ไฟ→ดิน→ทอง→น้ำ)
import { ECOL, TH } from "@/lib/gem-balance/copy";
import { EL, type Element } from "@/lib/gem-balance/rank";

const CX = 170, CY = 152, R = 90;

/** labels เรียงตามมุม เริ่มจากธาตุประจำตัว */
export function ElementRadar({ values, me, labels }: { values: Record<Element, number>; me: Element; labels: string[] }) {
  const order = EL.map((_, i) => EL[(EL.indexOf(me) + i) % 5]);
  // ขอบนอก = 40% หรือหลักสิบถัดไปของค่าที่มากที่สุด
  const max = Math.max(40, Math.ceil(Math.max(...EL.map((e) => values[e])) / 10) * 10);
  const at = (i: number, radius: number) => {
    const a = ((i * 72 - 90) * Math.PI) / 180;
    return [Math.round((CX + radius * Math.cos(a)) * 10) / 10, Math.round((CY + radius * Math.sin(a)) * 10) / 10] as const;
  };
  const shape = (radius: (e: Element) => number) => order.map((e, i) => at(i, radius(e)).join(",")).join(" ");
  return (
    <figure className="grid gap-1">
      <svg viewBox="0 0 340 300" className="mx-auto w-full max-w-[400px]" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => <polygon key={n} points={shape(() => (R * n) / 4)} fill="none" stroke="var(--gq-border)" />)}
        {order.map((e, i) => <line key={e} x1={CX} y1={CY} x2={at(i, R)[0]} y2={at(i, R)[1]} stroke="var(--gq-border)" />)}
        <polygon points={shape((e) => (R * values[e]) / max)} fill="var(--gq-burgundy)" fillOpacity="0.16" stroke="var(--gq-burgundy)" strokeWidth="2.5" strokeLinejoin="round" />
        {order.map((e, i) => {
          const [x, y] = at(i, (R * values[e]) / max), [lx, ly] = at(i, R + 30);
          return (
            <g key={e}>
              <circle cx={x} cy={y} r="5.5" fill={ECOL[e]} stroke="#fff" strokeWidth="2" />
              <text x={lx} y={ly - 3} textAnchor="middle" fontSize="15" fontWeight="600" fill="currentColor">{labels[i]}</text>
              <text x={lx} y={ly + 15} textAnchor="middle" fontSize="14" fill="var(--gq-text-muted)">{labels[i].endsWith(TH[e]) ? "" : `${TH[e]} `}{values[e]}%</text>
            </g>
          );
        })}
      </svg>
      <ul className="sr-only">
        {order.map((e, i) => <li key={e}>{labels[i]}: ธาตุ{TH[e]} {values[e]}%{e === me ? " (ธาตุคุณ)" : ""}</li>)}
      </ul>
    </figure>
  );
}

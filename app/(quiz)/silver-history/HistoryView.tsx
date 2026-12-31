"use client";

import { useState } from "react";
import { segments, SIZES, type HistoryRow, type SizeKey } from "@/lib/silver-history/sizes";

const W = 520;
const H = 260;
const PAD = { l: 68, r: 12, t: 16, b: 34 };

const baht = (n: number) => n.toLocaleString("th-TH");
const day = (iso: string, year = false) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("th-TH", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });

export function HistoryView({ rows }: { rows: HistoryRow[] }) {
  const [size, setSize] = useState<SizeKey>("b1");
  const [active, setActive] = useState<number | null>(null);
  const meta = SIZES.find((s) => s.key === size)!;
  const points = rows.flatMap((r) => (r[size] === null ? [] : [{ date: r.date, price: r[size] as number }]));


  const picker = (
    <div role="group" aria-label="เลือกขนาดแท่ง" className="grid grid-cols-3 gap-2">
      {SIZES.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={s.key === size}
          onClick={() => {
            setSize(s.key);
            setActive(null);
          }}
          className={`min-h-11 rounded-xl border px-2 text-[14px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gq-burgundy)] ${
            s.key === size ? "border-[var(--gq-burgundy)] bg-[var(--gq-burgundy)] text-white" : "border-[var(--gq-border)] bg-white"
          }`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
  if (points.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {picker}
        <p className="text-[15px]">ยังไม่มีข้อมูลราคาในช่วงนี้</p>
      </div>
    );
  }

  const prices = points.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const margin = (max - min) * 0.1 || max * 0.02;
  const lo = min - margin;
  const hi = max + margin;
  const t0 = Date.parse(points[0].date);
  const span = Date.parse(points[points.length - 1].date) - t0;
  const x = (iso: string) => PAD.l + (span ? ((Date.parse(iso) - t0) / span) * (W - PAD.l - PAD.r) : (W - PAD.l - PAD.r) / 2);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const ticks = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 3);
  const sel = active === null ? null : (points[active] ?? null);
  const shown = sel ?? points[points.length - 1];

  function pick(e: React.PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.date) - px) < Math.abs(x(points[best].date) - px)) best = i;
    });
    setActive(best);
  }

  return (
    <div className="flex flex-col gap-4">
      {picker}

      <p aria-live="polite" className="text-[14px] text-[var(--gq-text-muted)]">
        {sel ? day(shown.date, true) : `บันทึกล่าสุด ${day(shown.date, true)}`}
        <span className="block text-[24px] font-semibold text-[var(--gq-text)]">
          {baht(shown.price)} บาท <span className="text-[13px] font-normal text-[var(--gq-text-muted)]">ขายออก {meta.vat}</span>
        </span>
      </p>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-pan-y select-none"
        role="img"
        aria-label={`กราฟราคาขายออกเงินแท่ง ${meta.label} ต่ำสุด ${baht(min)} บาท สูงสุด ${baht(max)} บาท ดูตัวเลขรายวันได้ในตารางด้านล่าง`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--gq-divider)" />
            <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end" fontSize="17" fill="var(--gq-text-muted)">
              {baht(Math.round(v))}
            </text>
          </g>
        ))}
        <text x={PAD.l} y={H - 8} fontSize="17" fill="var(--gq-text-muted)">
          {day(points[0].date)}
        </text>
        <text x={W - PAD.r} y={H - 8} textAnchor="end" fontSize="17" fill="var(--gq-text-muted)">
          {day(points[points.length - 1].date)}
        </text>
        {segments(points).map((seg) =>
          seg.length === 1 ? (
            <circle key={seg[0].date} cx={x(seg[0].date)} cy={y(seg[0].price)} r="3" fill="var(--gq-burgundy)" />
          ) : (
            <polyline
              key={seg[0].date}
              points={seg.map((p) => `${x(p.date)},${y(p.price)}`).join(" ")}
              fill="none"
              stroke="var(--gq-burgundy)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ),
        )}
        {sel && <line x1={x(sel.date)} x2={x(sel.date)} y1={PAD.t} y2={H - PAD.b} stroke="var(--gq-text-faint)" strokeDasharray="4 4" />}
        <circle cx={x(shown.date)} cy={y(shown.price)} r="5" fill="var(--gq-burgundy)" stroke="#fff" strokeWidth="2" />
      </svg>

      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-[15px] font-semibold text-[var(--gq-burgundy-dark)]">ดูตารางราคารายวัน</summary>
        <table className="w-full text-[14px]">
          <caption className="sr-only">ราคาขายออกเงินแท่ง {meta.label} ({meta.vat})</caption>
          <thead>
            <tr className="border-b border-[var(--gq-border)] text-left">
              <th scope="col" className="py-2 font-semibold">วันที่</th>
              <th scope="col" className="py-2 text-right font-semibold">ขายออก (บาท)</th>
            </tr>
          </thead>
          <tbody>
            {[...points].reverse().map((p) => (
              <tr key={p.date} className="border-b border-[var(--gq-divider)]">
                <td className="py-1.5">{day(p.date, true)}</td>
                <td className="py-1.5 text-right tabular-nums">{baht(p.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

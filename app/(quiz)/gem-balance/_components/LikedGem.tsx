"use client";
// อยากใส่สีที่ชอบ: บอกว่าใส่ได้เลยหรือควรใส่คู่กับอะไร · เลือกไว้ในจอเท่านั้น ไม่เก็บ ไม่ส่ง
import { useState } from "react";
import { TH } from "@/lib/gem-balance/copy";
import { COLOURS } from "@/lib/gem-balance/deep-copy";
import type { Reading } from "@/lib/gem-balance/engine";
import { companion } from "@/lib/gem-balance/pairing";
import { GEMS, type GemId, type RankedGem } from "@/lib/gem-balance/rank";
import { GEM_URI } from "./art";
import { CARD, FOCUS, H2, PICKED, SMALL, SOFT, StatusTag, TAP } from "./ui";

const thOf = (id: GemId) => GEMS.find((g) => g.id === id)!.th;

export function PairNote({ r, gem, reason }: { r: Reading; gem: RankedGem; reason?: string }) {
  const pair = companion(r, gem);
  if (!pair) return null;
  const pairRows = [[gem.id, "สีที่คุณชอบ"], [pair.gem.id, "เม็ดเสริมแรง"]] as const;
  return (
    <div className="grid gap-2">
      <p className="font-quiz-serif text-xl font-semibold leading-snug">ชอบ{thOf(gem.id)} ใส่ได้เลย</p>
      <p className="font-medium">จับคู่กับ{thOf(pair.gem.id)} ให้ลงตัวกับดวงคุณ</p>
      <ul className="grid grid-cols-2 gap-2">
        {pairRows.map(([id, note]) => (
          <li key={id} className="grid justify-items-center gap-0.5 rounded-xl border border-[var(--gq-border)] bg-white p-2 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={GEM_URI[id]} alt="" className="size-11" />
            <b className="text-[15px] font-semibold">{thOf(id)}</b>
            <span className={SMALL}>{note}</span>
          </li>
        ))}
      </ul>
      <details>
        <summary className={`min-h-11 cursor-pointer content-center font-semibold text-[var(--gq-burgundy)] ${FOCUS}`}>ดูเหตุผล</summary>
        <p className={SOFT}>
          ตามความเชื่อ ธาตุ{TH[pair.gem.element]} (สี{COLOURS[pair.gem.element]}) {pair.how}
          {reason && <span className="block">{reason}</span>}
        </p>
      </details>
    </div>
  );
}

export function LikedGem({ r }: { r: Reading }) {
  const [liked, setLiked] = useState<GemId | null>(null);
  const gem = r.gems.find((g) => g.id === liked);
  return (
    <section data-hue="liked" className={`${CARD} scroll-mt-20`}>
      <h2 className={H2}>อยากใส่สีที่ชอบ</h2>
      <p className={SOFT}>แตะพลอยสีที่ชอบ จะบอกว่าใส่ได้เลยหรือควรใส่คู่กับอะไร</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="พลอยสีที่ชอบ">
        {GEMS.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === liked} onClick={() => setLiked(x.id)} className={`relative grid min-w-0 justify-items-center gap-1 rounded-[14px] border-[1.5px] py-2 leading-tight ${x.id === liked ? PICKED : TAP} ${FOCUS}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={GEM_URI[x.id]} alt="" className="size-10" />
            {x.id === liked && <i aria-hidden="true" className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[var(--gq-burgundy)] text-[13px] not-italic text-white">✓</i>}
            <span className="text-sm font-semibold">{x.th}</span>
          </button>
        ))}
      </div>
      {gem && (
        <div role="status" className="grid gap-2 rounded-[14px] bg-[var(--gq-ivory)] p-3.5">
          <p><b>{thOf(gem.id)}</b> <StatusTag status={gem.status} /></p>
          {companion(r, gem) ? <PairNote r={r} gem={gem} /> : <p><b>ชอบ{thOf(gem.id)} ใส่ได้เลย</b> เม็ดนี้เป็นสีที่เข้ากับดวงคุณอยู่แล้ว ใส่เดี่ยวได้</p>}
        </div>
      )}
      <p className={SMALL}>การจับคู่สีเป็นกติกาของ GEM BALANCE เป็นความเชื่อส่วนบุคคล</p>
    </section>
  );
}

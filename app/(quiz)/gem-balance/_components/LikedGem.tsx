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

export function PairNote({ r, gem }: { r: Reading; gem: RankedGem }) {
  const pair = companion(r, gem);
  if (!pair) return null;
  return (
    <p className="font-medium">
      อยากใส่{thOf(gem.id)}ก็ใส่ได้: ใส่คู่กับ{thOf(pair.gem.id)} (สี{COLOURS[pair.gem.element]}) ตามความเชื่อ ธาตุ{TH[pair.gem.element]}{pair.how}
    </p>
  );
}

export function LikedGem({ r }: { r: Reading }) {
  const [liked, setLiked] = useState<GemId | null>(null);
  const gem = r.gems.find((g) => g.id === liked);
  return (
    <section className={CARD}>
      <h2 className={H2}>อยากใส่สีที่ชอบ</h2>
      <p className={SOFT}>แตะพลอยสีที่ชอบ จะบอกว่าใส่ได้เลยหรือควรใส่คู่กับอะไร</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="พลอยสีที่ชอบ">
        {GEMS.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === liked} onClick={() => setLiked(x.id)} className={`relative grid min-w-0 justify-items-center gap-1 rounded-[14px] border-[1.5px] py-2 leading-tight ${x.id === liked ? PICKED : TAP} ${FOCUS}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={GEM_URI[x.id]} alt="" className="size-10" />
            {x.id === liked && <i aria-hidden="true" className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[var(--gq-burgundy)] text-xs not-italic text-white">✓</i>}
            <span className="text-sm font-semibold">{x.th}</span>
          </button>
        ))}
      </div>
      {gem && (
        <div role="status" className="grid gap-2 rounded-[14px] bg-[var(--gq-ivory)] p-3.5">
          <p><b>{thOf(gem.id)}</b> <StatusTag status={gem.status} /></p>
          {companion(r, gem) ? <PairNote r={r} gem={gem} /> : <p>ดวงคุณใส่สีนี้ได้เลย ไม่ต้องมีพลอยคู่</p>}
        </div>
      )}
      <p className={SMALL}>การจับคู่สีเป็นกติกาของ GEM BALANCE อยู่ระหว่างให้ซินแสตรวจ เป็นความเชื่อส่วนบุคคล</p>
    </section>
  );
}

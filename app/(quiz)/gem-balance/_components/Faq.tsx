"use client";
// "ถามบ่อย" ในแท็บภาพรวม: ชิปหมวด → คำถาม (เปิดทีละข้อ) · หมวด/ข้อที่เปิดเก็บที่ GemBalanceClient
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FAQ_BY_CAT, FAQ_CATS, faqAnswer, type FaqCat, type FaqContext, type FaqGo, type FaqTarget } from "@/lib/gem-balance/faq";
import { faqQuestion, type FaqId } from "@/lib/gem-balance/faq-ids";
import { viewYear } from "@/lib/gem-balance/deep";
import { lineOaMessageUrl } from "@/lib/shop/line";
import { BTN_PLAIN, CARD, FOCUS, H2, PICKED, TAP, WARN } from "./ui";

export interface FaqState { cat: FaqCat; open: FaqId | null }
export const FAQ_START: FaqState = { cat: "day", open: null };

type Props = Omit<FaqContext, "now"> & {
  state: FaqState;
  onState: (s: FaqState) => void;
  /** เรียกเมื่อผู้ใช้กดเปิดคำตอบ (ใช้นับ) */
  onOpen: (id: FaqId) => void;
  onGo: (go: Exclude<FaqGo, "ring">, target?: FaqTarget) => void;
  /** ก่อนออกไปหน้าแหวน: พักผลดวงไว้ */
  onRing: () => void;
};

export function Faq(props: Props) {
  const { state, engine, r, person } = props;
  const [now] = useState(() => new Date());
  const year = viewYear(now);
  const opened = useRef<HTMLHeadingElement>(null);
  const tapped = useRef(false); // เลื่อนจอเฉพาะหลังผู้ใช้กด ไม่ใช่ตอนกู้สถานะ
  useEffect(() => {
    if (!tapped.current) return;
    tapped.current = false;
    // ข้อที่เปิดอยู่เหนือกว่ายุบ อาจดันหัวข้อที่กดหลุดจอ
    opened.current?.scrollIntoView?.({ block: "nearest" });
  }, [state.open]);

  const toggle = (id: FaqId) => {
    const open = state.open === id ? null : id;
    tapped.current = open !== null;
    props.onState({ cat: state.cat, open });
    if (open) props.onOpen(open);
  };

  return (
    <section className={CARD} aria-labelledby="gb-faq-title">
      <h2 id="gb-faq-title" className={H2}>ถามบ่อย</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="หมวดคำถาม">
        {FAQ_CATS.map(([cat, label]) => (
          <button key={cat} type="button" aria-pressed={cat === state.cat} onClick={() => cat !== state.cat && props.onState({ cat, open: null })} className={`min-h-11 rounded-full border-[1.5px] px-3 font-semibold ${cat === state.cat ? PICKED : TAP} ${FOCUS}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid min-w-0">
        {FAQ_BY_CAT[state.cat].map((id) => {
          const open = state.open === id;
          const question = faqQuestion(id, year);
          return (
            <div key={id} className="border-t border-[var(--gq-divider)] first:border-t-0">
              <h3 ref={open ? opened : null} className="scroll-mb-20 scroll-mt-28">
                <button type="button" id={`gb-faq-q-${id}`} aria-expanded={open} aria-controls={`gb-faq-a-${id}`} onClick={() => toggle(id)} className={`flex min-h-[52px] w-full items-center justify-between gap-3 py-2 text-left font-semibold ${FOCUS}`}>
                  <span>{question}</span>
                  <span aria-hidden="true" className="flex-none text-xl text-[var(--gq-burgundy)]">{open ? "−" : "+"}</span>
                </button>
              </h3>
              <div id={`gb-faq-a-${id}`} role="region" aria-labelledby={`gb-faq-q-${id}`} hidden={!open}>
                {open && <Answer id={id} question={question} ctx={{ engine, r, person, now }} onGo={props.onGo} onRing={props.onRing} />}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Answer({ id, question, ctx, onGo, onRing }: { id: FaqId; question: string; ctx: FaqContext; onGo: Props["onGo"]; onRing: () => void }) {
  const a = faqAnswer(id, ctx);
  const go = a.go;
  return (
    <div className="grid gap-2 pb-3">
      {a.warn && <p className={WARN}>ผลดวงนี้มีความมั่นใจต่ำ คำตอบนี้จึงใช้เป็นแนวคร่าวๆ ครับ</p>}
      {a.lines.map((l) => (
        <p key={(l.head ?? "") + l.text}>
          {l.head && <b>{l.head}: </b>}
          {l.text}
        </p>
      ))}
      {go === "ring" ? (
        // Link: ย้อนกลับมาจึงยังเห็นผลดวง (แบบเดียวกับปุ่มเลือกแบบแหวน)
        <Link className={BTN_PLAIN} href="/ring-finger" prefetch={false} onClick={(e) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) onRing(); }}>
          {a.button}
        </Link>
      ) : (
        <button type="button" className={BTN_PLAIN} onClick={() => onGo(go, a.target)}>{a.button}</button>
      )}
      {/* ข้อความตั้งต้นมีแค่ชื่อคำถาม ไม่มีวันเกิด ธาตุ เพศ หรือผลดวง */}
      <a className={`inline-flex min-h-11 items-center justify-self-start font-semibold text-[var(--gq-burgundy)] ${FOCUS}`} href={lineOaMessageUrl(`${question} (จาก GEM BALANCE)`)} target="_blank" rel="noopener noreferrer">
        ถามต่อใน LINE ›
      </a>
    </div>
  );
}

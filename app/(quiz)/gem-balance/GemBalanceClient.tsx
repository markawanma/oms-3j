"use client";
// app/(quiz)/gem-balance/GemBalanceClient.tsx — คุมจอ start / form / result / cal
// ข้อมูลเกิดอยู่ใน state ของหน้าเท่านั้น (localStorage เฉพาะเมื่อติ๊ก "จำข้อมูล") · network: โหลด chunk ตัวคำนวณ + ส่งรหัสหยาบแบบไม่ระบุตัวตน (send-result.ts)
import { ChongCard } from "./_components/ChongCard";
import { ToolsHubLink } from "../_components/ToolsHubLink";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { ENGINE_VERSION, type GemId, type Goal } from "@/lib/gem-balance/rank";
import { loadPerson, storePerson, toBirth, wipePerson, type Person } from "@/lib/gem-balance/saved";
import { loadEngine, type Engine } from "./_components/load-engine";
import { sendClick, sendResult, wasSent } from "./_components/send-result";
import type { ClickTarget } from "@/lib/gem-balance/click";
import { EngineState, FOCUS, TAP } from "./_components/ui";
import { CalendarScreen, type CalDate } from "./_screens/Calendar";
import type { Drill } from "./_screens/LuckYears";
import { FormScreen, type FormDraft } from "./_screens/Form";
import { ResultScreen } from "./_screens/Result";
import { StartScreen } from "./_screens/Start";

const DeepScreen = dynamic(() => import("./_screens/Deep"), { ssr: false, loading: () => <EngineState failed={false} onRetry={() => {}} /> });

type View = "start" | "form" | "result" | "cal" | "deep";

const today = (): CalDate => {
  const t = new Date();
  return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
};

// ผลดวงที่พักไว้ตอนกดไปหน้าแหวน — อยู่ในหน่วยความจำเท่านั้น (ไม่เขียนข้อมูลเกิดลงเครื่อง) รีโหลด/ปิดแท็บแล้วหาย
type Kept = {
  cur: Person; sel: GemId | null; engine: Engine | null; stack: View[]; at: number;
  drill: Drill; cal: CalDate; fromDeep: boolean; y: number;
};
let kept: Kept | null = null;

export function GemBalanceClient({ token = null }: { token?: string | null }) {
  // กู้เฉพาะเมื่อย้อนกลับมาที่ entry เดิมของประวัติ เปิดเข้ามาใหม่จะเริ่มหน้าแรกตามปกติ
  const [from] = useState(() => (kept && typeof window !== "undefined" && window.history.state?.gb === kept.at ? kept : null));
  const [view, setView] = useState<View>(from ? "result" : "start");
  const [cur, setCur] = useState<Person | null>(from?.cur ?? null);
  const [saved, setSaved] = useState<Person | null>(null);
  const [seed, setSeed] = useState<Person | null>(null); // ค่าตั้งต้นของฟอร์ม
  const [sel, setSel] = useState<GemId | null>(from?.sel ?? null);
  const [cal, setCal] = useState<CalDate>(from?.cal ?? { y: 2000, m: 1, d: 1 });
  const [engine, setEngine] = useState<Engine | null>(() => from?.engine ?? null);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  // ส่งสถิติเฉพาะรอบที่กด "ดูผลของฉัน" — รอจนคำนวณเสร็จ (ตัวคำนวณโหลดแบบ async)
  const pending = useRef<{ person: Person; repeat: boolean } | null>(null);
  const otherPerson = useRef(false); // ฟอร์มเปิดจาก "ทำของอีกคน" = ไม่ใช่การทำซ้ำ
  const sentNow = useRef(false); // สำรองเมื่อ localStorage ถูกปิด
  const hp = useRef<HTMLInputElement>(null);
  const clicked = useRef(new Set<string>()); // กดซ้ำปุ่มเดิม พลอยเดิม นับครั้งเดียว
  // วัยจร → ปี → เดือน → ปฏิทิน: จำช่วง/ปีที่เปิดและตำแหน่งเลื่อนไว้ กลับมาแล้วอยู่ที่เดิม
  const [drill, setDrill] = useState<Drill>(from?.drill ?? { from: null, year: null });
  const [fromDeep, setFromDeep] = useState(from?.fromDeep ?? false);
  const returnY = useRef<number | null>(null);
  // จอที่ผ่านมา = หนึ่งจอต่อหนึ่ง entry ในประวัติเบราว์เซอร์ ปุ่มย้อนกลับของมือถือจึงย้อนทีละจอ
  const stack = useRef<View[]>(from?.stack ?? ["start"]);
  const at = useRef(from?.at ?? 0);
  const onPop = useRef<(e: PopStateEvent) => void>(() => {});
  // ค่าตั้งต้นของฟอร์มแยกตาม entry ในประวัติ — ฟอร์ม "อีกคน" ต้องไม่ถูกเติมข้อมูลคนก่อน
  const forms = useRef<Record<number, { seed: Person | null; other: boolean }>>({});
  const rewound = useRef(from !== null); // กู้ผลได้แล้ว ไม่ต้องถอยประวัติ

  useEffect(() => setSaved(loadPerson()), []); // หลัง mount เท่านั้น (hydration)
  const [askChong, setAskChong] = useState(false); // เข้ามาจากลิงก์หน้าปีชง
  useEffect(() => setAskChong(new URLSearchParams(window.location.search).get("q") === "chong"), []);
  // ค่าที่กรอกค้าง อยู่ในหน่วยความจำเท่านั้น และคืนให้เฉพาะ entry ประวัติเดิม — ฟอร์มของอีกคนต้องไม่ปนกัน
  const draft = useRef<{ at: number; d: FormDraft } | null>(null);

  useEffect(() => {
    kept = null; // ใช้แล้วทิ้ง
    if (from) requestAnimationFrame(() => window.scrollTo(0, from.y));
  }, [from]);

  useEffect(() => {
    // รีโหลด/กลับจากหน้าอื่นมาค้างกลางประวัติ → ถอยไป entry แรกของเครื่องมือ (ครั้งเดียว กัน StrictMode ถอยซ้ำ)
    if (!rewound.current) {
      rewound.current = true;
      const d = window.history.state?.gb;
      if (d > 0) window.history.go(-d);
      else window.history.replaceState({ ...window.history.state, gb: 0 }, "");
    }
    const prev = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual"; // ตำแหน่งเลื่อนเราคุมเอง
    const pop = (e: PopStateEvent) => onPop.current(e);
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      window.history.scrollRestoration = prev;
    };
  }, []);

  useEffect(() => {
    if (view === "start" || engine || failed) return;
    let alive = true;
    loadEngine().then(
      (e) => alive && setEngine(() => e),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [view, engine, failed]);

  // เปลี่ยนจอ = เลื่อนขึ้นบน + ย้าย focus ไปหัวจอ (ไม่ทำตอนโหลดหน้าแรก)
  useEffect(() => {
    if (!moved.current) return;
    root.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
    const back = view === "deep" ? returnY.current : null;
    if (view === "deep") returnY.current = null;
    window.scrollTo(0, back ?? 0);
  }, [view]);
  const show = (v: View) => {
    moved.current = true;
    if (v === "start") {
      returnY.current = null;
      setDrill({ from: null, year: null });
    }
    setView(v);
  };
  const go = (v: View) => {
    if (v === "start") return moveTo(0);
    if (v !== view) {
      stack.current = [...stack.current.slice(0, at.current + 1), v];
      at.current += 1;
      window.history.pushState({ ...window.history.state, gb: at.current }, "");
    }
    show(v);
  };

  const reading = useMemo(() => (engine && cur ? engine.read(toBirth(cur.input), cur.goal) : null), [engine, cur]);

  useEffect(() => {
    const p = pending.current;
    if (!p || !reading || !token || view !== "result" || p.person !== cur) return;
    pending.current = null;
    sendResult(
      token,
      hp.current?.value ?? "",
      { goal: p.person.goal, dm: reading.dayMaster.element, level: reading.strength.level, climate: reading.climate, repeat: p.repeat },
      () => {
        sentNow.current = true;
      },
    );
  }, [reading, cur, view, token]);

  const track = (target: ClickTarget, gem: GemId) => {
    const g = reading?.gems.find((x) => x.id === gem);
    if (!g || !token || clicked.current.has(`${target}:${gem}`)) return;
    clicked.current.add(`${target}:${gem}`);
    sendClick(token, hp.current?.value ?? "", { target, gem, status: g.status });
  };

  const openForm = (prefill: Person | null, other = false) => {
    otherPerson.current = other;
    if (prefill || other) draft.current = null;
    setSeed(prefill);
    go("form");
    forms.current[at.current] = { seed: prefill, other };
  };
  const showResult = (p: Person) => {
    setDrill({ from: null, year: null });
    returnY.current = null;
    setCur(p);
    setSel(null);
    go("result");
  };
  const submit = (p: Person, keep: boolean) => {
    draft.current = null;
    forms.current[at.current] = { seed: p, other: false }; // ย้อนมาหลังส่งแล้ว = แก้ข้อมูลชุดนี้
    if (keep) {
      storePerson(p, ENGINE_VERSION);
      setSaved(loadPerson());
    }
    pending.current = { person: p, repeat: !otherPerson.current && (sentNow.current || wasSent()) };
    showResult(p);
  };
  const changeGoal = (goal: Goal) => {
    if (!cur) return;
    const next = { input: cur.input, goal };
    // อัปเดตข้อมูลที่จำไว้เฉพาะเมื่อเป็นของคนเดียวกัน
    const s = loadPerson();
    if (s && JSON.stringify(s.input) === JSON.stringify(cur.input)) {
      storePerson(next, ENGINE_VERSION);
      setSaved(next);
    }
    setCur(next);
    setSel(null);
  };
  const reveal = (v: View) => {
    // จอผลดวง/เชิงลึกต้องมีข้อมูลเกิด ถ้าถูกล้างไปแล้วให้กลับหน้าแรก
    if (!cur && (v === "result" || v === "deep")) return moveTo(0);
    if (v === "form") {
      const f = forms.current[at.current] ?? { seed: cur, other: false };
      otherPerson.current = f.other;
      setSeed(f.seed);
    }
    show(v);
  };
  // เปลี่ยนจอทันที แล้วเลื่อนประวัติเบราว์เซอร์ตาม (popstate ที่ตามมาจะตรงกับ at อยู่แล้ว)
  const moveTo = (i: number) => {
    const delta = i - at.current;
    at.current = i;
    reveal(stack.current[i] ?? "start");
    if (delta) window.history.go(delta);
  };
  const back = () => (at.current > 0 ? moveTo(at.current - 1) : go("start"));
  // ปุ่ม "กลับไป…" ในจอ = ถอยไปจอนั้น ไม่ต่อทางเดินใหม่
  const backTo = (v: View) => {
    const i = at.current > 0 ? stack.current.lastIndexOf(v, at.current - 1) : -1;
    if (i < 0) return go(v);
    moveTo(i);
  };
  // ปุ่มย้อนกลับ/ไปหน้าของเบราว์เซอร์
  onPop.current = (e) => {
    const d = e.state?.gb;
    if (typeof d !== "number" || d === at.current) return;
    at.current = d;
    const v = stack.current[d];
    if (!v) return moveTo(0); // entry ค้างจากก่อนรีโหลด → ถอยกลับไปต้นทาง
    reveal(v);
  };
  const wipe = () => {
    draft.current = null;
    kept = null; // ลบ = ต้องไม่เหลือสำเนาในหน่วยความจำ
    forms.current = {};
    wipePerson();
    setSaved(null);
    setCur(null);
    setSeed(null);
    go("start");
  };
  // ล้างที่กรอก: ต้องไม่เหลือข้อมูลเกิดให้ย้อน/เดินหน้ากลับมาเห็น (ไม่แตะข้อมูลที่จำไว้ในเครื่อง)
  const clearForm = () => {
    draft.current = null;
    kept = null;
    pending.current = null;
    forms.current = { [at.current]: { seed: null, other: otherPerson.current } };
    setCur(null);
    setSeed(null);
  };
  const openCal = (p: Person | null) => {
    setCur(p);
    setCal(today());
    setFromDeep(false);
    go("cal");
  };
  const openMonth = (y: number, m: number) => {
    returnY.current = window.scrollY;
    setCal({ y, m, d: 1 });
    setFromDeep(true);
    go("cal");
  };

  const keepForRing = () => {
    if (cur) kept = { cur, sel, engine, stack: stack.current, at: at.current, drill, cal, fromDeep, y: window.scrollY };
  };

  const waiting = <EngineState failed={failed} onRetry={() => setFailed(false)} />;

  return (
    <div ref={root} className="flex min-w-0 flex-col text-base leading-relaxed">
      {/* honeypot: คนมองไม่เห็น bot ที่กรอกทุกช่องถูก server ทิ้งเงียบ */}
      <input ref={hp} name="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <header className="sticky top-0 z-10 flex items-center gap-1 whitespace-nowrap bg-white border-b border-[var(--gq-divider)] px-3 py-2 text-sm min-[420px]:gap-3 min-[420px]:px-4">
        {view !== "start" && (
          <button type="button" className={`min-h-11 rounded-xl border-[1.5px] px-3 font-semibold ${TAP} ${FOCUS}`} onClick={back}>
            ‹ ย้อนกลับ
          </button>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/3j-logo.png" alt="3J Jewelry" className={view === "start" ? "h-10 w-auto" : "hidden h-10 w-auto min-[420px]:block"} />
        <span className={view === "start" ? "" : "sr-only"}>GEM BALANCE</span>
        {view !== "start" && (
          <button type="button" className={`ml-auto min-h-11 px-2 font-semibold text-[var(--gq-burgundy)] ${FOCUS}`} onClick={() => go("start")}>
            หน้าแรก
          </button>
        )}
        {/* ทางออกไปหน้าเครื่องมือจากทุกจอ ยกเว้นตอนกรอกฟอร์มค้าง */}
        {view !== "form" && <ToolsHubLink variant="nav" className={view === "start" ? "ml-auto" : ""} />}
      </header>

      {view === "start" && (
        <StartScreen saved={saved} onFull={() => openForm(null)} onAgain={() => saved && showResult(saved)} onWipe={wipe} onCalendar={() => openCal(saved)} />
      )}
      {view === "form" && <FormScreen key={at.current} seed={seed} draft={draft.current?.at === at.current ? draft.current.d : null} onDraft={(d) => (draft.current = { at: at.current, d })} onClear={clearForm} onSubmit={submit} />}
      {view === "result" &&
        (cur && reading ? (
          <>
          {askChong && engine && <ChongCard engine={engine} r={reading} onDeep={() => go("deep")} />}
          <ResultScreen
            person={cur}
            r={reading}
            sel={sel}
            onSelect={setSel}
            onGoal={changeGoal}
            onCalendar={() => openCal(cur)}
            onDeep={() => go("deep")}
            onOther={() => openForm(null, true)}
            onEdit={() => openForm(cur)}
            onWipe={wipe}
            onRing={keepForRing}
            onTrack={track}
          />
          </>
        ) : (
          waiting
        ))}
      {view === "deep" &&
        (engine && cur && reading ? <DeepScreen engine={engine} person={cur} r={reading} onBack={() => backTo("result")} onCalendar={() => openCal(cur)} drill={drill} onDrill={setDrill} onMonth={openMonth} /> : waiting)}
      {view === "cal" &&
        (engine ? (
          <CalendarScreen engine={engine} person={cur} r={reading} cal={cal} onCal={setCal} onToday={() => {
            setCal(today());
            window.scrollTo(0, 0);
          }} onFull={() => openForm(null)} onDeep={() => go("deep")} onBack={() => backTo(fromDeep ? "deep" : "result")} onGoal={changeGoal} fromDeep={fromDeep} />
        ) : (
          waiting
        ))}
    </div>
  );
}

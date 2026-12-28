"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { GOALS, MONTHS, pad2 } from "@/lib/gem-balance/copy";
import { PROVINCES } from "@/lib/gem-balance/provinces";
import type { Goal, Sex } from "@/lib/gem-balance/rank";
import { checkInput, FIRST_YEAR, type Input, type Person } from "@/lib/gem-balance/saved";
import { SexPick } from "../_components/SexPick";
import { BTN_GO, FOCUS, H1, H3, SMALL, SOFT, WARN } from "../_components/ui";

const SELECT = `min-h-[50px] w-full min-w-0 rounded-xl border-[1.5px] border-[#8F857B] bg-white px-2 disabled:opacity-50 ${FOCUS}`;
const CHECK = "flex min-h-11 cursor-pointer items-start gap-3 py-2";
const BOX = `mt-0.5 h-[22px] w-[22px] flex-none accent-[#A2191D] ${FOCUS}`;
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const num = (v: string) => (v === "" ? null : Number(v));

export type FormDraft = { f: Record<"d" | "m" | "y" | "hh" | "mm" | "pv", string>; unknown: boolean; goal: Goal; sex: Sex | undefined };

export function FormScreen({ seed, draft, onDraft, onClear, onSubmit }: { seed: Person | null; draft: FormDraft | null; onDraft: (d: FormDraft) => void; onClear: () => void; onSubmit: (p: Person, keep: boolean) => void }) {
  const s = seed?.input;
  const str = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  const [f, setF] = useState(draft?.f ?? { d: str(s?.d), m: str(s?.m), y: str(s?.y), hh: str(s?.hh), mm: str(s?.mm), pv: s?.pv ?? "" });
  const [unknown, setUnknown] = useState(draft?.unknown ?? (s ? s.hh === null : false));
  const [goal, setGoal] = useState<Goal>(draft?.goal ?? seed?.goal ?? "balance");
  const [sex, setSex] = useState<Sex | undefined>(draft ? draft.sex : s?.sex);
  const [ok, setOk] = useState(false);
  const [keep, setKeep] = useState(false);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const where = /เพศ/.test(error) ? "sex" : /ยินยอม/.test(error) ? "consent" : /เวลาเกิด/.test(error) ? "time" : /จังหวัด/.test(error) ? "pv" : "date";
  const alert = (key: string) => error && where === key && <p role="alert" className={WARN}>{error}</p>;
  useEffect(() => {
    const box = form.current?.querySelector(`[data-field="${where}"]`);
    if (!tries || !box) return;
    box.scrollIntoView?.({ block: "center" });
    box.querySelector<HTMLElement>("input:not(:disabled), select:not(:disabled)")?.focus({ preventScroll: true });
  }, [tries]); // eslint-disable-line react-hooks/exhaustive-deps

  // ไม่จำช่องยินยอม ต้องกดยินยอมใหม่ทุกครั้ง
  useEffect(() => { onDraft({ f, unknown, goal, sex }); }, [f, unknown, goal, sex]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = (key: keyof typeof f, label: string, placeholder: string, options: [string | number, string | number][], disabled = false) => (
    <select
      className={SELECT}
      aria-label={label}
      value={f[key]}
      disabled={disabled}
      onChange={(e) => {
        setF({ ...f, [key]: e.target.value });
        setError("");
      }}
    >
      <option value="">{placeholder}</option>
      {options.map(([v, t]) => (
        <option key={v} value={v}>{t}</option>
      ))}
    </select>
  );

  // เครื่องที่ใช้ต่อกันหลายคน: ล้างเฉพาะช่องในฟอร์มนี้ ไม่แตะข้อมูลที่ติ๊ก "จำข้อมูล" ไว้ (ปุ่มลบข้อมูลทำหน้าที่นั้น)
  const filled = unknown || sex !== undefined || goal !== "balance" || Object.values(f).some((v) => v !== "");
  const clear = () => {
    setF({ d: "", m: "", y: "", hh: "", mm: "", pv: "" });
    setUnknown(false);
    setGoal("balance");
    setSex(undefined);
    setOk(false);
    setKeep(false);
    setError("");
    onClear();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input: Input = { y: num(f.y), m: num(f.m), d: num(f.d), hh: unknown ? null : num(f.hh), mm: unknown ? null : num(f.mm), pv: f.pv, sex };
    let msg = checkInput(input);
    if (!msg && !unknown && input.hh === null) msg = 'กรุณาเลือกเวลาเกิด หรือกด "ไม่ทราบเวลาเกิด"';
    if (!msg && !ok) msg = "กรุณากดยินยอมให้ใช้ข้อมูลเพื่อคำนวณผล";
    setError(msg);
    if (msg) setTries(tries + 1);
    if (!msg) onSubmit({ input, goal }, keep);
  };

  return (
    <form ref={form} noValidate onSubmit={submit} className="grid gap-6 p-4 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h1 tabIndex={-1} className={H1}>ข้อมูลเกิดของคุณ</h1>
        {filled && (
          <button type="button" className={`ml-auto min-h-11 flex-none px-2 text-sm font-semibold text-[var(--gq-burgundy)] underline ${FOCUS}`} onClick={clear}>
            ล้างที่กรอก
          </button>
        )}
      </div>
      <div data-field="sex" className="grid gap-2">
        <SexPick value={sex} onPick={(x) => { setSex(x); setError(""); }} />
        {alert("sex")}
      </div>
      <fieldset data-field="date">
        <legend className="mb-1.5 font-semibold">วันเกิด</legend>
        <div className="grid grid-cols-[1fr_1.5fr_1.2fr] gap-2">
          {select("d", "วันที่", "วันที่", range(1, 31).map((n) => [n, n]))}
          {select("m", "เดือน", "เดือน", MONTHS.map((t, i) => [i + 1, t]))}
          {select("y", "ปี พ.ศ.", "ปี พ.ศ.", range(FIRST_YEAR, new Date().getFullYear()).reverse().map((n) => [n, n + 543]))}
        </div>
        {alert("date")}
      </fieldset>
      <fieldset data-field="time">
        <legend className="mb-1.5 font-semibold">เวลาเกิดตามนาฬิกา</legend>
        <div className="grid grid-cols-2 gap-2">
          {select("hh", "ชั่วโมง", "ชั่วโมง", range(0, 23).map((n) => [n, `${pad2(n)} น.`]), unknown)}
          {select("mm", "นาที", "นาที", range(0, 59).map((n) => [n, pad2(n)]), unknown)}
        </div>
        <label className={CHECK}>
          <input type="checkbox" className={BOX} checked={unknown} onChange={(e) => { setUnknown(e.target.checked); setError(""); }} />
          <span>ไม่ทราบเวลาเกิด</span>
        </label>
        {alert("time")}
      </fieldset>
      <div data-field="pv" className="grid gap-1.5">
        <span className="font-semibold" aria-hidden="true">จังหวัดที่เกิด</span>
        {select("pv", "จังหวัดที่เกิด", "เลือกจังหวัด", PROVINCES.map(([n]) => [n, n]))}
        {alert("pv")}
        <p className={SMALL}>รองรับเฉพาะคนที่เกิดในไทย ใช้คำนวณเวลาตามดวงอาทิตย์ของจังหวัดนั้น</p>
      </div>
      <fieldset>
        <legend className="mb-1.5 font-semibold">อยากเสริมเรื่องอะไร</legend>
        <div className="grid grid-cols-2 gap-2">
          {GOALS.map(([k, t]) => (
            <label key={k} className="flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] border-[#8F857B] px-3 py-2 leading-tight has-[:checked]:border-[var(--gq-burgundy)] has-[:checked]:bg-[var(--gq-burgundy-soft)]">
              <input type="radio" name="goal" className={`h-[18px] w-[18px] flex-none accent-[#A2191D] ${FOCUS}`} checked={goal === k} onChange={() => setGoal(k)} />
              {t}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-1.5 rounded-2xl border border-[var(--gq-border)] px-4 py-3.5">
        <h2 className={H3}>ข้อมูลส่วนบุคคลของคุณ</h2>
        <p className={SOFT}>เพศ วันเกิด เวลา และจังหวัดเกิดใช้คำนวณในเครื่องของคุณ ไม่มีการส่งหรือเก็บข้อมูลที่ระบุตัวตนของคุณ · ร้านเก็บเฉพาะสถิติผลและการกดปุ่มแบบไม่ระบุตัวตน</p>
        <label data-field="consent" className={CHECK}>
          <input type="checkbox" className={BOX} checked={ok} onChange={(e) => { setOk(e.target.checked); setError(""); }} />
          <span>ฉันยินยอมให้ใช้ข้อมูลข้างต้นเพื่อคำนวณผล <b>(จำเป็น)</b></span>
        </label>
        {alert("consent")}
        <label className={CHECK}>
          <input type="checkbox" className={BOX} checked={keep} onChange={(e) => setKeep(e.target.checked)} />
          <span>จำข้อมูลไว้ในเครื่องนี้ เพื่อดูผลเดิมได้ (ไม่บังคับ)</span>
        </label>
      </div>
      <button type="submit" className={BTN_GO}>ดูผลของฉัน</button>
    </form>
  );
}

import { GOAL_NAME, when } from "@/lib/gem-balance/copy";
import { WipeButton } from "../_components/WipeButton";
import type { Person } from "@/lib/gem-balance/saved";
import { ToolsHubLink } from "../../_components/ToolsHubLink";
import { GEM_URI } from "../_components/art";
import { BTN_GO, BTN_PLAIN, CARD, CARD_MAIN, H2, H3, SMALL, SOFT } from "../_components/ui";

const WHEEL = ["peridot", "garnet", "citrine", "white_topaz", "blue_topaz"] as const;
const NAMES = ["ไม้", "ไฟ", "ดิน", "ทอง", "น้ำ"] as const;
// ตำแหน่งพลอยเม็ดที่ i บนวง
const spot = (i: number) => { const a = (i * 2 * Math.PI) / 5 - Math.PI / 2; return [160 + 112 * Math.cos(a), 160 + 112 * Math.sin(a)] as const; };

export function StartScreen(props: { saved: Person | null; onFull: () => void; onAgain: () => void; onWipe: () => void; onCalendar: () => void }) {
  const { saved } = props;
  return (
    <>
      <section className="grid gap-4 bg-[var(--gq-burgundy)] px-4 pt-7 text-[#FFF6EF]">
        <h1 tabIndex={-1} className="font-quiz-serif text-[30px] font-semibold leading-snug outline-none">ดูดวงปาจื้อ หาพลอยที่เข้ากับธาตุของคุณ</h1>
        <p>เลือกได้ว่าจะเล่นแบบเร็ว หรืออ่านจากวัน เวลา และจังหวัดที่เกิดตามหลักปาจื้อ (BaZi)</p>
        {/* ภาพพื้นหลังจัตุรัส เว้นกลางไว้ให้วงธาตุ (เจ้าของส่งมา 29 ธ.ค. 69) */}
        <div className="-mx-4 grid aspect-square place-items-center bg-[#F7F1EA] bg-[url(/gem-balance-hero.jpg)] bg-cover pt-[5%]">
          <svg viewBox="0 0 320 320" role="img" aria-label="พลอยห้าธาตุเรียงตามวงจร ไม้ ไฟ ดิน ทอง น้ำ" className="w-[66%]">
            {/* ลูกศรวงจรธาตุ: โค้ง 24° ระหว่างพลอยแต่ละคู่ (ตามตัวทดลอง) */}
            <marker id="gb-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0l10 5-10 5z" fill="#A9772F" /></marker>
            {WHEEL.map((id, i) => {
              const [a, b] = [24, 48].map((d) => ((i * 72 - 90 + d) * Math.PI) / 180);
              const p = (r: number) => `${(160 + 112 * Math.cos(r)).toFixed(1)} ${(160 + 112 * Math.sin(r)).toFixed(1)}`;
              return <path key={id} d={`M${p(a)}A112 112 0 0 1 ${p(b)}`} fill="none" stroke="#A9772F" strokeWidth="3" markerEnd="url(#gb-arrow)" />;
            })}
            {WHEEL.map((id, i) => {
              const [x, y] = spot(i);
              return (
                <g key={id}>
                  <circle cx={x} cy={y} r="36" fill="#fff" stroke="#A9772F" strokeOpacity="0.5" />
                  <image href={GEM_URI[id]} x={x - 33} y={y - 33} width="66" height="66" />
                  <rect x={x - 27} y={y + 22} width="54" height="26" rx="13" fill="#7A1620" />
                  <text x={x} y={y + 41} textAnchor="middle" fill="#FFF6EF" fontWeight="600" fontSize="19">{NAMES[i]}</text>
                </g>
              );
            })}
            <text x="160" y="160" textAnchor="middle" fill="#7A1620" fontWeight="600" fontSize="27">ห้าธาตุ</text>
            <text x="160" y="190" textAnchor="middle" fill="#8A5A1E" fontSize="22">五行</text>
          </svg>
        </div>
      </section>
      <div className="grid gap-4 p-4 pb-10">
        {saved && (
          <div className={CARD}>
            <h2 className={H3}>มีผลเดิมในเครื่องนี้</h2>
            <p className={SOFT}>เกิด {when(saved.input)} · อยากเสริม{GOAL_NAME[saved.goal]}</p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className={`${BTN_GO} flex-1`} onClick={props.onAgain}>ดูผลเดิม</button>
              <WipeButton onWipe={props.onWipe} className="flex-1" />
            </div>
          </div>
        )}
        <div className={CARD_MAIN}>
          <h2 className={H2}>แบบเต็ม</h2>
          <p>อ่านจากดวงสี่เสา ดูธาตุประจำตัว แล้วบอกว่าพลอยไหนเหมาะและไม่เหมาะ พร้อมเหตุผล</p>
          <p className={SOFT}>ใช้เพศ วันเกิด เวลาเกิด และจังหวัด ไม่รู้เวลาเกิดก็ทำได้</p>
          <button type="button" className={BTN_GO} onClick={props.onFull}>เริ่มแบบเต็ม</button>
        </div>
        <div className={CARD}>
          <h2 className={H2}>แบบเร็ว</h2>
          <p>เกม &quot;คุณเหมาะกับพลอยอะไร&quot; บอกแค่วันเกิดกับเรื่องที่อยากเสริม</p>
          <p className={SOFT}>กรอกน้อยกว่า ผลจึงอาจไม่ตรงกับแบบเต็ม</p>
          {/* <a> ธรรมดา: header กันฝังของหน้าปลายทางติดเฉพาะตอนโหลดเต็ม */}
          <a href="/gem-quiz" className={BTN_PLAIN}>เริ่มแบบเร็ว</a>
        </div>
        <div className={CARD}>
          <h2 className={H2}>ปฏิทินปาจื้อ</h2>
          <p>ดูเสาของแต่ละวัน ถ้ามีผลดวงที่จำไว้ จะบอกวันหนุน วันชง และพลอยของวันนั้นด้วย</p>
          <button type="button" className={BTN_PLAIN} onClick={props.onCalendar}>เปิดปฏิทิน</button>
        </div>
        <div className={CARD}>
          <h2 className={H2}>ปาจื้อ (BaZi) คืออะไร</h2>
          <p>ปาจื้อ (ปาจื่อ หรือ BaZi) แปลว่า &quot;แปดอักษร&quot; เป็นศาสตร์ดูดวงดั้งเดิมของจีน อ่านจากสี่เสา คือ ปี เดือน วัน และเวลาเกิด แต่ละเสามีอักษรสองตัว รวมเป็นแปดตัว แต่ละตัวผูกกับธาตุใดธาตุหนึ่งในห้าธาตุ ได้แก่ ไม้ ไฟ ดิน ทอง และน้ำ</p>
          <h3 className={H3}>ธาตุประจำตัวดูยังไง</h3>
          <p>ธาตุประจำตัวมาจากอักษรตัวบนของเสาวันเกิด ใช้เป็นจุดอ้างอิงในการอ่านทั้งดวง ว่าธาตุของเราแข็งหรืออ่อน และธาตุใดช่วยให้สมดุล</p>
          <h3 className={H3}>ต้องใช้ข้อมูลอะไร</h3>
          <p>วัน เดือน ปีเกิด เวลาเกิด และจังหวัดที่เกิด ไม่ทราบเวลาเกิดก็ทำได้ แต่ผลจะมั่นใจน้อยลง เราถามเพศเพื่อดูเรื่องความรัก ข้อมูลเกิดและเพศใช้คำนวณในเครื่องของคุณ ร้านเก็บเฉพาะสถิติผลและการกดปุ่มแบบไม่ระบุตัวตน</p>
        </div>
        <a href="/pee-chong" className={BTN_PLAIN}>ปีชง 2570 มีปีไหนบ้าง</a>
        <p className={SMALL}>เป็นความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ</p>
        <ToolsHubLink variant="text" />
      </div>
    </>
  );
}

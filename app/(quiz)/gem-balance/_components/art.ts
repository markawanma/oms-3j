// รูป SVG คงที่ → data URI ใช้ร่วมกันระหว่าง <img> กับ canvas ของการ์ด (ไม่มี innerHTML · ไม่มีข้อมูลผู้ใช้ปน)
import { GEM_COLOR } from "@/lib/gem-balance/copy";
import type { GemId } from "@/lib/gem-balance/rank";

const svgUri = (body: string) =>
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 100 100">${body}</svg>`);

// round brilliant, light from upper left
function gemBody(c: string): string {
  const P = (r: number, n: number, o = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + o) * 2 * Math.PI) / n - Math.PI / 2; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
  const o = P(46, 16), m = P(35, 8, 0.5), t = P(24, 8), s = (a: number[][]) => a.map((p) => p.map((v) => v.toFixed(1)).join()).join(" ");
  let f = "";
  for (let i = 0; i < 8; i++) {
    const l = Math.cos(((i + 0.5) * Math.PI) / 4 + Math.PI / 4), col = l > 0 ? "#fff" : "#000", op = Math.abs(l) * 0.3 + 0.04;
    f += `<polygon points="${s([o[i * 2], o[i * 2 + 1], o[(i * 2 + 2) % 16], m[i]])}" fill="${col}" opacity="${op.toFixed(2)}"/><polygon points="${s([t[i], m[i], t[(i + 1) % 8]])}" fill="${col}" opacity="${(op * 0.6).toFixed(2)}"/>`;
  }
  return `<circle cx="50" cy="50" r="47" fill="${c}" stroke="#000" stroke-opacity=".45" stroke-width="2"/>${f}<polygon points="${s(t)}" fill="#fff" opacity=".2"/><path d="M38 33l10-4-6 14z" fill="#fff" opacity=".65"/>`;
}
export const GEM_URI = Object.fromEntries(Object.entries(GEM_COLOR).map(([id, c]) => [id, svgUri(gemBody(c))])) as Record<GemId, string>;

// ภาพประจำ Day Master 10 ก้านฟ้า (เรียงตาม 甲…癸)
export const STEM_URI = [
  '<path d="M46 88c2-16 1-26-2-36h12c-3 10-4 20-2 36z" fill="#7A4E2D"/><circle cx="50" cy="32" r="21" fill="#4E7D35"/><circle cx="31" cy="44" r="14" fill="#5E9140"/><circle cx="69" cy="44" r="14" fill="#3F6A2B"/><circle cx="43" cy="26" r="9" fill="#7DB055"/>',
  '<path d="M50 90C30 70 72 58 48 40S56 20 50 12" fill="none" stroke="#5E8C31" stroke-width="5" stroke-linecap="round"/><path d="M44 68c-14 2-20-6-21-14 12-1 20 4 21 14zM58 56c2-13 11-17 20-16 0 11-8 18-20 16z" fill="#6FA53F"/><g fill="#E58AA0"><circle cx="50" cy="17" r="7"/><circle cx="40" cy="24" r="7"/><circle cx="60" cy="24" r="7"/><circle cx="44" cy="34" r="7"/><circle cx="56" cy="34" r="7"/></g><circle cx="50" cy="26" r="5" fill="#F4C542"/>',
  '<g stroke="#E8892B" stroke-width="6" stroke-linecap="round"><path d="M50 8v11M50 81v11M8 50h11M81 50h11M20 20l8 8M72 72l8 8M80 20l-8 8M28 72l-8 8"/></g><circle cx="50" cy="50" r="23" fill="#DA4A26"/><circle cx="43" cy="43" r="11" fill="#F08A4B"/>',
  '<circle cx="50" cy="32" r="27" fill="#F6C96B" opacity=".45"/><path d="M50 10c10 13 13 20 13 27a13 13 0 0 1-26 0c0-7 3-14 13-27z" fill="#E2632C"/><path d="M50 26c5 7 6 10 6 14a6 6 0 0 1-12 0c0-4 1-7 6-14z" fill="#FBE08A"/><path d="M38 54h24v36H38z" fill="#F3E4CF"/><path d="M54 54h8v36h-8z" fill="#DCC6A8"/>',
  '<path d="M6 86L38 26l32 60z" fill="#A97B34"/><path d="M38 26l32 60H46z" fill="#87602A"/><path d="M46 86l24-42 24 42z" fill="#C69748"/><path d="M38 26l9 17-8-4-10 4z" fill="#FFF7E8"/>',
  '<path d="M8 60h84v30H8z" fill="#A5732F"/><path d="M8 60q10-9 21 0t21 0 21 0 21 0v8H8z" fill="#C9954A"/><g stroke="#5E9140" stroke-width="4" stroke-linecap="round" fill="none"><path d="M28 58V40M28 46l-9-8M28 46l9-8M72 58V40M72 46l-9-8M72 46l9-8M50 56V30M50 38l-9-9M50 38l9-9"/></g>',
  '<path d="M20 62l18-34h32l12 22-14 32H34z" fill="#8B98A0"/><path d="M38 28h32L56 50H34z" fill="#C9D3D8"/><path d="M56 50l14-22 12 22-14 32z" fill="#6B7880"/>',
  '<path d="M26 24h48l16 20-40 44L10 44z" fill="#B9C9D2"/><path d="M26 24l10 20H10zM74 24l16 20H64z" fill="#DDE9EE"/><path d="M36 44h28L50 88z" fill="#8FA5B1"/><path d="M36 44l14-20 14 20z" fill="#F4FAFC"/>',
  '<path d="M6 40q11-14 22 0t22 0 22 0 22 0v50H6z" fill="#7DB7DC"/><path d="M6 56q11-14 22 0t22 0 22 0 22 0v34H6z" fill="#3E8BBF"/><path d="M6 72q11-14 22 0t22 0 22 0 22 0v18H6z" fill="#1F608F"/>',
  '<path d="M26 50a16 16 0 0 1 4-31 22 22 0 0 1 41 5 14 14 0 0 1 3 26z" fill="#A9BECB"/><g fill="#3E8BBF"><path d="M30 60q8 11 0 16-8-5 0-16zM50 66q8 11 0 16-8-5 0-16zM70 60q8 11 0 16-8-5 0-16z"/></g>',
].map(svgUri);

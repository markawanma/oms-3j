import { describe, expect, it } from "vitest";
import { createDesign, newClientKey, validateContact, validateDesigns, EMPTY_CONTACT, type DesignForm, type FormItem } from "./form";
import { parseClientKey, parseSubmitPayload } from "./schema";

const design = (patch: Partial<DesignForm>): DesignForm => ({ ...createDesign(1), kind: "แหวน", metal: "silver", qty: "3", weight: "2.5", ...patch });
// server ยังไม่รู้จัก hasGems (backend เพิ่มรอบถัดไป) — ตรวจความเข้ากันของ key ที่เหลือ
const forServer = (items: FormItem[]) => items.map(({ hasGems: _drop, ...rest }) => rest);

describe("oem-estimate form", () => {
  it("ต่างหูส่งจำนวนคู่ตามที่กรอก ไม่คูณ · ไม่ทราบน้ำหนัก = null · พลอย = hasGems อย่างเดียว", () => {
    const { items } = validateDesigns([design({ kind: "ต่างหู", qty: "7", weight: "99", unknownWeight: true, hasGems: true })]);
    expect(items).toEqual([
      { kind: "ต่างหู", metal: "silver", qty: 7, weightG: null, polish: "ปานกลาง", plating: null, gemTier: null, gemCount: 0, hasGems: true },
    ]);
  });

  it("สิ่งที่ฟอร์มปล่อยผ่าน parser ของ server รับ", () => {
    const { items } = validateDesigns([design({}), design({ weight: ".5", plating: "ทอง" }), design({ kind: "ต่างหู", qty: "5000", weight: "500" })]);
    const { contact } = validateContact({ name: " สมชาย ใจดี ", phone: "08 1234-5678", lineId: "a.b_c-1@x", email: "a@b.co", detail: "บรรทัด1\nบรรทัด2" });
    expect(parseSubmitPayload({ ...contact, items: forServer(items!) })).not.toBeNull();
  });

  it.each([
    [{ qty: "0" }], [{ qty: "10001" }], [{ qty: "1.5" }], [{ kind: "ต่างหู" as const, qty: "5001" }],
    [{ weight: "0.05" }], [{ weight: "1.234" }], [{ weight: "" }], [{ weight: "501" }], [{ kind: "" as const }], [{ metal: "" as const }],
  ])("ปฏิเสธ %j", (patch) => {
    const r = validateDesigns([design(patch)]);
    expect(r.items).toBeNull();
    expect(Object.keys(r.errors)).toHaveLength(1);
  });

  it("ติดต่อ: ต้องมีเบอร์หรือ LINE อย่างน้อยหนึ่ง และชื่อห้ามมีอักขระล่องหน", () => {
    expect(validateContact({ ...EMPTY_CONTACT, name: "ก" }).contact).toBeNull();
    expect(validateContact({ ...EMPTY_CONTACT, name: "ก\u200B", lineId: "abc" }).contact).toBeNull();
    expect(validateContact({ ...EMPTY_CONTACT, name: "ก", lineId: "abc" }).contact).toMatchObject({ phone: null, lineId: "abc" });
  });

  it("clientKey เป็น UUID ที่ server รับ แม้ไม่มี randomUUID", () => {
    expect(parseClientKey(newClientKey())).not.toBeNull();
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      expect(parseClientKey(newClientKey())).not.toBeNull();
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true });
    }
  });
});

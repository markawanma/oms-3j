"use client";

// ส่งค่า prefill จากการ์ดด้านบนลงฟอร์ม + บอกส่วนหัวว่ามีข้อมูลค้าง (dirty)
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { ToolsHubExit } from "../../_components/ToolsHubExit";
import type { EstimateItem } from "@/lib/oem-estimate/schema";

export interface Prefill {
  seq: number;
  metal?: EstimateItem["metal"];
  kind?: EstimateItem["kind"];
}

interface Ctx {
  prefill: Prefill | null;
  sendPrefill: (p: Omit<Prefill, "seq">) => void;
  dirty: boolean;
  setDirty: (v: boolean) => void;
}

const EstimateContext = createContext<Ctx>({ prefill: null, sendPrefill: () => {}, dirty: false, setDirty: () => {} });
export const useEstimate = () => useContext(EstimateContext);

export function EstimateProvider({ children }: { children: ReactNode }) {
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [dirty, setDirty] = useState(false);
  const value = useMemo<Ctx>(
    () => ({ prefill, dirty, setDirty, sendPrefill: (p) => setPrefill((prev) => ({ ...p, seq: (prev?.seq ?? 0) + 1 })) }),
    [prefill, dirty]
  );
  return <EstimateContext.Provider value={value}>{children}</EstimateContext.Provider>;
}

export function HeaderExit() {
  const { dirty } = useEstimate();
  return <ToolsHubExit variant="text" dirty={dirty} leaveBody="ข้อมูลที่กรอกไว้จะหาย" />;
}

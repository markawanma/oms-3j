"use client";
// โหลด chunk คำอ่านเมื่อใช้จริง · โหลดพลาด (เน็ตหลุด/ข้าม deploy) ต้องล้มแค่ส่วนนี้และกดลองใหม่ได้
// ไม่ใช้ next/dynamic เพราะ React.lazy จำผลที่พลาดไว้ แล้วโยน error ขึ้นไปล้มทั้งหน้า
import { useEffect, useState, type ComponentProps, type ComponentType } from "react";
import type DeepScreen from "../_screens/Deep";
import { EngineState } from "./ui";

type Props = ComponentProps<typeof DeepScreen>;

let loaded: ComponentType<Props> | null = null;

export function LazyDeep(props: Props) {
  const [Deep, setDeep] = useState<ComponentType<Props> | null>(() => loaded);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (Deep || failed) return;
    let alive = true;
    import("../_screens/Deep").then(
      (m) => {
        loaded = m.default;
        if (alive) setDeep(() => m.default);
      },
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [Deep, failed]);
  return Deep ? <Deep {...props} /> : <EngineState failed={failed} onRetry={() => setFailed(false)} />;
}

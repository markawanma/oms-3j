import type { MetadataRoute } from "next";
import { TOOLS_ORIGIN } from "@/lib/site/hosts";

/** เฉพาะหน้าลูกค้าที่ตั้งใจให้ Google เก็บ · เพิ่มหน้าใหม่ต้องเติมที่นี่ */
const PAGES = ["/", "/gem-balance", "/gem-quiz", "/ring-builder", "/ring-size"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((path) => ({ url: `${TOOLS_ORIGIN}${path}` }));
}

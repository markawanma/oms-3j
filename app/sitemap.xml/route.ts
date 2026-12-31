import { TOOLS_ORIGIN } from "@/lib/site/hosts";

export const dynamic = "force-static";

/** เฉพาะหน้าลูกค้าที่ตั้งใจให้ Google เก็บ · เพิ่มหน้าใหม่ต้องเติมที่นี่ */
const PAGES = ["/", "/gem-balance", "/pee-chong", "/birth-gems", "/ring-finger", "/silver-history", "/gem-quiz", "/ring-builder", "/ring-size"];

export function GET() {
  const urls = PAGES.map((path) => `<url><loc>${TOOLS_ORIGIN}${path}</loc></url>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}

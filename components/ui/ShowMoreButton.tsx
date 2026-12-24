// Long client-side lists: render PAGE_SIZE rows, grow on demand. Search/filter
// still run over every row — only what gets drawn is limited.
export const PAGE_SIZE = 100;

export function ShowMoreButton({ shown, total, onClick }: { shown: number; total: number; onClick: () => void }) {
  if (shown >= total) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-700 hover:border-primary-300 hover:bg-primary-50"
    >
      แสดงเพิ่ม (เหลืออีก {(total - shown).toLocaleString("en-US")} รายการ)
    </button>
  );
}

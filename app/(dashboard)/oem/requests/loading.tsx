import { Skeleton } from "@/components/ui/Skeleton";

export default function OemRequestsLoading() {
  return (
    <div className="space-y-4" role="status" aria-label="กำลังโหลดคำขอจากเว็บ">
      <Skeleton className="h-6 w-48" />
      <div className="grid gap-4 md:grid-cols-[320px_1fr]">
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
    </div>
  );
}

import { Skeleton } from "@/components/ui/skeleton";

export function GuestTicketSkeleton() {
  return (
    <div className="mx-auto w-full max-w-md space-y-6 px-4 py-8">
      <Skeleton className="mx-auto h-40 w-full rounded-2xl" />
      <div className="space-y-2">
        <div className="flex justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-10" />
        </div>
        <Skeleton className="h-3 w-full rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-20 rounded-lg" />
      </div>
    </div>
  );
}

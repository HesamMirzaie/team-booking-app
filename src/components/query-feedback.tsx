import { AlertCircleIcon, InboxIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

export function QueryError({ message, title = "Something went wrong" }: { message: string; title?: string }) {
  return <Alert variant="destructive"><AlertCircleIcon /><AlertTitle>{title}</AlertTitle><AlertDescription>{message}</AlertDescription></Alert>;
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <Empty className="border"><EmptyHeader><EmptyMedia variant="icon"><InboxIcon /></EmptyMedia><EmptyTitle>{title}</EmptyTitle><EmptyDescription>{description}</EmptyDescription></EmptyHeader></Empty>;
}

export function ContentSkeleton({ rows = 3 }: { rows?: number }) {
  return <div className="grid gap-3" aria-label="Loading content">{Array.from({ length: rows }, (_, index) => <Skeleton className="h-16 w-full" key={index} />)}</div>;
}

import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/80 text-cyan-400">
        <SearchX className="h-8 w-8" />
      </div>
      <h1 className="text-3xl font-bold text-white">Page Not Found</h1>
      <p className="mt-3 text-sm text-slate-400">
        The resource or report you are looking for could not be located or may
        have been removed.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/">Return Home</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/matches">Browse Matches</Link>
        </Button>
      </div>
    </div>
  );
}

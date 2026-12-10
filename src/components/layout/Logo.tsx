import Link from "next/link";
import { Radar } from "lucide-react";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="group flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
    >
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-cyan-400 to-violet-500 p-[1px] shadow-lg shadow-cyan-500/20">
        <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-slate-950/90">
          <Radar className="h-5 w-5 text-cyan-300 transition-transform duration-300 group-hover:rotate-45" />
        </div>
      </div>
      {!compact && (
        <div className="flex flex-col">
          <span className="text-base font-bold tracking-tight text-white leading-none">
            FindIt <span className="gradient-text">AI</span>
          </span>
          <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase mt-0.5">
            Intelligent Recovery
          </span>
        </div>
      )}
    </Link>
  );
}

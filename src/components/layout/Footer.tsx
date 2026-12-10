import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { ShieldCheck, Lock, Cpu } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950/90 mt-20">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-4">
            <Logo />
            <p className="text-sm text-slate-400 leading-relaxed">
              Lost It? Find It. Return It. AI-assisted lost and found recovery
              with privacy-preserving geospatial matching and strict ownership
              verification.
            </p>
            <div className="flex flex-wrap gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1">
                <Lock className="h-3 w-3 text-cyan-400" /> Row-Level Security
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1">
                <Cpu className="h-3 w-3 text-violet-400" /> pgvector AI
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Platform</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link href="/report-lost" className="hover:text-cyan-300">
                  Report Lost Item
                </Link>
              </li>
              <li>
                <Link href="/report-found" className="hover:text-cyan-300">
                  Report Found Item
                </Link>
              </li>
              <li>
                <Link href="/matches" className="hover:text-cyan-300">
                  AI Match Explorer
                </Link>
              </li>
              <li>
                <Link href="/recovery" className="hover:text-cyan-300">
                  Recovery Center
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">
              Trust & Safety
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link href="/about" className="hover:text-cyan-300">
                  How AI Matching Works
                </Link>
              </li>
              <li>
                <Link href="/about#privacy" className="hover:text-cyan-300">
                  Privacy & Clue Protection
                </Link>
              </li>
              <li>
                <Link href="/about#safety" className="hover:text-cyan-300">
                  Safe Handover Guidelines
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-cyan-300">
                  Contact & Support
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">
              Security Commitment
            </h3>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-400 space-y-2">
              <div className="flex items-center gap-2 text-cyan-300 font-medium">
                <ShieldCheck className="h-4 w-4" />
                Zero Auto-Handover Policy
              </div>
              <p>
                A high AI match percentage is strictly a candidate indicator.
                Private ownership verification is always required before return
                coordination.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800/80 pt-6 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} FindIt AI Platform. Built for Next.js & Vercel.</p>
          <div className="flex items-center gap-4">
            <Link href="/about#privacy" className="hover:text-slate-300">
              Privacy Policy
            </Link>
            <Link href="/about#terms" className="hover:text-slate-300">
              Terms of Service
            </Link>
            <Link href="/contact" className="hover:text-slate-300">
              Report Abuse
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

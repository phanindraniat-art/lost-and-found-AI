import {
  Bot,
  Cpu,
  Lock,
  Radar,
  ShieldCheck,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const AGENTS = [
  {
    name: "Reporting Agent",
    role: "Validates schemas, obfuscates exact coordinates for public privacy, and isolates private clues into item_private_details.",
  },
  {
    name: "Vision Agent",
    role: "Extracts 512-dim CLIP image embeddings and 1536-dim semantic text vectors stored in PostgreSQL pgvector.",
  },
  {
    name: "Matching Agent",
    role: "Computes weighted candidate scores S = 0.40I + 0.30D + 0.15T + 0.15L with dynamic reweighting when signals are unavailable.",
  },
  {
    name: "Verification Agent",
    role: "Issues private ownership challenges, checks answers server-side without revealing clues, and enforces a 3-attempt limit.",
  },
  {
    name: "Notification Agent",
    role: "Records in-app alerts and dispatches transactional emails through configured providers respecting user preferences.",
  },
  {
    name: "Recovery Agent",
    role: "Manages the 9-state recovery lifecycle, immutable timelines, and safe public handover scheduling.",
  },
  {
    name: "Admin Supervision Agent",
    role: "Detects suspicious reporting bursts, locked verification challenges, and disputed handovers for human moderation.",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-12">
      <div className="max-w-3xl space-y-4">
        <h1 className="text-3xl sm:text-4xl font-bold text-white">
          About FindIt AI
        </h1>
        <p className="text-base text-slate-300 leading-relaxed">
          FindIt AI is an intelligent lost and found platform built for
          real-world communities, campuses, and transit hubs. It combines
          multimodal vector similarity with strict cybersecurity controls so
          recovered items return to their rightful owners safely.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <Bot className="h-5 w-5 text-cyan-400" />
          7-Agent Backend Architecture
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {AGENTS.map((agent) => (
            <Card key={agent.name}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-cyan-300">
                  {agent.name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {agent.role}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section id="privacy" className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-violet-400" />
              Privacy &amp; Clue Isolation
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400 space-y-2 leading-relaxed">
            <p>
              Private ownership clues and exact street addresses are stored in{" "}
              <code>item_private_details</code>, protected by PostgreSQL Row
              Level Security (RLS) so only the original reporter or server-side
              verification logic can evaluate them.
            </p>
            <p>
              Public maps display obfuscated ~450m radius zones rather than
              exact coordinates.
            </p>
          </CardContent>
        </Card>

        <Card id="safety">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              Safe Handover Policy
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400 space-y-2 leading-relaxed">
            <p>
              FindIt AI enforces a strict Zero Auto-Handover policy: a high AI
              match score is solely a candidate signal and never grants
              ownership.
            </p>
            <p>
              Approved handovers should always occur at staffed public venues
              such as police safe exchange zones, campus security offices, or
              municipal lobbies.
            </p>
          </CardContent>
        </Card>
      </section>

      <section id="terms">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Radar className="h-5 w-5 text-blue-400" />
              Transparency &amp; Terms
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-400 space-y-2 leading-relaxed">
            <p className="flex items-center gap-2 text-slate-300">
              <Cpu className="h-4 w-4 text-cyan-400" />
              Honest Integration Reporting
            </p>
            <p>
              FindIt AI never fabricates CLIP visual scores, semantic vectors,
              email deliveries, or recovery statistics. Whenever optional API
              credentials are absent, the interface explicitly discloses the
              active fallback behavior.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

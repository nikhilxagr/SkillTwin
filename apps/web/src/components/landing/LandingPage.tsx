import React from "react";
import {
  Terminal,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  GitCompare,
  Code2,
  FileSearch,
  GitBranch,
} from "lucide-react";
import { Button } from "../common/Button.js";
import { Badge } from "../common/Badge.js";

interface LandingPageProps {
  onEnterApp: () => void;
}

const SAMPLE_VERIFICATION_ROWS = [
  {
    skill: "React & TypeScript",
    status: "Verified",
    variant: "match" as const,
    confidence: "92%",
    evidence: "2 production repos · component & hook architecture",
    barWidth: "92%",
    barColor: "bg-status-success",
  },
  {
    skill: "PostgreSQL",
    status: "Verified",
    variant: "match" as const,
    confidence: "86%",
    evidence: "Indexed schemas & query optimization in API repo",
    barWidth: "86%",
    barColor: "bg-status-success",
  },
  {
    skill: "Docker",
    status: "Partial",
    variant: "partial" as const,
    confidence: "48%",
    evidence: "Listed in skills; no Dockerfile or compose manifest",
    barWidth: "48%",
    barColor: "bg-status-warning",
  },
  {
    skill: "Automated Testing",
    status: "Critical Gap",
    variant: "gap" as const,
    confidence: "0%",
    evidence: "Required by JD; no unit or integration suites found",
    barWidth: "0%",
    barColor: "bg-status-error",
  },
];

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Resume",
    detail: "Parse roles, bullets, and claimed stack.",
  },
  {
    step: "02",
    title: "Skills",
    detail: "Normalize aliases and map proof weight.",
  },
  {
    step: "03",
    title: "Job",
    detail: "Separate mandatory vs. preferred criteria.",
  },
  {
    step: "04",
    title: "Gaps",
    detail: "Classify 5-tier readiness deterministically.",
  },
  {
    step: "05",
    title: "Optimization",
    detail: "Revise bullets strictly from real evidence.",
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterApp }) => {
  return (
    <div className="min-h-screen bg-surface-subtle text-content-primary w-full max-w-full overflow-x-hidden">
      {/* Quiet Top Navigation */}
      <header className="border-b border-border-subtle bg-surface-canvas">
        <nav className="max-w-6xl mx-auto h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-7 h-7 rounded-sm bg-brand-blue flex items-center justify-center text-white shrink-0">
              <Terminal size={15} strokeWidth={1.5} />
            </div>
            <span className="text-base font-semibold tracking-tight text-content-primary">
              Skill<span className="text-brand-blue">Twin</span>
            </span>
            <span className="hidden md:inline-block h-4 w-px bg-border-subtle" aria-hidden="true" />
            <span className="hidden md:inline text-xs text-content-muted">
              Developer Career Intelligence
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={onEnterApp}
              className="border-transparent bg-transparent shadow-none hover:bg-surface-muted text-content-secondary hover:text-content-primary"
            >
              Sign In
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={onEnterApp}
            >
              Get Started
            </Button>
          </div>
        </nav>
      </header>

      {/* Asymmetric Split Hero */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 md:pt-16 pb-20">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center pb-16 border-b border-border-subtle">
          {/* Left: Calm Editorial Copy & Primary Action */}
          <div className="lg:col-span-6 text-left">
            <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-medium tracking-[-0.03em] leading-[1.08] text-content-primary mb-5">
              Understand your skills.{" "}
              <span className="text-brand-blue">Match them to the right opportunities.</span>
            </h1>

            <p className="text-base sm:text-lg text-content-secondary max-w-xl mb-8 leading-relaxed">
              Quantify your actual skills with evidence. SkillTwin evaluates claimed versus demonstrated
              technical abilities, benchmarks them against real job descriptions, and gives you transparent,
              non-hallucinatory guidance.
            </p>

            <div className="flex items-center gap-3 flex-wrap">
              <Button
                variant="primary"
                size="lg"
                onClick={onEnterApp}
                icon={<ArrowRight size={16} strokeWidth={1.5} />}
                className="w-full sm:w-auto justify-center"
              >
                Get Started
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  const el = document.getElementById("verification-model");
                  if (el) el.scrollIntoView({ behavior: "smooth" });
                }}
                className="w-full sm:w-auto justify-center"
              >
                Inspect Verification Model
              </Button>
            </div>
          </div>

          {/* Right: Live Evidence Verification Ledger Preview */}
          <div className="lg:col-span-6">
            <div className="bg-surface-canvas border border-border-subtle rounded-lg shadow-popover overflow-hidden">
              {/* Dossier Window Header */}
              <div className="px-4 py-3 border-b border-border-subtle bg-surface-subtle flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-content-secondary font-mono truncate">
                  <GitBranch size={14} strokeWidth={1.5} className="text-content-muted shrink-0" />
                  <span className="truncate">Target: Senior Full Stack Engineer</span>
                </div>
                <span className="text-xs font-mono font-medium text-brand-dark tabular-nums shrink-0">
                  78% Verified Fit
                </span>
              </div>

              {/* Claimed vs Demonstrated Rows */}
              <div className="divide-y divide-border-subtle">
                {SAMPLE_VERIFICATION_ROWS.map((row) => (
                  <div key={row.skill} className="px-4 py-3 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium text-content-primary truncate">
                          {row.skill}
                        </span>
                        <Badge variant={row.variant}>{row.status}</Badge>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-content-secondary shrink-0">
                        {row.confidence}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs text-content-muted truncate">{row.evidence}</span>
                      <div className="w-20 h-1 bg-surface-muted rounded-sm overflow-hidden shrink-0">
                        <div className={`h-full ${row.barColor}`} style={{ width: row.barWidth }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Grounded Bullet Diff Preview */}
              <div className="p-4 bg-surface-subtle border-t border-border-subtle space-y-2">
                <div className="text-xs font-medium text-content-secondary">
                  Truth-checked resume revision
                </div>
                <div className="diff-container">
                  <div className="diff-original">
                    - Built backend APIs and worked on PostgreSQL database performance.
                  </div>
                  <div className="diff-improved">
                    + Engineered Express REST APIs with indexed PostgreSQL queries and Zod schema validation.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quiet 5-Step Pipeline Strip */}
        <section className="py-12 border-b border-border-subtle">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-6">
            <h2 className="text-lg font-semibold text-content-primary">
              How SkillTwin evaluates career readiness
            </h2>
            <span className="text-xs text-content-muted">
              Deterministic pipeline · Zero invented metrics
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border border-border-subtle rounded-lg bg-surface-canvas divide-y sm:divide-y-0 sm:divide-x divide-border-subtle">
            {PIPELINE_STEPS.map((item) => (
              <div key={item.step} className="p-4 flex flex-col gap-1.5">
                <span className="font-mono text-xs text-brand-blue tabular-nums">{item.step}</span>
                <h3 className="text-sm font-semibold text-content-primary">{item.title}</h3>
                <p className="text-xs text-content-secondary leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Asymmetric Principles & Assessment Breakdown */}
        <section id="verification-model" className="pt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-surface-canvas border border-border-subtle rounded-lg p-5 space-y-2">
              <div className="flex items-center gap-2 text-content-primary">
                <Code2 size={16} strokeWidth={1.5} className="text-content-secondary" />
                <h3 className="text-sm font-semibold">Claimed vs. Demonstrated Skills</h3>
              </div>
              <p className="text-xs text-content-secondary leading-relaxed">
                Anyone can list Docker or Testing in a skills section. SkillTwin inspects project bullets,
                architecture, and GitHub codebase evidence to assign honest proficiency levels.
              </p>
            </div>

            <div className="bg-surface-canvas border border-border-subtle rounded-lg p-5 space-y-2">
              <div className="flex items-center gap-2 text-content-primary">
                <FileSearch size={16} strokeWidth={1.5} className="text-content-secondary" />
                <h3 className="text-sm font-semibold">Zero-Hallucination Optimization</h3>
              </div>
              <p className="text-xs text-content-secondary leading-relaxed">
                Never fabricates percentages or unpracticed tools. Proposes grounded bullet improvements
                and flags exactly where missing evidence must be built first.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface-canvas border border-border-subtle rounded-lg p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-border-subtle">
              <div>
                <div className="flex items-center gap-2">
                  <GitCompare size={16} strokeWidth={1.5} className="text-content-secondary" />
                  <h3 className="text-sm font-semibold text-content-primary">
                    Deterministic 5-Tier Gap Engine
                  </h3>
                </div>
                <p className="text-xs text-content-secondary mt-1">
                  Transparent requirement classification rather than opaque scoring.
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={onEnterApp}>
                Analyze Your Resume
              </Button>
            </div>

            <div className="divide-y divide-border-subtle">
              <div className="py-3 flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 size={16} strokeWidth={1.5} className="text-status-success shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-content-primary">React.js</div>
                    <div className="text-xs text-content-secondary mt-0.5">
                      Listed in resume and corroborated across two production projects.
                    </div>
                  </div>
                </div>
                <Badge variant="match">Match · Strong</Badge>
              </div>

              <div className="py-3 flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={16} strokeWidth={1.5} className="text-status-warning shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-content-primary">Docker</div>
                    <div className="text-xs text-content-secondary mt-0.5">
                      Claimed in skills list, but containerfiles or orchestration are not demonstrated.
                    </div>
                  </div>
                </div>
                <Badge variant="partial">Weak Evidence</Badge>
              </div>

              <div className="py-3 flex items-start justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <XCircle size={16} strokeWidth={1.5} className="text-status-error shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-content-primary">Automated Testing</div>
                    <div className="text-xs text-content-secondary mt-0.5">
                      Required for target role; unit or integration test suites are missing from evidence.
                    </div>
                  </div>
                </div>
                <Badge variant="gap">Critical Gap</Badge>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

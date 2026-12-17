import React, { useMemo } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  BarChart2,
  Upload,
  CheckCircle2,
  Target,
  Clock,
  Briefcase,
  FileText,
  Layers,
  Award,
  Zap,
  RotateCcw,
  Info,
  Check,
  ChevronRight,
} from "lucide-react";
import { Card } from "../common/Card.js";
import { Badge } from "../common/Badge.js";
import { Button } from "../common/Button.js";
import { ProgressBar } from "../common/ProgressBar.js";
import { EmptyState } from "../common/EmptyState.js";
import {
  computeCareerReadiness,
  type ResumeExtraction,
  type SkillMatrix,
  type JobExtraction,
  type GapAnalysisReport,
  type CareerReadinessReport,
  type NextBestAction,
  type ReadinessAreaItem,
  type TopJobGapItem,
  type SafeUser,
} from "@skilltwin/contracts";
import type { ActiveScreen } from "../../types/navigation.js";

interface DashboardViewProps {
  currentUser?: SafeUser | null;
  resume: ResumeExtraction | null;
  matrix: SkillMatrix | null;
  job?: JobExtraction | null;
  gapReport: GapAnalysisReport | null;
  readinessReport?: CareerReadinessReport | null;
  onNavigate: (screen: ActiveScreen) => void;
  onRefreshReadiness?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentUser,
  resume,
  matrix,
  job,
  gapReport,
  readinessReport: externalReport,
  onNavigate,
  onRefreshReadiness,
}) => {
  if (!matrix) {
    return (
      <EmptyState
        icon={<Upload size={24} strokeWidth={1.5} />}
        title="Your developer profile is ready to build"
        description="Upload your resume to generate your evidence-based skill matrix, gap analyses, and target job readiness."
        actionText="Upload Resume"
        onAction={() => onNavigate("resume_upload")}
      />
    );
  }

  // Derive deterministic career readiness report if not supplied externally
  const report: CareerReadinessReport = useMemo(() => {
    if (externalReport) return externalReport;
    return computeCareerReadiness({
      matrix,
      resume,
      job: job || null,
      gapReport,
    });
  }, [externalReport, matrix, resume, job, gapReport]);

  const targetRole = report.targetRole || job?.title || currentUser?.profile?.targetRole || "Target Role Not Set";
  const targetCompany = report.targetCompany || job?.company || "Not Specified";
  const candidateName = report.candidateName || currentUser?.name || resume?.profile?.name || "Developer Twin";

  const getRatingBadgeVariant = (rating: string): "match" | "partial" | "gap" | "neutral" => {
    switch (rating) {
      case "Job Ready":
        return "match";
      case "Competitive":
        return "match";
      case "Developing":
        return "partial";
      case "Needs Targeted Prep":
      default:
        return "gap";
    }
  };

  const getPriorityBadgeVariant = (priority: string): "gap" | "partial" | "neutral" => {
    switch (priority) {
      case "Critical":
        return "gap";
      case "High":
        return "partial";
      default:
        return "neutral";
    }
  };

  const getTierIcon = (tier: string) => {
    switch (tier) {
      case "work_experience":
        return <Briefcase size={14} strokeWidth={1.5} className="text-brand-blue" />;
      case "project":
        return <Layers size={14} strokeWidth={1.5} className="text-brand-blue" />;
      case "education_certification":
        return <Award size={14} strokeWidth={1.5} className="text-brand-blue" />;
      default:
        return <FileText size={14} strokeWidth={1.5} className="text-content-muted" />;
    }
  };

  const handleActionClick = (action: NextBestAction) => {
    const screenMap: Record<string, ActiveScreen> = {
      gap_analysis: "gap_analysis",
      skill_matrix: "skill_matrix",
      resume_improvement: "resume_improvement",
      tailored_resume: "tailored_resume",
      interview_simulator: "interview_simulator",
      jd_upload: "jd_upload",
      resume_upload: "resume_upload",
      project_recommendations: "project_recommendations",
      projects: "project_recommendations",
    };
    if (
      action.targetScreen === "projects" ||
      action.targetScreen === "project_recommendations" ||
      action.title.toLowerCase().includes("project")
    ) {
      onNavigate("project_recommendations");
      return;
    }
    const target = screenMap[action.targetScreen] || "gap_analysis";
    onNavigate(target);
  };

  return (
    <div className="flex flex-col gap-6" data-testid="career-readiness-dashboard">
      {/* 1. Header Context & Quick Actions Bar */}
      <div className="bg-surface-canvas border border-border-subtle rounded-lg p-5 shadow-subtle flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex flex-col gap-1 max-w-2xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-brand-dark bg-brand-light px-2 py-0.5 rounded-sm border border-blue-200 inline-flex items-center gap-1.5">
              <Target size={13} strokeWidth={1.5} /> Target Benchmark
            </span>
            <span className="text-xs text-content-muted tabular-nums">
              Evaluated {new Date(report.evaluatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </span>
          </div>
          <h1 className="text-xl font-semibold text-content-primary tracking-tight" data-testid="dashboard-title">
            Career Readiness: {targetRole}
          </h1>
          <p className="text-xs text-content-secondary leading-relaxed">
            Target Company: <strong className="text-content-primary font-medium">{targetCompany}</strong> · Verifiable readiness score derived deterministically from evidence depth, required skill coverage, and critical gaps.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {onRefreshReadiness && (
            <Button
              variant="outline"
              size="sm"
              icon={<RotateCcw size={13} />}
              onClick={onRefreshReadiness}
            >
              Re-evaluate
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigate("gap_analysis")}
          >
            Gap Analysis
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigate("skill_matrix")}
          >
            Skill Matrix
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigate("interview_simulator")}
          >
            Simulator
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<ArrowRight size={13} />}
            onClick={() => onNavigate("resume_improvement")}
          >
            Resume Optimizer
          </Button>
        </div>
      </div>

      {/* 2. Top Compact Stat Cards Row (4 metrics, pure figure + comparison) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between gap-2">
            <span className="stat-label">Overall Readiness</span>
            <Badge variant={getRatingBadgeVariant(report.overallRating)}>
              {report.overallRating}
            </Badge>
          </div>
          <div className="stat-value text-brand-blue" data-testid="readiness-score-value">
            {report.overallScore}
            <span className="text-base font-medium text-content-muted ml-1">/ 100</span>
          </div>
          <div className="stat-subtext">Deterministic composite index</div>
        </div>

        <div className="stat-card">
          <span className="stat-label">Required Coverage</span>
          <div className="stat-value">{report.skillCoverage.requiredPercentage}%</div>
          <div className="stat-subtext tabular-nums">
            {report.skillCoverage.requiredCovered} of {report.skillCoverage.requiredTotal} mandatory skills
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-label">Skills Tracked</span>
          <div className="stat-value">{matrix.summary.totalSkills}</div>
          <div className="stat-subtext tabular-nums">
            {matrix.summary.demonstratedCount} demonstrated in evidence
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-label">Critical Gaps</span>
          <div
            className={`stat-value ${
              report.skillCoverage.criticalGapsCount > 0 ? "text-status-error" : "text-status-success"
            }`}
          >
            {report.skillCoverage.criticalGapsCount}
          </div>
          <div className="stat-subtext">
            {report.skillCoverage.criticalGapsCount > 0 ? "Mandatory blockers" : "No mandatory blockers"}
          </div>
        </div>
      </div>

      {/* 3. Asymmetric Main Split: 2/3 Readiness & Gap Ledger + 1/3 Next Actions Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 2/3: Executive Assessment, Coverage, Evidence & Gap Ledger */}
        <div className="xl:col-span-8 flex flex-col gap-5">
          {/* Executive Assessment & Formula Breakdown */}
          <Card
            title="Readiness Executive Assessment"
            description="Transparent scoring breakdown across role alignment, requirement coverage, and proof depth."
            action={
              <span className="text-xs font-mono tabular-nums text-content-secondary">
                Alignment: <strong className="text-content-primary">{gapReport ? `${gapReport.summary.alignmentScore}%` : `${report.overallScore}%`}</strong>
              </span>
            }
          >
            <p className="text-sm text-content-secondary leading-relaxed mb-4" data-testid="readiness-executive-summary">
              {report.executiveSummary}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-border-subtle text-xs">
              <div className="p-3 bg-surface-subtle rounded-md border border-border-subtle flex justify-between items-center">
                <span className="text-content-secondary">Alignment (40%)</span>
                <span className="font-mono font-semibold text-content-primary tabular-nums">
                  {report.scoreBreakdown.alignmentComponent.toFixed(1)} pts
                </span>
              </div>
              <div className="p-3 bg-surface-subtle rounded-md border border-border-subtle flex justify-between items-center">
                <span className="text-content-secondary">Coverage (35%)</span>
                <span className="font-mono font-semibold text-content-primary tabular-nums">
                  {report.scoreBreakdown.coverageComponent.toFixed(1)} pts
                </span>
              </div>
              <div className="p-3 bg-surface-subtle rounded-md border border-border-subtle flex justify-between items-center">
                <span className="text-content-secondary">Evidence (25%)</span>
                <span className="font-mono font-semibold text-content-primary tabular-nums">
                  {report.scoreBreakdown.evidenceComponent.toFixed(1)} pts
                </span>
              </div>
            </div>

            {report.scoreBreakdown.criticalGapPenalty > 0 && (
              <div className="mt-3 flex justify-between items-center text-xs text-status-error font-medium px-3 py-2 bg-red-50 border border-red-200 rounded-md">
                <span>Critical Gap Penalty Applied</span>
                <span className="font-mono tabular-nums">
                  -{report.scoreBreakdown.criticalGapPenalty} pts
                </span>
              </div>
            )}

            <p className="text-xs text-content-muted mt-4 leading-normal font-mono bg-surface-subtle p-2.5 rounded-sm border border-border-subtle">
              Formula: {report.scoreBreakdown.formula}
            </p>
          </Card>

          {/* Skill Coverage Breakdown */}
          <Card
            title="Skill Coverage Breakdown"
            description="Structured assessment separating mandatory role criteria from preferred qualifications."
            action={
              <span className="text-xs text-content-secondary font-medium tabular-nums">
                Overall: <strong className="text-brand-blue font-semibold">{report.skillCoverage.overallPercentage}%</strong>
              </span>
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Required Skills Coverage */}
              <div className="flex flex-col gap-2 p-4 bg-surface-subtle rounded-md border border-border-subtle">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-content-primary">Required Role Skills</span>
                    <Badge variant="gap">Mandatory</Badge>
                  </div>
                  <span className="font-mono text-sm font-semibold text-brand-blue tabular-nums">
                    {report.skillCoverage.requiredPercentage}%
                  </span>
                </div>
                <ProgressBar value={report.skillCoverage.requiredPercentage} color="#2563EB" />
                <div className="flex justify-between items-center text-xs text-content-secondary mt-1 tabular-nums">
                  <span>Demonstrated: {report.skillCoverage.requiredCovered} of {report.skillCoverage.requiredTotal}</span>
                  <span className="text-status-error font-medium">
                    {report.skillCoverage.criticalGapsCount} Critical Gaps
                  </span>
                </div>
              </div>

              {/* Preferred Skills Coverage */}
              <div className="flex flex-col gap-2 p-4 bg-surface-subtle rounded-md border border-border-subtle">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-content-primary">Preferred Qualifications</span>
                    <Badge variant="neutral">Nice to have</Badge>
                  </div>
                  <span className="font-mono text-sm font-semibold text-content-secondary tabular-nums">
                    {report.skillCoverage.preferredPercentage}%
                  </span>
                </div>
                <ProgressBar value={report.skillCoverage.preferredPercentage} color="#525252" />
                <div className="flex justify-between items-center text-xs text-content-secondary mt-1 tabular-nums">
                  <span>Demonstrated: {report.skillCoverage.preferredCovered} of {report.skillCoverage.preferredTotal}</span>
                  <span className="text-content-muted">Non-mandatory criteria</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Evidence Strength Distribution */}
          <Card
            title="Evidence Strength Distribution"
            description="Depth and origin of documented proof across all skills in your developer profile."
            action={
              <div className="flex items-center gap-2 text-xs text-content-secondary tabular-nums">
                <span>Mean Confidence: <strong className="text-brand-blue font-semibold">{report.evidenceStrength.averageConfidence}%</strong></span>
              </div>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {report.evidenceStrength.tiers.map((tier) => (
                <div
                  key={tier.tier}
                  className="bg-surface-canvas border border-border-subtle rounded-md p-3.5 flex flex-col justify-between hover:border-border-strong transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-content-primary">
                        {getTierIcon(tier.tier)}
                        <span>{tier.label}</span>
                      </div>
                      <span className="font-mono font-semibold text-xs text-brand-blue tabular-nums">
                        {tier.percentage}%
                      </span>
                    </div>
                    <ProgressBar value={tier.percentage} color={tier.tier === "claimed_only" ? "#737373" : "#2563EB"} />
                    <div className="text-xs text-content-secondary mt-2 mb-2 tabular-nums">
                      {tier.skillCount} {tier.skillCount === 1 ? "skill" : "skills"} documented
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border-subtle flex flex-wrap gap-1">
                    {tier.skills.slice(0, 3).map((skillName) => (
                      <span
                        key={skillName}
                        className="text-xs bg-surface-muted text-content-primary px-2 py-0.5 rounded-sm font-medium"
                      >
                        {skillName}
                      </span>
                    ))}
                    {tier.skills.length > 3 && (
                      <span className="text-xs text-content-muted font-medium">
                        +{tier.skills.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Top Target Role Gaps Table */}
          <Card
            title="Top Target Role Gaps"
            description="Priority-ordered skill gaps that create hiring risk for this specific role."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate("gap_analysis")}
              >
                Open Gap Analysis ({report.topJobGaps.length})
              </Button>
            }
          >
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Skill</th>
                    <th>Importance</th>
                    <th>Priority</th>
                    <th>Required vs Current</th>
                    <th>Gap Rationale & Action Tip</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {report.topJobGaps.map((gap: TopJobGapItem) => (
                    <tr key={gap.id}>
                      <td>
                        <div className="font-semibold text-xs text-content-primary">{gap.skill}</div>
                        <div className="text-xs text-content-muted">{gap.category}</div>
                      </td>
                      <td>
                        <Badge variant={gap.importance === "Required" ? "gap" : "neutral"}>
                          {gap.importance}
                        </Badge>
                      </td>
                      <td>
                        <Badge variant={getPriorityBadgeVariant(gap.priorityLevel)}>
                          {gap.priorityLevel}
                        </Badge>
                      </td>
                      <td>
                        <div className="text-xs font-medium text-content-primary">
                          Req: {gap.requiredProficiency}
                        </div>
                        <div className="text-xs text-content-muted">
                          Current: {gap.currentProficiency}
                        </div>
                      </td>
                      <td className="max-w-md">
                        <p className="text-xs text-content-secondary leading-snug">{gap.gapRationale}</p>
                        <p className="text-xs text-brand-blue mt-1 font-medium">{gap.actionTip}</p>
                      </td>
                      <td>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onNavigate("gap_analysis")}
                        >
                          Resolve
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Strongest Areas vs. Weakest Areas Comparative Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Strongest Areas */}
            <Card
              title="Demonstrated Technical Strengths"
              description="Strongest technology clusters with verified multi-source evidence."
            >
              <div className="flex flex-col gap-3">
                {report.strongestAreas.map((area: ReadinessAreaItem) => (
                  <div
                    key={area.id}
                    className="p-3.5 bg-surface-subtle border border-border-subtle rounded-md flex flex-col gap-2"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-content-primary">{area.areaName}</span>
                        <Badge variant="match">Demonstrated</Badge>
                      </div>
                      <span className="font-mono text-xs font-semibold text-brand-blue tabular-nums">
                        {area.confidenceScore}%
                      </span>
                    </div>
                    <ProgressBar value={area.confidenceScore} color="#2563EB" />
                    <p className="text-xs text-content-secondary leading-relaxed">
                      {area.evidenceSummary}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {area.skills.map((skill) => (
                        <span
                          key={skill}
                          className="text-xs bg-surface-canvas border border-border-subtle text-content-primary px-2 py-0.5 rounded-sm font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Weakest Areas */}
            <Card
              title="Weakest Areas / Evidence Deficits"
              description="Categories with missing proof or low proficiency holding back readiness."
            >
              <div className="flex flex-col gap-3">
                {report.weakestAreas.map((area: ReadinessAreaItem) => (
                  <div
                    key={area.id}
                    className="p-3.5 bg-surface-subtle border border-border-subtle rounded-md flex flex-col gap-2"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-content-primary">{area.areaName}</span>
                        <Badge variant="gap">Deficit</Badge>
                      </div>
                      <span className="font-mono text-xs font-semibold text-content-secondary tabular-nums">
                        {area.confidenceScore}%
                      </span>
                    </div>
                    <ProgressBar value={area.confidenceScore} color="#737373" />
                    <p className="text-xs text-content-secondary leading-relaxed">
                      {area.evidenceSummary}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {area.skills.map((skill) => (
                        <span
                          key={skill}
                          className="text-xs bg-surface-canvas border border-red-200 text-status-error px-2 py-0.5 rounded-sm font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>

        {/* Right 1/3: Next Best Actions Rail */}
        <aside className="xl:col-span-4 bg-surface-canvas border border-border-subtle rounded-lg p-5 shadow-card flex flex-col gap-4">
          <div className="pb-4 border-b border-border-subtle">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2">
                <Zap size={16} strokeWidth={1.5} className="text-brand-blue shrink-0" />
                <h2 className="text-base font-semibold text-content-primary tracking-tight" data-testid="next-best-actions-heading">
                  Your Next Best Actions
                </h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-content-muted">
                {report.nextBestActions.length} items
              </span>
            </div>
            <p className="text-xs text-content-secondary leading-relaxed">
              High-leverage steps to raise readiness from {report.overallRating}.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {report.nextBestActions.map((action: NextBestAction) => (
              <div
                key={action.id}
                className="bg-surface-subtle border border-border-subtle rounded-md p-4 flex flex-col gap-3 hover:border-border-strong transition-colors"
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-sm bg-brand-light text-brand-dark border border-blue-200 flex items-center justify-center text-xs font-mono font-semibold shrink-0 tabular-nums">
                      {action.rank}
                    </span>
                    <h3 className="font-semibold text-sm text-content-primary leading-snug">
                      {action.title}
                    </h3>
                  </div>
                  <Badge variant={getPriorityBadgeVariant(action.priority)}>
                    {action.priority}
                  </Badge>
                </div>

                <p className="text-xs text-content-secondary leading-relaxed">
                  <strong className="text-content-primary font-medium">Why it matters:</strong> {action.whyItMatters}
                </p>

                <div className="text-xs text-content-secondary bg-surface-canvas p-2.5 rounded-sm border border-border-subtle">
                  <strong className="text-content-primary font-medium block mb-1">Evidence Basis</strong>
                  {action.evidenceBasis}
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-content-muted">
                    Recommended Implementation Steps
                  </span>
                  {action.actionSteps.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-xs text-content-primary">
                      <Check size={13} strokeWidth={1.75} className="text-brand-blue mt-0.5 shrink-0" />
                      <span>{step}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-border-subtle flex flex-col gap-2.5">
                  <div className="flex flex-wrap gap-1">
                    {action.relatedSkills.map((s) => (
                      <span
                        key={s}
                        className="text-xs bg-surface-canvas border border-border-subtle text-content-secondary px-2 py-0.5 rounded-sm font-medium"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<ArrowRight size={13} strokeWidth={1.5} />}
                    onClick={() => handleActionClick(action)}
                    className="w-full justify-center"
                  >
                    {action.actionButtonText}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};

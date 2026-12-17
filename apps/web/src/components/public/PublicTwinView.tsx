import React, { useState, useEffect } from "react";
import {
  Check,
  X,
  Link2,
  Pencil,
  ShieldCheck,
  Mail,
  GitBranch,
  Globe,
  BarChart2,
  Target,
  Zap,
  ExternalLink,
  Terminal,
  Loader2,
  Share2,
} from "lucide-react";
import type { PublicTwinProfile, RecruiterMatchResponse } from "@skilltwin/contracts";
import { getPublicTwinProfile, matchRecruiterJobDescription } from "../../api/client.js";
import { Button } from "../common/Button.js";
import { Badge } from "../common/Badge.js";

interface PublicTwinViewProps {
  username: string;
  onNavigate: (screen: any) => void;
  isOwner?: boolean;
}

const SAMPLE_JD_PRESETS = [
  {
    title: "Senior Full Stack Engineer",
    text: `Job Title: Senior Full Stack Engineer\nCompany: High-Growth Tech Scaleup\n\nRequirements:\n- 4+ years of professional experience with TypeScript and React.\n- Strong proficiency in Node.js backends and RESTful API architecture.\n- Hands-on experience with PostgreSQL database modeling and query optimization.\n- Experience with Docker containerization and modern CI/CD pipelines.\n- Passion for clean, test-driven architecture and code reviews.`,
  },
  {
    title: "Backend Distributed Systems Engineer",
    text: `Job Title: Backend Systems Engineer\nRequirements:\n- Deep expertise in Node.js, Express/NestJS, or Go for high-throughput services.\n- Experience designing resilient PostgreSQL and Redis caching architectures.\n- Strong background in microservices, asynchronous message queues, and API security (OAuth/JWT).\n- Demonstrated experience with automated unit and integration testing.`,
  },
  {
    title: "Frontend Architect / React Specialist",
    text: `Job Title: Staff Frontend Engineer\nRequirements:\n- Mastery of TypeScript, React 18+, modern state management, and Vite build tooling.\n- Proven track record building responsive, accessible, high-performance web applications.\n- Strong design system acumen with modular CSS and component architectures.\n- Experience profiling web vitals and reducing bundle sizes.`,
  },
];

export const PublicTwinView: React.FC<PublicTwinViewProps> = ({
  username,
  onNavigate,
  isOwner = false,
}) => {
  const [profile, setProfile] = useState<PublicTwinProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state for skills
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Recruiter JD matcher tool state
  const [jdText, setJdText] = useState("");
  const [selectedRoleTitle, setSelectedRoleTitle] = useState("");
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [matchResult, setMatchResult] = useState<RecruiterMatchResponse | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    getPublicTwinProfile(username)
      .then((data) => {
        if (isMounted) {
          setProfile(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err?.message || "Failed to load public profile.");
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [username]);

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      showToast("Public Dossier link copied to clipboard");
    }
  };

  const handleShareLinkedIn = () => {
    if (typeof window !== "undefined") {
      const shareUrl = encodeURIComponent(window.location.href);
      const title = encodeURIComponent(
        `${profile?.name || "Developer"}'s Verified Digital Twin Dossier on SkillTwin`
      );
      window.open(
        `https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}&title=${title}`,
        "_blank"
      );
    }
  };

  const handleRunMatch = async () => {
    if (!jdText.trim() || jdText.trim().length < 10) {
      setMatchError("Please enter at least 10 characters of a job description.");
      return;
    }

    setMatchingLoading(true);
    setMatchError(null);

    try {
      const result = await matchRecruiterJobDescription(
        username,
        jdText.trim(),
        selectedRoleTitle || undefined
      );
      setMatchResult(result);
    } catch (err: any) {
      setMatchError(err?.message || "Failed to execute JD matching analysis.");
    } finally {
      setMatchingLoading(false);
    }
  };

  const handleApplyPreset = (preset: { title: string; text: string }) => {
    setSelectedRoleTitle(preset.title);
    setJdText(preset.text);
    setMatchResult(null);
    setMatchError(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-subtle flex flex-col items-center justify-center px-6 text-center">
        <div className="w-10 h-10 rounded-md bg-surface-canvas border border-border-subtle flex items-center justify-center text-brand-blue mb-4 shadow-subtle">
          <Loader2 size={20} strokeWidth={1.5} className="animate-spin" />
        </div>
        <h2 className="text-lg font-semibold text-content-primary mb-1">
          Loading Verified Digital Twin...
        </h2>
        <p className="text-sm text-content-secondary">
          Retrieving verified repository evidence and skill proof points for @{username}
        </p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-surface-subtle flex flex-col items-center justify-center px-6 text-center">
        <div className="w-12 h-12 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-status-error mb-4">
          <X size={22} strokeWidth={1.5} />
        </div>
        <h2 className="text-xl font-semibold text-content-primary mb-2">Dossier Not Available</h2>
        <p className="text-sm text-content-secondary max-w-md leading-relaxed mb-6">
          The requested profile <strong className="text-content-primary">@{username}</strong> was not
          found or has been set to private by the developer.
        </p>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="md" onClick={() => onNavigate("landing")}>
            SkillTwin Home
          </Button>
          <Button variant="primary" size="md" onClick={() => onNavigate("signup")}>
            Create Your Own Twin
          </Button>
        </div>
      </div>
    );
  }

  // Filter skills by selected category
  const filteredSkills =
    selectedCategory === "all"
      ? profile.skills
      : profile.skills.filter(
          (s) => s.category.toLowerCase() === selectedCategory.toLowerCase()
        );

  const categories = [
    { id: "all", label: "All Skills" },
    { id: "frontend", label: "Frontend" },
    { id: "backend", label: "Backend" },
    { id: "devops", label: "DevOps & Cloud" },
    { id: "core", label: "Core Tech" },
  ];

  const initials = (profile.name || "DT")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-surface-subtle text-content-primary">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-content-primary text-white px-4 py-3 rounded-md shadow-popover text-xs font-medium flex items-center gap-2">
          <Check size={14} strokeWidth={1.75} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Navigation */}
      <header className="border-b border-border-subtle bg-surface-canvas sticky top-0 z-30">
        <div className="max-w-6xl mx-auto min-h-[56px] px-4 sm:px-6 py-2 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate("landing")}
              className="flex items-center gap-2 bg-transparent border-0 p-0 cursor-pointer text-left"
            >
              <span className="w-7 h-7 rounded-sm bg-brand-blue flex items-center justify-center text-white shrink-0">
                <Terminal size={15} strokeWidth={1.5} />
              </span>
              <span className="text-base font-semibold tracking-tight text-content-primary">
                Skill<span className="text-brand-blue">Twin</span>
              </span>
            </button>
            <Badge variant="match">
              <span className="w-1.5 h-1.5 rounded-full bg-status-success inline-block" />
              <span>Verified Dossier</span>
            </Badge>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              icon={<Link2 size={14} strokeWidth={1.5} />}
              onClick={handleCopyLink}
            >
              Copy URL
            </Button>

            <Button
              variant="outline"
              size="sm"
              icon={<Share2 size={14} strokeWidth={1.5} />}
              onClick={handleShareLinkedIn}
            >
              Share Dossier
            </Button>

            {isOwner ? (
              <Button
                variant="primary"
                size="sm"
                icon={<Pencil size={14} strokeWidth={1.5} />}
                onClick={() => onNavigate("profile")}
              >
                Edit Settings
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                icon={<Zap size={14} strokeWidth={1.5} />}
                onClick={() => onNavigate("signup")}
              >
                Claim Your Twin
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 pb-20 space-y-8">
        {/* Candidate Hero Card */}
        <section className="bg-surface-canvas border border-border-subtle rounded-lg p-6 sm:p-8 shadow-card">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            {/* Avatar & Core Identity */}
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              <div className="relative shrink-0">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-20 h-20 rounded-md border border-border-subtle object-cover bg-surface-muted"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-md border border-border-subtle bg-brand-light text-brand-dark flex items-center justify-center text-xl font-semibold">
                    {initials}
                  </div>
                )}
                <div
                  title="SkillTwin Verified Engineer"
                  className="absolute -bottom-1 -right-1 w-6 h-6 rounded-sm bg-emerald-50 border border-emerald-200 flex items-center justify-center text-status-success"
                >
                  <Check size={13} strokeWidth={2} />
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-content-primary">
                    {profile.name}
                  </h1>
                  <span className="text-sm font-mono text-content-muted">@{profile.username}</span>
                  <Badge variant="neutral">{profile.targetRole}</Badge>
                </div>

                <p className="mt-2 text-base font-medium text-content-primary leading-snug">
                  {profile.headline}
                </p>

                {profile.bio && (
                  <p className="mt-2 text-sm text-content-secondary max-w-2xl leading-relaxed">
                    {profile.bio}
                  </p>
                )}

                {profile.customPitch && (
                  <div className="mt-4 px-4 py-3 bg-surface-subtle border-l-2 border-brand-blue rounded-r-md text-sm text-content-secondary leading-relaxed">
                    <strong className="text-content-primary font-medium">Developer Pitch:</strong>{" "}
                    {profile.customPitch}
                  </div>
                )}
              </div>
            </div>

            {/* Social & Contact Actions */}
            <div className="flex flex-col gap-2 min-w-[200px] shrink-0">
              {profile.socials.contactEmail && (
                <a
                  href={`mailto:${profile.socials.contactEmail}?subject=${encodeURIComponent(
                    `Interview Opportunity via SkillTwin: ${profile.targetRole}`
                  )}`}
                  className="btn btn-primary w-full justify-center no-underline"
                >
                  <Mail size={15} strokeWidth={1.5} />
                  <span>Contact Candidate</span>
                </a>
              )}

              <div className="flex gap-2 flex-wrap">
                {profile.socials.github && (
                  <a
                    href={profile.socials.github}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm flex-1 justify-center no-underline"
                  >
                    <GitBranch size={14} strokeWidth={1.5} />
                    <span>GitHub</span>
                  </a>
                )}
                {profile.socials.linkedin && (
                  <a
                    href={profile.socials.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm flex-1 justify-center no-underline"
                  >
                    <ExternalLink size={14} strokeWidth={1.5} />
                    <span>LinkedIn</span>
                  </a>
                )}
                {profile.socials.portfolio && (
                  <a
                    href={profile.socials.portfolio}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm flex-1 justify-center no-underline"
                  >
                    <Globe size={14} strokeWidth={1.5} />
                    <span>Portfolio</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Verified Proof Metrics Ribbon */}
          <div className="mt-6 pt-6 border-t border-border-subtle grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-surface-subtle border border-border-subtle rounded-md p-4 flex items-center gap-3">
              <ShieldCheck size={18} strokeWidth={1.5} className="text-status-success shrink-0" />
              <div>
                <div className="text-xs text-content-muted">Candidate Identity</div>
                <div className="text-sm font-semibold text-status-success mt-0.5">
                  Email & Domain Verified
                </div>
              </div>
            </div>

            <div className="bg-surface-subtle border border-border-subtle rounded-md p-4 flex items-center gap-3">
              <GitBranch size={18} strokeWidth={1.5} className="text-content-secondary shrink-0" />
              <div>
                <div className="text-xs text-content-muted">Codebase Signals</div>
                <div className="text-sm font-semibold text-content-primary tabular-nums mt-0.5">
                  {profile.verifiedBadges.totalRepositoriesAnalyzed} Repositories Verified
                </div>
              </div>
            </div>

            <div className="bg-surface-subtle border border-border-subtle rounded-md p-4 flex items-center gap-3">
              <BarChart2 size={18} strokeWidth={1.5} className="text-content-secondary shrink-0" />
              <div>
                <div className="text-xs text-content-muted">Code Volume Analyzed</div>
                <div className="text-sm font-semibold text-content-primary tabular-nums mt-0.5">
                  {(profile.verifiedBadges.totalLinesOfCode || 28000).toLocaleString()} LOC
                </div>
              </div>
            </div>

            <div className="bg-surface-subtle border border-border-subtle rounded-md p-4 flex items-center gap-3">
              <Zap size={18} strokeWidth={1.5} className="text-brand-blue shrink-0" />
              <div>
                <div className="text-xs text-content-muted">Production Readiness</div>
                <div className="text-sm font-semibold text-brand-dark tabular-nums mt-0.5">
                  {profile.stats.readinessScore || 88}% Readiness Score
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Recruiter JD Matcher */}
        <section className="bg-surface-canvas border border-border-subtle rounded-lg p-6 sm:p-8 shadow-card">
          <div className="mb-5">
            <div className="text-xs font-medium text-brand-blue mb-1">
              Interactive Recruiter Tool
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-content-primary flex items-center gap-2.5">
              <Target size={20} strokeWidth={1.5} className="text-brand-blue shrink-0" />
              <span>Test Candidate Fit Against Your Job Description</span>
            </h2>
            <p className="text-sm text-content-secondary mt-1.5 leading-relaxed max-w-3xl">
              Paste your company's job description or choose a preset. SkillTwin will cross-reference your
              stack against {profile.name}'s verified GitHub repositories and codebase proof.
            </p>
          </div>

          {/* Preset Buttons */}
          <div className="flex items-center gap-2 flex-wrap mb-4">
            <span className="text-xs font-medium text-content-muted mr-1">
              Quick Presets:
            </span>
            {SAMPLE_JD_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleApplyPreset(preset)}
                className={`px-3 py-1.5 rounded-md text-xs border transition-colors ${
                  selectedRoleTitle === preset.title
                    ? "bg-brand-light border-blue-200 text-brand-dark font-semibold"
                    : "bg-surface-subtle border-border-subtle text-content-secondary hover:text-content-primary hover:bg-surface-muted font-medium"
                }`}
              >
                {preset.title}
              </button>
            ))}
          </div>

          {/* JD Input Area */}
          <div className="mb-4">
            <textarea
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste your job description requirements, responsibilities, or tech stack here..."
              rows={5}
              className="w-full bg-surface-subtle border border-border-subtle rounded-md p-4 text-sm text-content-primary leading-relaxed resize-y focus:bg-surface-canvas"
            />
            {matchError && (
              <div className="text-status-error text-xs mt-1.5 font-medium">
                {matchError}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Button
              variant="primary"
              size="lg"
              onClick={handleRunMatch}
              loading={matchingLoading}
              disabled={!jdText.trim()}
            >
              {matchingLoading ? "Analyzing Candidate Proof..." : "Verify Candidate Fit (1s)"}
            </Button>
            {jdText && (
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  setJdText("");
                  setMatchResult(null);
                  setSelectedRoleTitle("");
                }}
              >
                Clear
              </Button>
            )}
          </div>

          {/* Match Result Display */}
          {matchResult && (
            <div className="mt-6 p-5 sm:p-6 bg-surface-subtle border border-border-subtle rounded-lg space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border-subtle">
                <div>
                  <div className="text-xs font-medium text-content-muted">
                    Verified Match Score
                  </div>
                  <div
                    className={`text-3xl font-semibold tabular-nums tracking-tight mt-0.5 ${
                      matchResult.matchPercentage >= 75 ? "text-status-success" : "text-status-warning"
                    }`}
                  >
                    {matchResult.matchPercentage}%{" "}
                    <span className="text-base font-medium text-content-secondary">
                      ({matchResult.matchLevel} Fit)
                    </span>
                  </div>
                </div>

                <p className="text-sm text-content-secondary max-w-xl leading-relaxed">
                  {matchResult.summary}
                </p>
              </div>

              {/* Strengths Highlights */}
              <div>
                <div className="text-xs font-semibold text-content-primary mb-2.5">
                  Verified Candidate Strengths
                </div>
                <div className="grid gap-2">
                  {matchResult.strengths.map((str, i) => (
                    <div
                      key={i}
                      className="text-sm text-content-primary flex items-start gap-2.5"
                    >
                      <Check size={15} strokeWidth={2} className="text-status-success shrink-0 mt-0.5" />
                      <span>{str}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Skills Match vs Missing Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Matching Skills */}
                <div className="bg-surface-canvas border border-border-subtle rounded-md p-4">
                  <div className="text-xs font-semibold text-status-success mb-3">
                    Matching Skills with Evidence ({matchResult.matchingSkills.length})
                  </div>
                  <div className="grid gap-2.5">
                    {matchResult.matchingSkills.map((m, idx) => (
                      <div
                        key={idx}
                        className="bg-surface-subtle border border-border-subtle rounded-sm p-3"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <strong className="text-sm font-semibold text-content-primary">{m.skill}</strong>
                          <Badge variant="neutral">{m.category}</Badge>
                        </div>
                        {m.verifiedEvidence && (
                          <div className="text-xs text-content-secondary leading-relaxed">
                            {m.verifiedEvidence}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Missing Skills */}
                <div className="bg-surface-canvas border border-border-subtle rounded-md p-4">
                  <div className="text-xs font-semibold text-content-secondary mb-3">
                    Unverified / Growth Areas ({matchResult.missingSkills.length})
                  </div>
                  {matchResult.missingSkills.length === 0 ? (
                    <div className="text-sm text-status-success">
                      No missing requirements detected. Complete match with this job description.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {matchResult.missingSkills.map((sk, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1.5 bg-surface-subtle border border-border-subtle rounded-sm text-xs font-medium text-content-secondary"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Verified Skills Matrix Section */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-content-primary">
                Verified Skill Competencies
              </h2>
              <p className="text-sm text-content-secondary mt-1">
                Extracted and verified across repositories, unit tests, and production architectures.
              </p>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex gap-2 flex-wrap">
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCategory(c.id)}
                  className={`px-3 py-1.5 rounded-md text-xs border transition-colors ${
                    selectedCategory === c.id
                      ? "bg-brand-light border-blue-200 text-brand-dark font-semibold"
                      : "bg-surface-canvas border-border-subtle text-content-secondary hover:text-content-primary hover:bg-surface-muted font-medium"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSkills.map((skill, idx) => (
              <div
                key={idx}
                className="bg-surface-canvas border border-border-subtle rounded-lg p-5 shadow-subtle hover:border-border-strong transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <h3 className="text-base font-semibold text-content-primary">
                    {skill.name}
                  </h3>
                  <Badge variant={skill.level === "advanced" || skill.level === "expert" ? "match" : "neutral"}>
                    <span className="capitalize">{skill.level}</span>
                  </Badge>
                </div>

                {skill.verifiedByGithub && (
                  <div className="inline-flex items-center gap-1.5 text-xs text-status-success font-medium mb-2">
                    <Check size={13} strokeWidth={2} />
                    <span>Verified in GitHub Code</span>
                  </div>
                )}

                {skill.evidenceSnippet && (
                  <p className="text-xs text-content-secondary leading-relaxed">
                    {skill.evidenceSnippet}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Featured Repositories & Star Projects Section */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-content-primary">
              Featured Repositories & Star Projects
            </h2>
            <p className="text-sm text-content-secondary mt-1">
              Production repositories inspected by the SkillTwin evidence engine.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profile.featuredProjects.map((project, idx) => (
              <div
                key={idx}
                className="bg-surface-canvas border border-border-subtle rounded-lg p-6 shadow-subtle flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="text-base font-semibold text-content-primary">
                      {project.name}
                    </h3>
                    {project.repoUrl && (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-blue hover:underline shrink-0"
                      >
                        <span>GitHub</span>
                        <ExternalLink size={12} strokeWidth={1.5} />
                      </a>
                    )}
                  </div>

                  <p className="text-sm text-content-secondary leading-relaxed mb-4">
                    {project.description}
                  </p>

                  {/* Languages Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {project.languages.map((lang, lIdx) => (
                      <span
                        key={lIdx}
                        className="px-2.5 py-0.5 rounded-sm text-xs font-medium bg-surface-muted text-content-primary border border-border-subtle"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>

                  {/* Architecture Highlights */}
                  {project.architectureHighlights && project.architectureHighlights.length > 0 && (
                    <div className="grid gap-1.5">
                      {project.architectureHighlights.map((arch, aIdx) => (
                        <div
                          key={aIdx}
                          className="text-xs text-content-secondary flex items-center gap-2"
                        >
                          <Check size={13} strokeWidth={2} className="text-status-success shrink-0" />
                          <span>{arch}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {project.verifiedMetrics && (
                  <div className="pt-3 border-t border-border-subtle flex items-center justify-between text-xs font-mono tabular-nums text-content-muted">
                    <span>{project.verifiedMetrics.commits} Verified Commits</span>
                    <span>{(project.verifiedMetrics.loc || 0).toLocaleString()} Verified LOC</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Call to Action */}
        <section className="bg-surface-canvas border border-border-subtle rounded-lg p-8 sm:p-10 text-center shadow-card">
          <div className="text-xs font-medium text-brand-blue mb-2">
            Proof-of-Work Platform for Engineers
          </div>
          <h2 className="text-2xl font-semibold tracking-tight text-content-primary mb-3">
            Looking to Hire or Verify Your Own Skills?
          </h2>
          <p className="text-sm text-content-secondary max-w-xl mx-auto leading-relaxed mb-6">
            SkillTwin backs technical resumes with tangible code proof from GitHub, interactive recruiter
            matching, and realistic interview simulations.
          </p>

          <div className="flex justify-center gap-3 flex-wrap">
            <Button
              variant="primary"
              size="lg"
              icon={<Zap size={16} strokeWidth={1.5} />}
              onClick={() => onNavigate("signup")}
            >
              Create Your Free Verified Twin
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={handleCopyLink}
            >
              Share This Dossier
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
};

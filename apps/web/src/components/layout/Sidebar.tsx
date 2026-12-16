import React from "react";
import {
  LayoutDashboard,
  FileText,
  BarChart2,
  Briefcase,
  GitCompare,
  FileCheck2,
  Terminal,
  ShieldCheck,
  Layers,
  MessageSquare,
  Code2,
  FileCode,
  User,
  Settings,
  X,
} from "lucide-react";
import type { ActiveScreen } from "../../types/navigation.js";

interface SidebarProps {
  currentScreen: ActiveScreen;
  onNavigate: (screen: ActiveScreen) => void;
  skillCount: number;
  criticalGapCount: number;
  candidateName: string;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentScreen,
  onNavigate,
  skillCount,
  criticalGapCount,
  candidateName,
  isMobileOpen = false,
  onMobileClose,
}) => {
  const isScreenActive = (
    target: "dashboard" | "resume" | "skills" | "job_analysis" | "gap_analysis" | "recommendations" | "tailored_resume" | "interview_simulator" | "project_recommendations" | "evidence" | "latex_studio" | "profile" | "settings"
  ) => {
    switch (target) {
      case "dashboard":
        return currentScreen === "dashboard";
      case "resume":
        return currentScreen === "resume" || currentScreen === "resume_upload" || currentScreen === "resume_view";
      case "skills":
        return currentScreen === "skills" || currentScreen === "skill_matrix";
      case "job_analysis":
        return currentScreen === "job_analysis" || currentScreen === "jd_analysis" || currentScreen === "jd_upload";
      case "gap_analysis":
        return currentScreen === "gap_analysis";
      case "recommendations":
        return currentScreen === "recommendations" || currentScreen === "resume_improvement";
      case "tailored_resume":
        return currentScreen === "tailored_resume";
      case "interview_simulator":
        return currentScreen === "interview_simulator";
      case "project_recommendations":
        return currentScreen === "project_recommendations";
      case "evidence":
        return currentScreen === "evidence";
      case "latex_studio":
        return currentScreen === "latex_studio";
      case "profile":
      case "settings":
        return currentScreen === "profile" || currentScreen === "settings";
      default:
        return false;
    }
  };

  const handleNavClick = (screen: ActiveScreen) => {
    onNavigate(screen);
    if (onMobileClose) {
      onMobileClose();
    }
  };

  const sidebarContent = (
    <aside
      className={`sidebar ${
        isMobileOpen
          ? "fixed inset-y-0 left-0 z-50 w-64 shadow-popover flex flex-col bg-surface-canvas"
          : "hidden md:flex"
      }`}
    >
      <div className="sidebar-header">
        <button
          type="button"
          className="brand-title cursor-pointer bg-transparent border-0 p-0 text-left"
          onClick={() => handleNavClick("landing")}
        >
          <span className="w-7 h-7 rounded-sm bg-brand-blue flex items-center justify-center text-white shrink-0">
            <Terminal size={15} strokeWidth={1.5} />
          </span>
          <span>
            Skill<span className="text-brand-blue">Twin</span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-medium px-2 py-0.5 bg-surface-muted border border-border-subtle rounded-sm text-content-muted tabular-nums">
            v0.2
          </span>
          {isMobileOpen && onMobileClose && (
            <button
              onClick={onMobileClose}
              className="p-1.5 rounded-md text-content-secondary hover:bg-surface-subtle md:hidden transition-colors"
              aria-label="Close Navigation"
            >
              <X size={18} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      <div className="overflow-y-auto flex-1 pb-5">
        <div className="nav-section-label">Navigation</div>
        <div className="nav-list">
          {/* 1. Dashboard */}
          <button
            data-testid="nav-dashboard"
            className={`nav-button ${isScreenActive("dashboard") ? "active" : ""}`}
            onClick={() => handleNavClick("dashboard")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <LayoutDashboard size={16} strokeWidth={1.5} />
            </span>
            <span>Dashboard</span>
          </button>

          {/* 2. Resume */}
          <button
            data-testid="nav-resume"
            className={`nav-button ${isScreenActive("resume") ? "active" : ""}`}
            onClick={() => handleNavClick("resume_upload")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <FileText size={16} strokeWidth={1.5} />
            </span>
            <span>Resume</span>
          </button>

          {/* 3. Skills */}
          <button
            data-testid="nav-matrix"
            className={`nav-button ${isScreenActive("skills") ? "active" : ""}`}
            onClick={() => handleNavClick("skill_matrix")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <BarChart2 size={16} strokeWidth={1.5} />
            </span>
            <span>Skills</span>
            {skillCount > 0 && <span className="nav-badge tabular-nums">{skillCount}</span>}
          </button>

          {/* 4. Job Analysis */}
          <button
            data-testid="nav-jd-analysis"
            className={`nav-button ${isScreenActive("job_analysis") ? "active" : ""}`}
            onClick={() => handleNavClick("jd_analysis")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <Briefcase size={16} strokeWidth={1.5} />
            </span>
            <span>Job Analysis</span>
          </button>
          <button
            data-testid="nav-jd-upload"
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onClick={() => handleNavClick("jd_upload")}
          >
            Upload Job Description
          </button>

          {/* 5. Gap Analysis */}
          <button
            data-testid="nav-gap-analysis"
            className={`nav-button ${isScreenActive("gap_analysis") ? "active" : ""}`}
            onClick={() => handleNavClick("gap_analysis")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <GitCompare size={16} strokeWidth={1.5} />
            </span>
            <span>Gap Analysis</span>
            {criticalGapCount > 0 && (
              <span className="nav-badge tabular-nums !bg-red-50 !text-status-error border border-red-200">
                {criticalGapCount}
              </span>
            )}
          </button>

          {/* 6. Recommendations */}
          <button
            data-testid="nav-resume-optimizer"
            className={`nav-button ${isScreenActive("recommendations") ? "active" : ""}`}
            onClick={() => handleNavClick("resume_improvement")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <FileCheck2 size={16} strokeWidth={1.5} />
            </span>
            <span>Recommendations</span>
          </button>

          {/* 7. Tailored Resume (Phase 7) */}
          <button
            data-testid="nav-tailored-resume"
            className={`nav-button ${isScreenActive("tailored_resume") ? "active" : ""}`}
            onClick={() => handleNavClick("tailored_resume")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <Layers size={16} strokeWidth={1.5} />
            </span>
            <span>Tailored Resume</span>
          </button>

          {/* 8. Interview Simulator (Phase 9) */}
          <button
            data-testid="nav-interview-simulator"
            className={`nav-button ${isScreenActive("interview_simulator") ? "active" : ""}`}
            onClick={() => handleNavClick("interview_simulator")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <MessageSquare size={16} strokeWidth={1.5} />
            </span>
            <span>Interview Simulator</span>
          </button>

          {/* 9. Recommended Projects (Phase 10) */}
          <button
            data-testid="nav-project-recommendations"
            className={`nav-button ${isScreenActive("project_recommendations") ? "active" : ""}`}
            onClick={() => handleNavClick("project_recommendations")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <Code2 size={16} strokeWidth={1.5} />
            </span>
            <span>Recommended Projects</span>
          </button>

          {/* 10. Evidence Verification (Phase 11) */}
          <button
            data-testid="nav-evidence"
            className={`nav-button ${isScreenActive("evidence") ? "active" : ""}`}
            onClick={() => handleNavClick("evidence")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <ShieldCheck size={16} strokeWidth={1.5} />
            </span>
            <span>Evidence</span>
          </button>

          {/* 11. LaTeX Resume Studio (Overleaf Style) */}
          <button
            data-testid="nav-latex-studio"
            className={`nav-button ${isScreenActive("latex_studio") ? "active" : ""}`}
            onClick={() => handleNavClick("latex_studio")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <FileCode size={16} strokeWidth={1.5} />
            </span>
            <span>LaTeX Studio</span>
            <span className="nav-badge !bg-brand-light !text-brand-dark border border-blue-200">
              ATS
            </span>
          </button>

          {/* 12. Developer Profile (Phase 13) */}
          <button
            data-testid="nav-profile"
            className={`nav-button ${isScreenActive("profile") ? "active" : ""}`}
            onClick={() => handleNavClick("profile")}
          >
            <span className="w-5 h-5 flex items-center justify-center shrink-0">
              <User size={16} strokeWidth={1.5} />
            </span>
            <span>Profile</span>
          </button>
        </div>
      </div>

      <div className="sidebar-footer">
        <button
          type="button"
          className="active-profile-card w-full text-left cursor-pointer hover:border-border-strong transition-colors"
          onClick={() => handleNavClick("profile")}
          title="View & Edit Developer Profile"
          data-testid="footer-profile-btn"
        >
          <div className="avatar-badge">
            {candidateName
              .split(" ")
              .map((n) => n[0])
              .join("")
              .substring(0, 2)
              .toUpperCase() || "ME"}
          </div>
          <div className="overflow-hidden">
            <div className="text-sm font-medium text-content-primary truncate">
              {candidateName || "Developer Profile"}
            </div>
            <div className="text-xs font-medium text-status-success flex items-center gap-1.5 mt-0.5">
              <ShieldCheck size={13} strokeWidth={1.5} />
              <span>Evidence Verified</span>
            </div>
          </div>
        </button>
      </div>
    </aside>
  );

  return <>{sidebarContent}</>;
};

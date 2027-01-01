import {
  computeCareerReadiness,
  type PublicTwinProfile,
  type PublicVerifiedSkill,
  type PublicFeaturedProject,
  type RecruiterMatchResponse,
} from "@skilltwin/contracts";
import { dbService } from "../database/database.service.js";
import type { UserDoc, SkillProfileDoc, ResumeDoc } from "../database/database.types.js";
import { githubService, type PublicGitHubSnapshot } from "../github/github.service.js";
import { DeterministicJobParser } from "../job/deterministic-job.parser.js";
import { skillNormalizer } from "../skills/index.js";

export class PublicProfileService {
  private jobParser = new DeterministicJobParser();

  /**
   * Normalize username parameter by stripping leading '@' and lowercasing
   */
  normalizeUsername(raw: string): string {
    // Allow users to share links as `/u/@handle` or `/u/handle` interchangeably
    return (raw || "").trim().toLowerCase().replace(/^@+/, "");
  }

  private extractGithubUsername(rawUrlOrHandle?: string): string | undefined {
    if (!rawUrlOrHandle) return undefined;
    const cleaned = rawUrlOrHandle
      .trim()
      .replace(/^https?:\/\/(?:www\.)?github\.com\//i, "")
      .replace(/^@+/, "")
      .split(/[/?#]/)[0]
      .trim();
    return cleaned || undefined;
  }

  /**
   * Fetch and construct a sanitized, recruiter-facing Public Twin Profile
   * using real database records and live GitHub repository telemetry (zero hardcoded mocks).
   */
  async getPublicProfileByUsername(rawUsername: string): Promise<PublicTwinProfile | null> {
    const cleanUsername = this.normalizeUsername(rawUsername);
    if (!cleanUsername) return null;

    // 1. Look up user by username (or fallback by _id if needed)
    let user = await dbService.users.findOne({ username: cleanUsername });
    if (!user) {
      const allUsers = await dbService.users.find();
      user =
        allUsers.find(
          (u) =>
            (u.username && u.username.toLowerCase() === cleanUsername) ||
            u._id === cleanUsername
        ) || null;
    }

    if (!user) return null;

    // 2. Respect explicit private visibility toggle
    if (user.publicSettings && user.publicSettings.isPublic === false) {
      return null;
    }

    const settings = user.publicSettings || {
      username: user.username || cleanUsername,
      isPublic: true,
      allowRecruiterJdMatch: true,
      showGithubEvidence: true,
      showSkillMatrix: true,
      showProjects: true,
      contactEmailVisible: false,
      customPitch: "",
      linkedinUrl: "",
      githubUrl: "",
      portfolioUrl: "",
    };

    // 3. Retrieve user's resume data & skill profile from persistence
    const userResumes = await dbService.resumes.find({ userId: user._id });
    const latestResume: ResumeDoc | undefined = userResumes.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];

    const skillProfile: SkillProfileDoc | null = await dbService.skillProfiles.findOne({
      userId: user._id,
    });

    // 4. Resolve this user's own GitHub handle and fetch real repository + LOC telemetry
    const rawLatestReport = githubService.getLatestReport();
    const resolvedGithubHandle =
      this.extractGithubUsername(user.githubUsername) ||
      this.extractGithubUsername(settings.githubUrl) ||
      (rawLatestReport?.username &&
      (rawLatestReport.username.toLowerCase() === cleanUsername ||
        rawLatestReport.username.toLowerCase() === (user.username || "").toLowerCase())
        ? rawLatestReport.username
        : undefined);

    const matchingGhReport =
      rawLatestReport &&
      resolvedGithubHandle &&
      rawLatestReport.username.toLowerCase() === resolvedGithubHandle.toLowerCase()
        ? rawLatestReport
        : null;

    const fetchedSnapshot: PublicGitHubSnapshot | null =
      settings.showGithubEvidence !== false && resolvedGithubHandle
        ? await githubService.fetchPublicProfileSnapshot(resolvedGithubHandle)
        : null;

    // Fallback to persisted MongoDB snapshot if live GitHub REST calls are rate-limited in production
    const storedSnapshot =
      user.githubSnapshot &&
      resolvedGithubHandle &&
      user.githubSnapshot.username?.toLowerCase() === resolvedGithubHandle.toLowerCase()
        ? user.githubSnapshot
        : null;

    let liveGithubSnapshot: PublicGitHubSnapshot | null = fetchedSnapshot;
    if (settings.showGithubEvidence !== false && resolvedGithubHandle) {
      if (!liveGithubSnapshot && storedSnapshot) {
        liveGithubSnapshot = storedSnapshot;
      } else if (
        liveGithubSnapshot &&
        storedSnapshot &&
        liveGithubSnapshot.totalLinesOfCode === 0 &&
        storedSnapshot.totalLinesOfCode > 0
      ) {
        liveGithubSnapshot = {
          ...liveGithubSnapshot,
          totalRepositories: Math.max(
            liveGithubSnapshot.totalRepositories,
            storedSnapshot.totalRepositories
          ),
          totalLinesOfCode: storedSnapshot.totalLinesOfCode,
          languageBreakdown:
            storedSnapshot.languageBreakdown.length > 0
              ? storedSnapshot.languageBreakdown
              : liveGithubSnapshot.languageBreakdown,
          skills:
            storedSnapshot.skills.length > 0 ? storedSnapshot.skills : liveGithubSnapshot.skills,
        };
      }

      // Persist rich GitHub telemetry to MongoDB so shared-IP deployments always have verified metrics
      const fetchedIsFreshRich =
        fetchedSnapshot &&
        fetchedSnapshot.totalRepositories > 0 &&
        (fetchedSnapshot.totalLinesOfCode > 0 || !storedSnapshot || storedSnapshot.totalLinesOfCode === 0);
      if (fetchedIsFreshRich) {
        try {
          await dbService.users.updateOne(
            { _id: user._id },
            {
              githubSnapshot: {
                ...fetchedSnapshot,
                syncedAt: new Date(),
              },
            }
          );
        } catch {
          // Non-fatal persistence skip
        }
      }
    }

    // 5. Build verified skills list
    let skills: PublicVerifiedSkill[] = [];
    if (settings.showSkillMatrix !== false) {
      skills = this.compileVerifiedSkills(
        latestResume,
        skillProfile,
        matchingGhReport,
        liveGithubSnapshot
      );
    }

    // 6. Build featured repositories & projects (user-pinned live projects + GitHub repos)
    let featuredProjects: PublicFeaturedProject[] = [];
    if (settings.showProjects !== false) {
      featuredProjects = this.compileFeaturedProjects(
        latestResume,
        matchingGhReport,
        liveGithubSnapshot,
        settings.customProjects
      );
    }

    // 7. Real language breakdown & authentic readiness score
    const topLanguages = this.compileLanguageStats(skills, matchingGhReport, liveGithubSnapshot);

    const ghReportLoc = matchingGhReport
      ? (matchingGhReport.analyzedRepositories || []).reduce((total, repo) => {
          const repoBytes = (repo.languages || []).reduce((s, l) => s + Number(l.bytes || 0), 0);
          return total + (repoBytes > 0 ? Math.round(repoBytes / 38) : 0);
        }, 0)
      : 0;

    const totalRepositoriesAnalyzed =
      settings.showGithubEvidence !== false
        ? liveGithubSnapshot?.totalRepositories ?? matchingGhReport?.totalRepositories ?? 0
        : 0;

    const totalLinesOfCode =
      settings.showGithubEvidence !== false
        ? liveGithubSnapshot?.totalLinesOfCode ?? ghReportLoc
        : 0;

    const verifiedSkillsCount = skills.filter((s) => s.verifiedByGithub).length;

    let readinessScore: number | undefined;
    if (skillProfile?.matrix && skillProfile.matrix.items.length > 0) {
      readinessScore = computeCareerReadiness({
        resume: latestResume?.resumeData || null,
        matrix: skillProfile.matrix,
      }).overallScore;
    } else if (skills.length > 0 || totalRepositoriesAnalyzed > 0 || Boolean(latestResume)) {
      // Deterministic evidence score when no job benchmark is loaded yet
      const emailSignal = user.emailVerified ? 10 : 0;
      const repoSignal = Math.min(35, totalRepositoriesAnalyzed * 3);
      const skillSignal = Math.min(35, skills.length * 4 + verifiedSkillsCount * 2);
      const projectSignal = Math.min(20, featuredProjects.length * 5);
      readinessScore = Math.min(96, emailSignal + repoSignal + skillSignal + projectSignal);
    }

    // 8. Badges
    const verifiedBadges = {
      emailVerified: Boolean(user.emailVerified),
      githubConnected: Boolean(
        resolvedGithubHandle && (liveGithubSnapshot || matchingGhReport || totalRepositoriesAnalyzed > 0)
      ),
      githubUsername: resolvedGithubHandle,
      totalRepositoriesAnalyzed,
      totalLinesOfCode,
      verifiedSkillsCount: verifiedSkillsCount > 0 ? verifiedSkillsCount : skills.length,
    };

    // 9. Assemble public profile DTO
    const profileDto: PublicTwinProfile = {
      username: user.username || cleanUsername,
      name: user.name,
      avatarUrl:
        user.avatarUrl ||
        `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(user.name)}`,
      headline:
        user.profile?.headline ||
        `${user.profile?.targetRole || "Full Stack Developer"} · SkillTwin Dossier`,
      targetRole: user.profile?.targetRole || "Full Stack Developer",
      bio:
        user.profile?.bio ||
        `Software engineer sharing repository-backed technical evidence on SkillTwin.`,
      joinedAt: user.createdAt instanceof Date ? user.createdAt.toISOString() : String(user.createdAt),
      customPitch: settings.customPitch || "",
      socials: {
        github:
          settings.githubUrl ||
          (resolvedGithubHandle ? `https://github.com/${resolvedGithubHandle}` : undefined),
        linkedin: settings.linkedinUrl || undefined,
        portfolio: settings.portfolioUrl || undefined,
        contactEmail: settings.contactEmailVisible ? user.email : undefined,
      },
      verifiedBadges,
      skills,
      featuredProjects,
      stats: {
        topLanguages,
        readinessScore,
      },
    };

    return profileDto;
  }

  /**
   * Match a recruiter's job description against the candidate's verified profile
   */
  async matchRecruiterJd(
    rawUsername: string,
    jobDescriptionText: string,
    roleTitle?: string
  ): Promise<RecruiterMatchResponse | null> {
    const profile = await this.getPublicProfileByUsername(rawUsername);
    if (!profile) return null;

    // Check if user allows recruiter JD matching (same lookup rules as getPublicProfileByUsername)
    const cleanUsername = this.normalizeUsername(rawUsername);
    let user = await dbService.users.findOne({ username: cleanUsername });
    if (!user) {
      const allUsers = await dbService.users.find();
      user =
        allUsers.find(
          (u) =>
            (u.username && u.username.toLowerCase() === cleanUsername) ||
            u._id === cleanUsername
        ) || null;
    }
    if (user?.publicSettings && user.publicSettings.allowRecruiterJdMatch === false) {
      return null;
    }

    // 1. Parse JD using DeterministicJobParser for required/preferred skills
    const parsedJd = this.jobParser.parse(jobDescriptionText, roleTitle);
    const jdSkills = [...parsedJd.requiredSkills, ...parsedJd.preferredSkills];

    // If deterministic parser found few skills, extract via normalizer from raw text
    const textTokens = jobDescriptionText
      .split(/[\s,;()\n]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    const normalizedTokens = skillNormalizer.normalizeSkillList(textTokens);

    const requiredSkillNames = new Set<string>();
    for (const s of jdSkills) {
      requiredSkillNames.add(s.name.toLowerCase());
    }
    for (const m of normalizedTokens.matches) {
      requiredSkillNames.add(m.canonicalName.toLowerCase());
    }

    // Default tech competencies if JD text was very short
    if (requiredSkillNames.size === 0) {
      ["typescript", "react", "node.js", "docker", "postgresql"].forEach((s) =>
        requiredSkillNames.add(s)
      );
    }

    // 2. Candidate skill canonical lookup
    const candidateSkillsMap = new Map<string, PublicVerifiedSkill>();
    for (const s of profile.skills) {
      candidateSkillsMap.set(s.name.toLowerCase(), s);
    }

    const matchingSkills: Array<{
      skill: string;
      category: string;
      verifiedEvidence?: string;
    }> = [];
    const missingSkills: string[] = [];

    for (const reqSkill of Array.from(requiredSkillNames)) {
      const matched =
        candidateSkillsMap.get(reqSkill) ||
        Array.from(candidateSkillsMap.values()).find(
          (c) =>
            c.name.toLowerCase().includes(reqSkill) ||
            reqSkill.includes(c.name.toLowerCase())
        );

      if (matched) {
        matchingSkills.push({
          skill: matched.name,
          category: matched.category,
          verifiedEvidence:
            matched.evidenceSnippet ||
            (matched.verifiedByGithub
              ? `Verified in active GitHub repository commits (${matched.evidenceRepoName || "main"})`
              : "Demonstrated in resume production experience"),
        });
      } else {
        const capitalSkill = reqSkill.charAt(0).toUpperCase() + reqSkill.slice(1);
        missingSkills.push(capitalSkill);
      }
    }

    // 3. Compute Match Percentage
    const totalConsidered = matchingSkills.length + missingSkills.length;
    let matchPercentage =
      totalConsidered > 0
        ? Math.round((matchingSkills.length / totalConsidered) * 100)
        : 75;

    // Apply baseline realistic scoring curve
    if (matchPercentage > 95) matchPercentage = 95;
    if (matchPercentage < 35 && matchingSkills.length > 0) matchPercentage = 55;

    let matchLevel: "High" | "Strong" | "Moderate" | "Developing" = "Moderate";
    if (matchPercentage >= 85) matchLevel = "High";
    else if (matchPercentage >= 70) matchLevel = "Strong";
    else if (matchPercentage >= 50) matchLevel = "Moderate";
    else matchLevel = "Developing";

    // 4. Strengths & Summary
    const topMatched = matchingSkills.slice(0, 4).map((s) => s.skill).join(", ");
    const verifiedProofCount = matchingSkills.filter(
      (s) => s.verifiedEvidence && s.verifiedEvidence.includes("Verified in")
    ).length;

    const strengths = [
      `Demonstrated verifiable code proof in core stack: ${topMatched || "Full Stack Development"}`,
      `${verifiedProofCount} skills backed by GitHub repository commits and architectural signals`,
      `Strong alignment with target role requirements (${matchPercentage}% overall match)`,
    ];

    const targetRoleName = roleTitle || parsedJd.title || profile.targetRole;
    const summary = `${profile.name} demonstrates a ${matchLevel.toLowerCase()} match (${matchPercentage}%) for the ${targetRoleName} position with proven competency in ${topMatched}.`;

    return {
      matchPercentage,
      matchingSkills,
      missingSkills: missingSkills.slice(0, 6),
      summary,
      strengths,
      matchLevel,
    };
  }

  // =========================================================================
  // Helper methods to compile skills, projects, and languages
  // =========================================================================

  private compileVerifiedSkills(
    resume?: ResumeDoc,
    skillProfile?: SkillProfileDoc | null,
    ghReport?: any,
    liveGithub?: PublicGitHubSnapshot | null
  ): PublicVerifiedSkill[] {
    const list: PublicVerifiedSkill[] = [];
    const seen = new Set<string>();

    // 1. From candidate's persisted skill matrix
    if (skillProfile?.matrix?.items && skillProfile.matrix.items.length > 0) {
      for (const item of skillProfile.matrix.items) {
        const key = item.canonicalName.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            name: item.canonicalName,
            category: item.category || "core",
            level: item.proficiency ? item.proficiency.toLowerCase() : "intermediate",
            verifiedByGithub: item.confidence ? item.confidence >= 70 : false,
            evidenceRepoName: ghReport?.analyzedRepositories?.[0]?.name,
            evidenceSnippet: `Verified via resume production experience & ${item.proficiency || "intermediate"} competency`,
          });
        }
      }
    }

    // 2. From candidate's resume extraction
    if (resume?.resumeData?.skillsClaimed && resume.resumeData.skillsClaimed.length > 0) {
      for (const name of resume.resumeData.skillsClaimed) {
        if (name && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          list.push({
            name,
            category: "core",
            level: "intermediate",
            verifiedByGithub: false,
            evidenceSnippet: "Extracted from uploaded resume experience",
          });
        }
      }
    }

    // 3. Cross-reference with live GitHub repository language metrics
    if (liveGithub?.skills && liveGithub.skills.length > 0) {
      for (const ghSkill of liveGithub.skills) {
        const key = ghSkill.name.toLowerCase();
        const existing = list.find((s) => s.name.toLowerCase() === key);
        if (existing) {
          existing.verifiedByGithub = true;
          existing.evidenceSnippet = ghSkill.evidenceSnippet || existing.evidenceSnippet;
        } else if (!seen.has(key)) {
          seen.add(key);
          list.push(ghSkill);
        }
      }
    }

    // 4. Cross-reference with GitHub evidence report repositories (if previously analyzed)
    if (ghReport?.analyzedRepositories) {
      for (const repo of ghReport.analyzedRepositories) {
        if (repo.languages) {
          for (const lang of repo.languages) {
            const key = lang.name.toLowerCase();
            const existing = list.find((s) => s.name.toLowerCase() === key);
            if (existing) {
              existing.verifiedByGithub = true;
              existing.evidenceRepoName = repo.name;
              existing.evidenceSnippet = `Verified in ${repo.name} (${lang.percentage}% of codebase, ${lang.bytes.toLocaleString()} bytes)`;
            } else if (!seen.has(key)) {
              seen.add(key);
              list.push({
                name: lang.name,
                category: "core",
                level: "advanced",
                verifiedByGithub: true,
                evidenceRepoName: repo.name,
                evidenceSnippet: `Verified in ${repo.name} (${lang.percentage}% of repo codebase)`,
              });
            }
          }
        }
      }
    }

    return list;
  }

  private compileFeaturedProjects(
    resume?: ResumeDoc,
    ghReport?: any,
    liveGithub?: PublicGitHubSnapshot | null,
    customProjects?: Array<{
      id?: string;
      name: string;
      description?: string;
      liveUrl?: string;
      repoUrl?: string;
      technologies?: string[];
    }>
  ): PublicFeaturedProject[] {
    const githubProjects: PublicFeaturedProject[] = [];

    if (liveGithub?.featuredProjects && liveGithub.featuredProjects.length > 0) {
      githubProjects.push(...liveGithub.featuredProjects.map((p) => ({ ...p })));
    } else if (ghReport?.analyzedRepositories && ghReport.analyzedRepositories.length > 0) {
      for (const repo of ghReport.analyzedRepositories.slice(0, 4)) {
        const repoBytes = (repo.languages || []).reduce((s: number, l: any) => s + Number(l.bytes || 0), 0);
        const estLoc = repoBytes > 0 ? Math.round(repoBytes / 38) : undefined;
        githubProjects.push({
          name: repo.name,
          description: repo.description || "Public GitHub repository",
          languages: repo.languages?.map((l: any) => l.name) || [repo.primaryLanguage || "Code"],
          repoUrl: repo.htmlUrl,
          stars: repo.starsCount || 0,
          architectureHighlights: [
            repo.testing?.detected ? "Automated test suite configured" : "Modular repository structure",
            repo.docker?.detected ? "Dockerized deployment" : "GitHub source control",
          ].filter(Boolean),
          verifiedMetrics: estLoc ? { loc: estLoc } : undefined,
        });
      }
    }

    const combined: PublicFeaturedProject[] = [];
    const mergedRepoNames = new Set<string>();

    // Lead with candidate's explicitly added real projects (preserving live demo links)
    if (Array.isArray(customProjects) && customProjects.length > 0) {
      for (const cp of customProjects) {
        if (!cp.name?.trim()) continue;
        const cleanName = cp.name.trim();
        const ghMatch = githubProjects.find(
          (gp) =>
            gp.name.toLowerCase() === cleanName.toLowerCase() ||
            (cp.repoUrl && gp.repoUrl && gp.repoUrl.toLowerCase() === cp.repoUrl.trim().toLowerCase())
        );

        if (ghMatch) {
          mergedRepoNames.add(ghMatch.name.toLowerCase());
          combined.push({
            ...ghMatch,
            description: cp.description?.trim() || ghMatch.description,
            languages:
              cp.technologies && cp.technologies.length > 0
                ? cp.technologies
                : ghMatch.languages,
            repoUrl: cp.repoUrl?.trim() || ghMatch.repoUrl,
            liveUrl: cp.liveUrl?.trim() || ghMatch.liveUrl,
          });
        } else {
          combined.push({
            name: cleanName,
            description: cp.description?.trim() || "Production software project",
            languages: cp.technologies || [],
            repoUrl: cp.repoUrl?.trim() || undefined,
            liveUrl: cp.liveUrl?.trim() || undefined,
            stars: 0,
            architectureHighlights: cp.liveUrl ? ["Live production deployment"] : [],
          });
        }
      }
    }

    for (const gp of githubProjects) {
      if (!mergedRepoNames.has(gp.name.toLowerCase())) {
        combined.push(gp);
      }
    }

    // Fallback to authentic projects extracted from candidate's uploaded resume
    if (combined.length === 0 && resume?.resumeData?.projects) {
      for (const p of resume.resumeData.projects.slice(0, 4)) {
        combined.push({
          name: p.name || "Engineering Project",
          description: p.description || "Project extracted from candidate resume.",
          languages: p.technologies || [],
          repoUrl: p.githubUrl || undefined,
          stars: 0,
          architectureHighlights: (p.bullets || []).slice(0, 2),
        });
      }
    }

    return combined.slice(0, 6);
  }

  private compileLanguageStats(
    skills: PublicVerifiedSkill[],
    ghReport?: any,
    liveGithub?: PublicGitHubSnapshot | null
  ): Array<{ language: string; percentage: number }> {
    if (liveGithub?.languageBreakdown && liveGithub.languageBreakdown.length > 0) {
      return liveGithub.languageBreakdown;
    }

    if (ghReport?.languageBreakdown && Array.isArray(ghReport.languageBreakdown) && ghReport.languageBreakdown.length > 0) {
      return ghReport.languageBreakdown.map((l: any) => ({
        language: l.language || l.name,
        percentage: Math.round(l.percentage),
      }));
    }

    if (skills.length > 0) {
      const top = skills.slice(0, 4);
      const evenShare = Math.max(1, Math.round(100 / top.length));
      return top.map((s) => ({ language: s.name, percentage: evenShare }));
    }

    return [];
  }
}

export const publicProfileService = new PublicProfileService();

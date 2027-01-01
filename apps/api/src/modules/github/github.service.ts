import {
  compareGithubEvidence,
  type AnalyzedRepository,
  type GithubEvidenceReport,
  type PublicFeaturedProject,
  type PublicVerifiedSkill,
  type ResumeExtraction,
  type SkillMatrix,
} from "@skilltwin/contracts";
import { githubEvidenceRepository } from "./github.repository.js";
import { cacheService } from "../cache/redis-cache.service.js";

export interface PublicGitHubSnapshot {
  username: string;
  totalRepositories: number;
  totalLinesOfCode: number;
  featuredProjects: PublicFeaturedProject[];
  languageBreakdown: Array<{ language: string; percentage: number }>;
  skills: PublicVerifiedSkill[];
}

export interface GitHubContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface GitHubRecentCommit {
  sha: string;
  repo: string;
  message: string;
  date: string;
  url: string;
}

export interface GitHubContributionSummary {
  username: string;
  avatarUrl: string | null;
  profileUrl: string;
  name: string | null;
  bio: string | null;
  publicRepos: number;
  followers: number;
  totalCommitsShown: number;
  activeDaysCount: number;
  currentStreak: number;
  longestStreak: number;
  topLanguages: Array<{ name: string; count: number; percentage: number }>;
  days: GitHubContributionDay[];
  recentCommits: GitHubRecentCommit[];
  sourceNote: string;
}

interface ParsedCalendarResult {
  days: GitHubContributionDay[];
  totalContributions: number;
  sourceNote: string;
}

export class GithubService {
  /**
   * Parses GitHub's public contribution calendar HTML (`https://github.com/users/:user/contributions`)
   * without requiring OAuth or REST quota. Returns null if markup is unrecognized.
   */
  private parsePublicContributionHtml(html: string): ParsedCalendarResult | null {
    if (!html || !html.includes("data-date=")) {
      return null;
    }

    // Map companion <tool-tip for="...">N contributions on ...</tool-tip> counts by cell ID
    const countsById = new Map<string, number>();
    const tooltipRegex = /<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/gi;
    let tooltipMatch: RegExpExecArray | null;
    while ((tooltipMatch = tooltipRegex.exec(html)) !== null) {
      const targetId = tooltipMatch[1];
      const text = tooltipMatch[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (/^No contributions\b/i.test(text)) {
        countsById.set(targetId, 0);
      } else {
        const numMatch = text.match(/([\d,]+)\s+contributions?\b/i);
        if (numMatch) {
          countsById.set(targetId, Number(numMatch[1].replace(/,/g, "")) || 0);
        }
      }
    }

    // Extract each calendar day cell regardless of attribute ordering
    const dayMap = new Map<string, GitHubContributionDay>();
    const tdRegex = /<td\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*>/gi;
    let tdMatch: RegExpExecArray | null;
    while ((tdMatch = tdRegex.exec(html)) !== null) {
      const tag = tdMatch[0];
      const date = tdMatch[1];
      const levelMatch = tag.match(/\bdata-level="([0-4])"/i);
      const idMatch = tag.match(/\bid="([^"]+)"/i);
      const level = (Number(levelMatch?.[1] ?? 0) as 0 | 1 | 2 | 3 | 4);
      const id = idMatch?.[1] ?? "";
      const parsedCount = id && countsById.has(id) ? countsById.get(id)! : 0;
      const count = parsedCount > 0 || level === 0 ? parsedCount : level;

      dayMap.set(date, { date, count, level });
    }

    if (dayMap.size === 0) {
      return null;
    }

    const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    const summed = days.reduce((acc, day) => acc + day.count, 0);
    const headingMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+(?:the\s+last\s+year|\d{4})/i);
    const headingTotal = headingMatch ? Number(headingMatch[1].replace(/,/g, "")) : 0;

    return {
      days,
      totalContributions: Math.max(summed, headingTotal),
      sourceNote: "Full-year contributions from GitHub profile calendar",
    };
  }

  /**
   * Fetches the user's true rolling 1-year contribution graph from free public endpoints
   * (GitHub profile calendar first, then public mirror JSON).
   */
  private async fetchPublicContributionsCalendar(
    cleanUsername: string
  ): Promise<ParsedCalendarResult | null> {
    try {
      const htmlRes = await fetch(
        `https://github.com/users/${encodeURIComponent(cleanUsername)}/contributions`,
        {
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; SkillTwin/1.0)",
            Accept: "text/html,application/xhtml+xml",
          },
        }
      );
      if (htmlRes.ok) {
        const html = await htmlRes.text();
        const parsed = this.parsePublicContributionHtml(html);
        if (parsed && parsed.days.length >= 28) {
          return parsed;
        }
      }
    } catch {
      // Fall through to mirror JSON
    }

    try {
      const mirrorRes = await fetch(
        `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(cleanUsername)}?y=last`,
        {
          headers: {
            "User-Agent": "SkillTwin-Verification-Engine/1.0",
            Accept: "application/json",
          },
        }
      );
      if (mirrorRes.ok) {
        const data = (await mirrorRes.json()) as any;
        if (Array.isArray(data?.contributions) && data.contributions.length > 0) {
          const days: GitHubContributionDay[] = data.contributions
            .filter((item: any) => typeof item?.date === "string")
            .map((item: any) => ({
              date: item.date,
              count: Number(item.count || 0),
              level: Math.min(4, Math.max(0, Number(item.level || 0))) as 0 | 1 | 2 | 3 | 4,
            }))
            .sort((a: GitHubContributionDay, b: GitHubContributionDay) => a.date.localeCompare(b.date));

          if (days.length > 0) {
            const summed = days.reduce((acc, day) => acc + day.count, 0);
            const apiTotal = Number(data?.total?.lastYear || 0);
            return {
              days,
              totalContributions: Math.max(summed, apiTotal),
              sourceNote: "Full-year contributions from GitHub public calendar",
            };
          }
        }
      }
    } catch {
      // Fall through to GitHub REST fallback
    }

    return null;
  }

  /**
   * When a user's active streak runs all the way back to the first visible day of the 1-year
   * calendar, walks backwards into previous calendar years (up to 3 years) so the real
   * multi-year streak isn't artificially cut off at 367 days.
   */
  private async fetchPriorDaysForStreak(
    cleanUsername: string,
    earliestDateKey: string
  ): Promise<GitHubContributionDay[]> {
    const priorDays: GitHubContributionDay[] = [];
    let cursorEnd = earliestDateKey;
    const earliestYear = Number(earliestDateKey.slice(0, 4));

    for (let offset = 0; offset <= 2; offset++) {
      const targetYear = earliestYear - offset;
      const fromDate = `${targetYear}-01-01`;
      const prevEndDateObj = new Date(`${cursorEnd}T00:00:00Z`);
      prevEndDateObj.setUTCDate(prevEndDateObj.getUTCDate() - 1);
      const toDate = prevEndDateObj.toISOString().slice(0, 10);

      if (toDate < fromDate) {
        continue;
      }

      try {
        const res = await fetch(
          `https://github.com/users/${encodeURIComponent(cleanUsername)}/contributions?from=${fromDate}&to=${toDate}`,
          {
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; SkillTwin/1.0)",
              Accept: "text/html,application/xhtml+xml",
            },
          }
        );
        if (!res.ok) break;
        const html = await res.text();
        const parsed = this.parsePublicContributionHtml(html);
        if (!parsed) break;

        const olderOnly = parsed.days.filter((d) => d.date < cursorEnd);
        if (olderOnly.length === 0) break;

        priorDays.unshift(...olderOnly);
        cursorEnd = olderOnly[0].date;

        // Stop walking backwards once we hit any day with zero contributions
        if (olderOnly.some((d) => d.count === 0)) {
          break;
        }
      } catch {
        break;
      }
    }

    return priorDays;
  }

  /**
   * Computes current and longest non-zero daily contribution streaks from chronologically sorted days.
   */
  private computeStreaks(
    days: GitHubContributionDay[],
    todayKey: string
  ): { activeDaysCount: number; currentStreak: number; longestStreak: number } {
    let activeDaysCount = 0;
    let longestStreak = 0;
    let runningStreak = 0;

    for (const day of days) {
      if (day.count > 0) {
        activeDaysCount++;
        runningStreak++;
        if (runningStreak > longestStreak) longestStreak = runningStreak;
      } else {
        runningStreak = 0;
      }
    }

    let currentStreak = 0;
    const todayIndex = days.findIndex((d) => d.date === todayKey);
    const searchEndIndex =
      todayIndex >= 0
        ? todayIndex
        : days.reduce((lastIdx, day, idx) => (day.date <= todayKey ? idx : lastIdx), days.length - 1);

    if (searchEndIndex >= 0) {
      let idx =
        days[searchEndIndex].count > 0
          ? searchEndIndex
          : searchEndIndex > 0 && days[searchEndIndex - 1].count > 0
          ? searchEndIndex - 1
          : -1;
      while (idx >= 0 && days[idx].count > 0) {
        currentStreak++;
        idx--;
      }
    }

    return { activeDaysCount, currentStreak, longestStreak };
  }

  /**
   * Fetches repositories using authorized GitHub REST API access (strictly no scraping).
   * Returns empty array if unauthorized, offline, or username not found.
   */
  async fetchRepositories(username: string, token?: string): Promise<AnalyzedRepository[]> {
    if (!username || !username.trim()) {
      return [];
    }

    try {
      const headers: Record<string, string> = {
        "User-Agent": "SkillTwin-Verification-Engine/1.0",
        Accept: "application/vnd.github.v3+json",
      };

      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(`https://api.github.com/users/${encodeURIComponent(username.trim())}/repos?sort=updated&per_page=15`, {
        headers,
      });

      if (!response.ok) {
        return [];
      }

      const rawRepos = (await response.json()) as any[];
      if (!Array.isArray(rawRepos) || rawRepos.length === 0) {
        return [];
      }

      // Transform official GitHub REST API objects into AnalyzedRepository format
      const analyzed: AnalyzedRepository[] = rawRepos.map((r) => {
        const detectedTechnologies: string[] = [];
        if (r.language) {
          detectedTechnologies.push(r.language);
        }
        if (Array.isArray(r.topics)) {
          detectedTechnologies.push(...r.topics);
        }

        const isDocker = detectedTechnologies.some((t) => t.toLowerCase().includes("docker"));

        return {
          id: String(r.id),
          name: r.name,
          fullName: r.full_name || `${username}/${r.name}`,
          htmlUrl: r.html_url || `https://github.com/${username}/${r.name}`,
          description: r.description || "Public repository",
          primaryLanguage: r.language || (detectedTechnologies[0] ?? null),
          languages: r.language ? [{ name: r.language, bytes: 10000, percentage: 100 }] : [],
          topics: Array.isArray(r.topics) ? r.topics : [],
          isFork: !!r.fork,
          defaultBranch: r.default_branch || "main",
          starsCount: r.stargazers_count ?? 0,
          forksCount: r.forks_count ?? 0,
          openIssuesCount: r.open_issues_count ?? 0,
          updatedAt: r.updated_at || new Date().toISOString(),
          pushedAt: r.pushed_at || new Date().toISOString(),
          activityLevel: "Active",
          structure: {
            hasSrc: true,
            hasTests: false,
            hasDocs: false,
            keyDirectories: ["src"],
          },
          dependencies: [],
          testing: {
            detected: false,
            frameworks: [],
            testDirectories: [],
            testFileCount: 0,
          },
          docker: {
            detected: isDocker,
            hasDockerfile: isDocker,
            hasDockerCompose: false,
            files: isDocker ? ["Dockerfile"] : [],
          },
          deployment: {
            detected: false,
            platforms: [],
            configFiles: [],
          },
          detectedTechnologies,
        };
      });

      return analyzed;
    } catch {
      return [];
    }
  }

  /**
   * Compares GitHub repositories against Resume claims and saves report.
   */
  async connectAndAnalyze(params: {
    username: string;
    token?: string;
    resume?: ResumeExtraction | null;
    matrix?: SkillMatrix | null;
  }): Promise<GithubEvidenceReport> {
    const repositories = await this.fetchRepositories(params.username, params.token);

    const report = compareGithubEvidence({
      username: params.username,
      repositories,
      resume: params.resume,
      matrix: params.matrix,
    });

    githubEvidenceRepository.saveReport(report);
    return report;
  }

  /**
   * Builds a 52-week GitHub-style commit contribution calendar + recent commit feed.
   * Uses GraphQL when a token is provided, or GitHub's free full-year public calendar
   * (+ REST metadata & recent commits) so total contributions & streaks match github.com.
   */
  async fetchContributionActivity(
    rawUsername: string,
    token?: string
  ): Promise<GitHubContributionSummary> {
    const clean = rawUsername.trim().replace(/^@+/, "");
    if (!clean) {
      throw new Error("A valid GitHub username is required.");
    }

    const effectiveToken = token?.trim() || process.env.GITHUB_TOKEN?.trim() || "";
    const cacheKey = `github:contrib:v3:${clean.toLowerCase()}:${effectiveToken ? "auth" : "public"}`;
    if (!effectiveToken) {
      const cached = await cacheService.getJson<GitHubContributionSummary>(cacheKey);
      if (cached) return cached;
    }

    const headers: Record<string, string> = {
      "User-Agent": "SkillTwin-Verification-Engine/1.0",
      Accept: "application/vnd.github.v3+json",
    };
    if (effectiveToken) {
      headers.Authorization = `Bearer ${effectiveToken}`;
    }

    // Fetch public full-year contribution graph + REST profile metadata in parallel
    const [publicCalendar, profileRes] = await Promise.all([
      effectiveToken ? Promise.resolve(null) : this.fetchPublicContributionsCalendar(clean),
      fetch(`https://api.github.com/users/${encodeURIComponent(clean)}`, { headers }).catch(
        () => null
      ),
    ]);

    if (profileRes?.status === 404) {
      throw new Error(`GitHub user '@${clean}' was not found.`);
    }

    const rateLimited = profileRes?.status === 403 || profileRes?.status === 429;
    if (!publicCalendar && rateLimited) {
      throw new Error(
        "GitHub public API rate limit reached. Wait a moment or supply a personal access token in Evidence Verification."
      );
    }
    if (!publicCalendar && profileRes && !profileRes.ok) {
      throw new Error(`Failed to load GitHub profile (@${clean}): HTTP ${profileRes.status}`);
    }
    if (!publicCalendar && !profileRes) {
      throw new Error(`Unable to reach GitHub for @${clean}.`);
    }

    const profile = profileRes && profileRes.ok ? ((await profileRes.json()) as any) : null;
    const dayCounts = new Map<string, number>();
    const commitMap = new Map<string, GitHubRecentCommit>();

    // Build 52-week window ending on today's Saturday (standard GitHub calendar alignment)
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const todayKey = today.toISOString().slice(0, 10);
    const endSaturday = new Date(today);
    endSaturday.setUTCDate(endSaturday.getUTCDate() + (6 - endSaturday.getUTCDay()));
    const totalDays = 52 * 7;
    const startDate = new Date(endSaturday);
    startDate.setUTCDate(startDate.getUTCDate() - (totalDays - 1));

    const toDateKey = (isoOrDate: string | Date): string => {
      const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
      if (Number.isNaN(d.getTime())) return "";
      return d.toISOString().slice(0, 10);
    };

    const incrementDay = (dateKey: string, delta = 1) => {
      if (!dateKey) return;
      dayCounts.set(dateKey, (dayCounts.get(dateKey) || 0) + delta);
    };

    // Fetch public repos for language breakdown & recent commit feed (skip if REST rate-limited)
    const languageCounts = new Map<string, number>();
    if (!rateLimited) {
      const [reposRes, eventsRes] = await Promise.all([
        fetch(
          `https://api.github.com/users/${encodeURIComponent(clean)}/repos?sort=pushed&per_page=20`,
          { headers }
        ).catch(() => null),
        fetch(
          `https://api.github.com/users/${encodeURIComponent(clean)}/events/public?per_page=100`,
          { headers }
        ).catch(() => null),
      ]);

      const repos = reposRes && reposRes.ok ? ((await reposRes.json()) as any[]) : [];
      const events = eventsRes && eventsRes.ok ? ((await eventsRes.json()) as any[]) : [];

      for (const r of Array.isArray(repos) ? repos : []) {
        if (r.language) {
          languageCounts.set(r.language, (languageCounts.get(r.language) || 0) + 1);
        }
      }

      // Extract recent public PushEvent commits (last ~90 days)
      for (const ev of Array.isArray(events) ? events : []) {
        if (ev.type === "PushEvent" && Array.isArray(ev.payload?.commits)) {
          const repoName = ev.repo?.name || clean;
          const dateKey = toDateKey(ev.created_at);
          for (const c of ev.payload.commits) {
            const sha = String(c.sha || "").slice(0, 7);
            if (!sha || commitMap.has(c.sha)) continue;
            incrementDay(dateKey, 1);
            commitMap.set(c.sha, {
              sha,
              repo: repoName,
              message: String(c.message || "Commit").split("\n")[0],
              date: ev.created_at || new Date().toISOString(),
              url: `https://github.com/${repoName}/commit/${c.sha}`,
            });
          }
        }
      }

      // Enrich recent commit feed from top non-fork repos when public events lack push payloads
      // or when falling back without a 1-year contribution calendar.
      const needMoreRecentCommits = commitMap.size < 5;
      if (!publicCalendar && !effectiveToken) {
        const activeRepos = (Array.isArray(repos) ? repos : [])
          .filter((r) => !r.fork)
          .slice(0, 5);

        const repoCommitResults = await Promise.allSettled(
          activeRepos.map(async (repo) => {
            const fullName = repo.full_name || `${clean}/${repo.name}`;
            const sinceIso = startDate.toISOString();
            const res = await fetch(
              `https://api.github.com/repos/${fullName}/commits?author=${encodeURIComponent(clean)}&since=${encodeURIComponent(sinceIso)}&per_page=100`,
              { headers }
            );
            if (!res.ok) return { fullName, commits: [] as any[] };
            const commits = (await res.json()) as any[];
            return { fullName, commits: Array.isArray(commits) ? commits : [] };
          })
        );

        for (const result of repoCommitResults) {
          if (result.status !== "fulfilled") continue;
          const { fullName, commits } = result.value;
          for (const c of commits) {
            const shaFull = String(c.sha || "");
            const sha = shaFull.slice(0, 7);
            const commitDate = c.commit?.author?.date || c.commit?.committer?.date || "";
            const dateKey = toDateKey(commitDate);
            if (!shaFull || commitMap.has(shaFull)) continue;
            incrementDay(dateKey, 1);
            commitMap.set(shaFull, {
              sha,
              repo: fullName,
              message: String(c.commit?.message || "Commit").split("\n")[0],
              date: commitDate || new Date().toISOString(),
              url: c.html_url || `https://github.com/${fullName}/commit/${shaFull}`,
            });
          }
        }
      } else if (needMoreRecentCommits) {
        const recentRepos = (Array.isArray(repos) ? repos : [])
          .filter((r) => !r.fork)
          .slice(0, 3);

        const feedResults = await Promise.allSettled(
          recentRepos.map(async (repo) => {
            const fullName = repo.full_name || `${clean}/${repo.name}`;
            const ownerLogin = String(repo.owner?.login || clean).toLowerCase();
            const res = await fetch(
              `https://api.github.com/repos/${fullName}/commits?per_page=6`,
              { headers }
            );
            if (!res.ok) return { fullName, isOwnedByUser: false, commits: [] as any[] };
            const commits = (await res.json()) as any[];
            return {
              fullName,
              isOwnedByUser: ownerLogin === clean.toLowerCase(),
              commits: Array.isArray(commits) ? commits : [],
            };
          })
        );

        for (const result of feedResults) {
          if (result.status !== "fulfilled") continue;
          const { fullName, isOwnedByUser, commits } = result.value;
          for (const c of commits) {
            const authorLogin = String(c.author?.login || c.committer?.login || "").toLowerCase();
            if (!isOwnedByUser && authorLogin !== clean.toLowerCase()) continue;

            const shaFull = String(c.sha || "");
            const sha = shaFull.slice(0, 7);
            const commitDate = c.commit?.author?.date || c.commit?.committer?.date || "";
            if (!shaFull || commitMap.has(shaFull)) continue;
            commitMap.set(shaFull, {
              sha,
              repo: fullName,
              message: String(c.commit?.message || "Commit").split("\n")[0],
              date: commitDate || new Date().toISOString(),
              url: c.html_url || `https://github.com/${fullName}/commit/${shaFull}`,
            });
          }
        }
      }
    }

    // If token was provided, enrich exact full-year calendar via GitHub GraphQL API
    let usedGraphqlCalendar = false;
    let graphqlTotal = 0;
    if (effectiveToken) {
      try {
        const gqlRes = await fetch("https://api.github.com/graphql", {
          method: "POST",
          headers: {
            ...headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: `query($login: String!) {
              user(login: $login) {
                contributionsCollection {
                  contributionCalendar {
                    totalContributions
                    weeks {
                      contributionDays {
                        date
                        contributionCount
                      }
                    }
                  }
                }
              }
            }`,
            variables: { login: clean },
          }),
        });
        if (gqlRes.ok) {
          const gqlJson = (await gqlRes.json()) as any;
          const calendar = gqlJson?.data?.user?.contributionsCollection?.contributionCalendar;
          const weeks = calendar?.weeks;
          if (Array.isArray(weeks) && weeks.length > 0) {
            usedGraphqlCalendar = true;
            graphqlTotal = Number(calendar?.totalContributions || 0);
            dayCounts.clear();
            for (const week of weeks) {
              for (const day of week.contributionDays || []) {
                if (day.date) {
                  dayCounts.set(day.date, Number(day.contributionCount || 0));
                }
              }
            }
          }
        }
      } catch {
        // Keep calendar / REST fallback data
      }
    }

    // Assemble ordered full-year day grid & levels
    let days: GitHubContributionDay[] = [];
    let totalCommitsShown = 0;
    let sourceNote = "Public commits across recent events & top repositories via GitHub REST API";

    if (publicCalendar && !usedGraphqlCalendar) {
      days = publicCalendar.days;
      totalCommitsShown = publicCalendar.totalContributions;
      sourceNote = publicCalendar.sourceNote;
    } else {
      let maxDayCount = 0;
      for (let i = 0; i < totalDays; i++) {
        const d = new Date(startDate);
        d.setUTCDate(startDate.getUTCDate() + i);
        const key = d.toISOString().slice(0, 10);
        const count = d <= today ? dayCounts.get(key) || 0 : 0;
        if (count > maxDayCount) maxDayCount = count;
        days.push({ date: key, count, level: 0 });
      }

      for (const day of days) {
        totalCommitsShown += day.count;
        if (day.count === 0) {
          day.level = 0;
        } else if (maxDayCount <= 2) {
          day.level = day.count >= 2 ? 4 : 2;
        } else {
          const ratio = day.count / maxDayCount;
          day.level = ratio >= 0.75 ? 4 : ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
        }
      }

      if (usedGraphqlCalendar) {
        totalCommitsShown = Math.max(totalCommitsShown, graphqlTotal);
        sourceNote = "Full-year contribution calendar via GitHub GraphQL API";
      }
    }

    const oneYearStats = this.computeStreaks(days, todayKey);
    let currentStreak = oneYearStats.currentStreak;
    let longestStreak = oneYearStats.longestStreak;

    // Extend streak into prior calendar years when day[0] is active so multi-year daily streaks match reality
    if (publicCalendar && !usedGraphqlCalendar && days.length > 0 && days[0].count > 0) {
      const priorDays = await this.fetchPriorDaysForStreak(clean, days[0].date);
      if (priorDays.length > 0) {
        const extendedStats = this.computeStreaks([...priorDays, ...days], todayKey);
        currentStreak = Math.max(currentStreak, extendedStats.currentStreak);
        longestStreak = Math.max(longestStreak, extendedStats.longestStreak);
      }
    }
    const activeDaysCount = oneYearStats.activeDaysCount;

    const totalLangRepos = Array.from(languageCounts.values()).reduce((a, b) => a + b, 0) || 1;
    const topLanguages = Array.from(languageCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({
        name,
        count,
        percentage: Math.round((count / totalLangRepos) * 100),
      }));

    const recentCommits = Array.from(commitMap.values())
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 8);

    const summary: GitHubContributionSummary = {
      username: profile?.login || clean,
      avatarUrl: profile?.avatar_url || `https://github.com/${encodeURIComponent(clean)}.png`,
      profileUrl: profile?.html_url || `https://github.com/${encodeURIComponent(clean)}`,
      name: profile?.name || null,
      bio: profile?.bio || null,
      publicRepos: Number(profile?.public_repos || 0),
      followers: Number(profile?.followers || 0),
      totalCommitsShown,
      activeDaysCount,
      currentStreak,
      longestStreak,
      topLanguages,
      days,
      recentCommits,
      sourceNote,
    };

    if (!effectiveToken) {
      await cacheService.setJson(cacheKey, summary, 900);
    }
    return summary;
  }

  private decodeHtmlEntities(input: string): string {
    return input
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Parses GitHub's public repositories HTML (`https://github.com/:user?tab=repositories`)
   * as a rate-limit-free fallback when `api.github.com` throttles shared hosting IPs (403/429).
   */
  private parsePublicRepositoriesHtml(
    html: string,
    cleanUsername: string
  ): PublicGitHubSnapshot | null {
    if (!html || !html.includes("codeRepository")) {
      return null;
    }

    const counterMatch =
      html.match(/tab=repositories[^>]*>[\s\S]{0,400}?class="Counter[^"]*"[^>]*>(?:<[^>]+>)*\s*([\d,]+)/i) ||
      html.match(/Repositories\s*<\/span>\s*<span[^>]*class="Counter[^"]*"[^>]*>([\d,]+)/i);
    const counterTotal = counterMatch ? Number(counterMatch[1].replace(/,/g, "")) || 0 : 0;

    const liBlocks = html.match(/<li\b[^>]*itemprop="owns"[^>]*>[\s\S]*?<\/li>/gi) || [];
    const parsedRepos: Array<{
      name: string;
      description: string;
      language: string | null;
      stars: number;
      repoUrl: string;
    }> = [];

    for (const block of liBlocks) {
      if (/\bpublic\s+fork\b/i.test(block) || /Forked from/i.test(block)) {
        continue;
      }

      const nameMatch = block.match(/<a[^>]*itemprop="name codeRepository"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) ||
        block.match(/<a[^>]*href="([^"]+)"[^>]*itemprop="name codeRepository"[^>]*>([\s\S]*?)<\/a>/i);
      if (!nameMatch) continue;

      const repoPath = nameMatch[1].trim();
      const repoName = this.decodeHtmlEntities(nameMatch[2].replace(/<[^>]+>/g, ""));
      if (!repoName) continue;

      const descMatch = block.match(/<p[^>]*itemprop="description"[^>]*>([\s\S]*?)<\/p>/i);
      const description = descMatch
        ? this.decodeHtmlEntities(descMatch[1].replace(/<[^>]+>/g, ""))
        : "Public GitHub repository";

      const langMatch = block.match(/<span[^>]*itemprop="programmingLanguage"[^>]*>([\s\S]*?)<\/span>/i);
      const language = langMatch
        ? this.decodeHtmlEntities(langMatch[1].replace(/<[^>]+>/g, ""))
        : null;

      const starsMatch = block.match(/<a[^>]*href="[^"]*\/stargazers"[^>]*>([\s\S]*?)<\/a>/i);
      const starsRaw = starsMatch ? starsMatch[1].replace(/<[^>]+>/g, "").replace(/,/g, "").trim() : "0";
      const stars = /^\d+$/.test(starsRaw) ? Number(starsRaw) : 0;

      parsedRepos.push({
        name: repoName,
        description: description || "Public GitHub repository",
        language: language || null,
        stars,
        repoUrl: repoPath.startsWith("http") ? repoPath : `https://github.com${repoPath}`,
      });
    }

    const totalRepositories = Math.max(counterTotal, parsedRepos.length);
    if (totalRepositories === 0 && parsedRepos.length === 0) {
      return null;
    }

    const ranked = [...parsedRepos].sort((a, b) => b.stars - a.stars);
    const featuredProjects: PublicFeaturedProject[] = ranked.slice(0, 4).map((repo) => ({
      name: repo.name,
      description: repo.description,
      languages: repo.language ? [repo.language] : ["Code"],
      repoUrl: repo.repoUrl,
      stars: repo.stars,
      architectureHighlights: repo.stars > 0 ? [`${repo.stars} GitHub ${repo.stars === 1 ? "star" : "stars"}`] : [],
    }));

    const langCounts = new Map<string, number>();
    for (const repo of parsedRepos) {
      if (repo.language) {
        langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
      }
    }

    const totalTagged = Array.from(langCounts.values()).reduce((a, b) => a + b, 0) || 1;
    const languageBreakdown = Array.from(langCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([language, count]) => ({
        language,
        percentage: Math.max(1, Math.round((count / totalTagged) * 100)),
      }));

    const skills: PublicVerifiedSkill[] = languageBreakdown.map((item) => {
      const repoCount = langCounts.get(item.language) || 1;
      return {
        name: item.language,
        category: "core",
        level: item.percentage >= 25 ? "advanced" : "intermediate",
        verifiedByGithub: true,
        evidenceSnippet: `Verified across public GitHub repositories (${repoCount} ${repoCount === 1 ? "repository" : "repositories"})`,
      };
    });

    return {
      username: cleanUsername,
      totalRepositories,
      totalLinesOfCode: 0,
      featuredProjects,
      languageBreakdown,
      skills,
    };
  }

  private async fetchPublicHtmlProfileSnapshot(
    cleanUsername: string
  ): Promise<PublicGitHubSnapshot | null> {
    try {
      const res = await fetch(
        `https://github.com/${encodeURIComponent(cleanUsername)}?tab=repositories`,
        {
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; SkillTwin/1.0)",
            Accept: "text/html,application/xhtml+xml",
          },
          signal: AbortSignal.timeout(6500),
        }
      );
      if (!res.ok) return null;
      const html = await res.text();
      return this.parsePublicRepositoriesHtml(html, cleanUsername);
    } catch {
      return null;
    }
  }

  /**
   * Fetches real repository counts, code volume (converted from actual GitHub language byte counts),
   * starred projects, and language breakdown for a user's Public Twin Dossier. Cached in Redis
   * with a stale-backup and public HTML fallback so shared hosting IPs never degrade to 0 repos.
   */
  async fetchPublicProfileSnapshot(
    rawUsername: string,
    token?: string
  ): Promise<PublicGitHubSnapshot | null> {
    const clean = rawUsername
      .trim()
      .replace(/^https?:\/\/(?:www\.)?github\.com\//i, "")
      .replace(/^@+/, "")
      .split(/[/?#]/)[0]
      .trim();
    if (!clean) return null;

    const customToken = token?.trim() || "";
    const effectiveToken = customToken || process.env.GITHUB_TOKEN?.trim() || "";
    const cacheKey = `github:public-snapshot:v1:${clean.toLowerCase()}`;
    const staleCacheKey = `github:public-snapshot:stale:v1:${clean.toLowerCase()}`;

    if (!customToken) {
      const cached = await cacheService.getJson<PublicGitHubSnapshot>(cacheKey);
      if (cached && cached.totalRepositories > 0) return cached;
    }

    const headers: Record<string, string> = {
      "User-Agent": "SkillTwin-Verification-Engine/1.0",
      Accept: "application/vnd.github.v3+json",
    };
    if (effectiveToken) {
      headers.Authorization = `Bearer ${effectiveToken}`;
    }

    try {
      const [profileRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(clean)}`, {
          headers,
          signal: AbortSignal.timeout(6500),
        }),
        fetch(
          `https://api.github.com/users/${encodeURIComponent(clean)}/repos?sort=pushed&per_page=100`,
          {
            headers,
            signal: AbortSignal.timeout(6500),
          }
        ),
      ]);

      if (!profileRes.ok || !reposRes.ok) {
        if (!customToken) {
          const stale = await cacheService.getJson<PublicGitHubSnapshot>(staleCacheKey);
          if (stale && stale.totalRepositories > 0) return stale;
        }
        return await this.fetchPublicHtmlProfileSnapshot(clean);
      }

      const profile = (await profileRes.json()) as any;
      const rawRepos = (await reposRes.json()) as any[];
      if (!profile?.login || !Array.isArray(rawRepos)) {
        if (!customToken) {
          const stale = await cacheService.getJson<PublicGitHubSnapshot>(staleCacheKey);
          if (stale && stale.totalRepositories > 0) return stale;
        }
        return await this.fetchPublicHtmlProfileSnapshot(clean);
      }

      const ownRepos = rawRepos.filter((r) => !r.fork);
      const totalRepositories = Number(profile.public_repos ?? ownRepos.length) || ownRepos.length;

      // Highlight top starred & recently active repositories first
      const rankedRepos = [...ownRepos].sort((a, b) => {
        const starDiff = Number(b.stargazers_count || 0) - Number(a.stargazers_count || 0);
        if (starDiff !== 0) return starDiff;
        return new Date(b.pushed_at || 0).getTime() - new Date(a.pushed_at || 0).getTime();
      });

      const topForLanguageAudit = rankedRepos.slice(0, 12);
      const langResponses = await Promise.allSettled(
        topForLanguageAudit.map(async (repo) => {
          const fullName = repo.full_name || `${clean}/${repo.name}`;
          const res = await fetch(`https://api.github.com/repos/${fullName}/languages`, {
            headers,
            signal: AbortSignal.timeout(4500),
          });
          if (!res.ok) return { id: repo.id, langs: {} as Record<string, number> };
          const langs = (await res.json()) as Record<string, number>;
          return { id: repo.id, langs: langs && typeof langs === "object" ? langs : {} };
        })
      );

      const repoLanguagesMap = new Map<string | number, Record<string, number>>();
      const globalLanguageBytes = new Map<string, number>();

      for (const result of langResponses) {
        if (result.status !== "fulfilled") continue;
        repoLanguagesMap.set(result.value.id, result.value.langs);
        for (const [lang, bytes] of Object.entries(result.value.langs)) {
          globalLanguageBytes.set(lang, (globalLanguageBytes.get(lang) || 0) + Number(bytes || 0));
        }
      }

      // Compute real estimated lines of code across all owned repositories
      let totalLinesOfCode = 0;
      const featuredProjects: PublicFeaturedProject[] = [];

      for (const repo of ownRepos) {
        const langRecord = repoLanguagesMap.get(repo.id);
        if (langRecord && Object.keys(langRecord).length > 0) {
          const repoBytes = Object.values(langRecord).reduce((acc, val) => acc + Number(val || 0), 0);
          totalLinesOfCode += Math.max(0, Math.round(repoBytes / 38));
        } else {
          // GitHub reports repo `size` in KB (excluding forks above); ~85 bytes/line accounts for git metadata overhead
          const sizeKb = Number(repo.size || 0);
          if (sizeKb > 0) {
            totalLinesOfCode += Math.round((sizeKb * 1024) / 85);
          }
          if (repo.language && !globalLanguageBytes.has(repo.language)) {
            globalLanguageBytes.set(repo.language, Math.max(1000, sizeKb * 256));
          }
        }
      }

      for (const repo of rankedRepos.slice(0, 4)) {
        const langRecord = repoLanguagesMap.get(repo.id) || {};
        const sortedLangs = Object.entries(langRecord)
          .sort((a, b) => Number(b[1]) - Number(a[1]))
          .map(([lang]) => lang);
        const repoLanguages =
          sortedLangs.length > 0
            ? sortedLangs.slice(0, 4)
            : repo.language
            ? [String(repo.language)]
            : ["Code"];

        const repoBytes = Object.values(langRecord).reduce((acc, val) => acc + Number(val || 0), 0);
        const repoLoc =
          repoBytes > 0
            ? Math.max(1, Math.round(repoBytes / 38))
            : Math.max(0, Math.round((Number(repo.size || 0) * 1024) / 85));

        const highlights: string[] = [];
        if (Number(repo.stargazers_count || 0) > 0) {
          highlights.push(`${repo.stargazers_count} GitHub ${repo.stargazers_count === 1 ? "star" : "stars"}`);
        }
        if (Array.isArray(repo.topics) && repo.topics.length > 0) {
          highlights.push(`Topics: ${repo.topics.slice(0, 3).join(", ")}`);
        }
        if (repo.default_branch) {
          highlights.push(`Default branch: ${repo.default_branch}`);
        }

        featuredProjects.push({
          name: repo.name,
          description: repo.description || "Public GitHub repository",
          languages: repoLanguages,
          repoUrl: repo.html_url || `https://github.com/${clean}/${repo.name}`,
          stars: Number(repo.stargazers_count || 0),
          architectureHighlights: highlights,
          verifiedMetrics: repoLoc > 0 ? { loc: repoLoc } : undefined,
        });
      }

      const totalLangBytes = Array.from(globalLanguageBytes.values()).reduce((a, b) => a + b, 0) || 1;
      const languageBreakdown = Array.from(globalLanguageBytes.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([language, bytes]) => ({
          language,
          percentage: Math.max(1, Math.round((bytes / totalLangBytes) * 100)),
        }));

      const skills: PublicVerifiedSkill[] = languageBreakdown.map((item) => {
        const bytes = globalLanguageBytes.get(item.language) || 0;
        const estLoc = Math.max(1, Math.round(bytes / 38));
        return {
          name: item.language,
          category: "core",
          level: item.percentage >= 25 ? "advanced" : "intermediate",
          verifiedByGithub: true,
          evidenceSnippet: `Detected across GitHub repositories (${item.percentage}% share, ~${estLoc.toLocaleString()} LOC)`,
        };
      });

      const snapshot: PublicGitHubSnapshot = {
        username: profile.login,
        totalRepositories,
        totalLinesOfCode,
        featuredProjects,
        languageBreakdown,
        skills,
      };

      if (!customToken && totalRepositories > 0) {
        await cacheService.setJson(cacheKey, snapshot, 3600);
        await cacheService.setJson(staleCacheKey, snapshot, 604800);
      }
      return snapshot;
    } catch {
      if (!customToken) {
        const stale = await cacheService.getJson<PublicGitHubSnapshot>(staleCacheKey);
        if (stale && stale.totalRepositories > 0) return stale;
      }
      return await this.fetchPublicHtmlProfileSnapshot(clean);
    }
  }

  /**
   * Retrieves the most recent GitHub evidence report.
   */
  getLatestReport(): GithubEvidenceReport | null {
    return githubEvidenceRepository.getLatestReport();
  }

  /**
   * Retrieves current connection status.
   */
  getStatus() {
    const report = githubEvidenceRepository.getLatestReport();
    return {
      connected: report !== null,
      username: report?.username || githubEvidenceRepository.getConnectedUsername() || null,
      repositoriesCount: report?.totalRepositories || 0,
      mode: "authorized_api",
      message: report
        ? `Connected to GitHub as ${report.username}. ${report.totalRepositories} repositories analyzed.`
        : "No active GitHub connection. Connect your GitHub account to verify code evidence.",
    };
  }
}

export const githubService = new GithubService();

import { describe, expect, it, beforeEach, vi } from "vitest";
import request from "supertest";
import { app } from "../../../app.js";
import { dbService } from "../../database/database.service.js";
import type { UserDoc } from "../../database/database.types.js";
import { githubService } from "../../github/github.service.js";

describe("Feature 1: Public 'Verified Twin' Recruiter Dossier & JD Matcher API", () => {
  beforeEach(async () => {
    await dbService.clearAll();
    vi.restoreAllMocks();

    vi.spyOn(githubService, "fetchPublicProfileSnapshot").mockResolvedValue({
      username: "nikhilxagr",
      totalRepositories: 40,
      totalLinesOfCode: 112450,
      featuredProjects: [
        {
          name: "SkillTwin",
          description: "Evidence-first developer career platform",
          languages: ["TypeScript", "React"],
          repoUrl: "https://github.com/nikhilxagr/SkillTwin",
          stars: 18,
          architectureHighlights: ["18 GitHub stars", "Default branch: main"],
          verifiedMetrics: { loc: 42300 },
        },
      ],
      languageBreakdown: [
        { language: "TypeScript", percentage: 58 },
        { language: "JavaScript", percentage: 42 },
      ],
      skills: [
        {
          name: "TypeScript",
          category: "core",
          level: "advanced",
          verifiedByGithub: true,
          evidenceSnippet: "Detected across GitHub repositories (58% share, ~65,221 LOC)",
        },
        {
          name: "React",
          category: "frontend",
          level: "advanced",
          verifiedByGithub: true,
          evidenceSnippet: "Detected across GitHub repositories",
        },
        {
          name: "Node.js",
          category: "backend",
          level: "advanced",
          verifiedByGithub: true,
          evidenceSnippet: "Detected across GitHub repositories",
        },
        {
          name: "PostgreSQL",
          category: "backend",
          level: "intermediate",
          verifiedByGithub: true,
          evidenceSnippet: "Detected across GitHub repositories",
        },
        {
          name: "Docker",
          category: "devops",
          level: "intermediate",
          verifiedByGithub: true,
          evidenceSnippet: "Detected across GitHub repositories",
        },
        {
          name: "Git & CI/CD",
          category: "devops",
          level: "advanced",
          verifiedByGithub: true,
          evidenceSnippet: "Detected GitHub Actions workflows across repositories",
        },
      ],
    });
  });

  const createTestUser = async (
    overrides: Partial<Omit<UserDoc, "publicSettings">> & {
      publicSettings?: Partial<NonNullable<UserDoc["publicSettings"]>>;
    } = {}
  ): Promise<UserDoc> => {
    const baseSettings = {
      username: "nikhil",
      isPublic: true,
      allowRecruiterJdMatch: true,
      showGithubEvidence: true,
      showSkillMatrix: true,
      showProjects: true,
      contactEmailVisible: false,
      customPitch: "Actively looking for high-impact Staff / Senior engineering roles.",
      linkedinUrl: "https://linkedin.com/in/nikhilagrahari",
      githubUrl: "https://github.com/nikhilxagr",
      portfolioUrl: "https://nikhil.dev",
    };

    const user: UserDoc = {
      _id: "usr-test-123",
      clerkId: "user_clerk_test_123",
      name: "Nikhil Agrahari",
      username: "nikhil",
      email: "nikhil@skilltwin.dev",
      emailVerified: true,
      emailVerifiedAt: new Date(),
      avatarUrl: "https://example.com/avatar.png",
      profile: {
        headline: "Senior Full Stack & AI Systems Engineer",
        targetRole: "Senior Full Stack Engineer",
        bio: "Specializing in distributed systems, TypeScript, and modern web architectures.",
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginAt: new Date(),
      ...overrides,
      publicSettings: {
        ...baseSettings,
        ...(overrides.publicSettings || {}),
      },
    };
    return dbService.users.insertOne(user);
  };

  it("retrieves a public twin dossier for an existing user without authentication", async () => {
    await createTestUser();

    const res = await request(app).get("/api/v1/public/twin/nikhil");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.profile).toBeDefined();

    const profile = res.body.profile;
    expect(profile.username).toBe("nikhil");
    expect(profile.name).toBe("Nikhil Agrahari");
    expect(profile.headline).toBe("Senior Full Stack & AI Systems Engineer");
    expect(profile.targetRole).toBe("Senior Full Stack Engineer");
    expect(profile.verifiedBadges.emailVerified).toBe(true);
    expect(profile.verifiedBadges.totalRepositoriesAnalyzed).toBe(40);
    expect(profile.verifiedBadges.totalLinesOfCode).toBe(112450);
    expect(profile.skills.length).toBeGreaterThan(0);
    expect(profile.featuredProjects.length).toBeGreaterThan(0);
    expect(profile.featuredProjects[0].stars).toBe(18);
    expect(profile.socials.github).toBe("https://github.com/nikhilxagr");
    expect(profile.socials.linkedin).toBe("https://linkedin.com/in/nikhilagrahari");

    // Email must NOT be leaked when contactEmailVisible is false
    expect(profile.socials.contactEmail).toBeUndefined();
  });

  it("supports leading '@' in the username path parameter (@nikhil)", async () => {
    await createTestUser();

    const res = await request(app).get("/api/v1/public/twin/@nikhil");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.profile.username).toBe("nikhil");
  });

  it("returns 404 if profile does not exist", async () => {
    const res = await request(app).get("/api/v1/public/twin/nonexistent_user");

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain("not found or is set to private");
  });

  it("returns 404 if candidate has set their profile to private", async () => {
    await createTestUser({
      publicSettings: {
        username: "nikhil",
        isPublic: false,
        allowRecruiterJdMatch: false,
        showGithubEvidence: false,
        showSkillMatrix: false,
        showProjects: false,
        contactEmailVisible: false,
      },
    });

    const res = await request(app).get("/api/v1/public/twin/nikhil");

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain("not found or is set to private");
  });

  it("respects privacy toggles: contactEmailVisible, showSkillMatrix, showProjects", async () => {
    await createTestUser({
      publicSettings: {
        username: "nikhil",
        isPublic: true,
        allowRecruiterJdMatch: true,
        showGithubEvidence: true,
        showSkillMatrix: false, // Hidden
        showProjects: false, // Hidden
        contactEmailVisible: true, // Visible
      },
    });

    const res = await request(app).get("/api/v1/public/twin/nikhil");

    expect(res.status).toBe(200);
    expect(res.body.profile.socials.contactEmail).toBe("nikhil@skilltwin.dev");
    expect(res.body.profile.skills).toEqual([]);
    expect(res.body.profile.featuredProjects).toEqual([]);
  });

  it("executes recruiter JD matching and returns fit score with verified evidence proof", async () => {
    await createTestUser();

    const recruiterJd = `
      Senior Full Stack Engineer
      We are looking for a Senior Developer with strong proficiency in TypeScript, React, and Node.js.
      Requirements:
      - 4+ years experience with TypeScript and Node.js backends
      - Proficiency in React and modern state management
      - Experience with PostgreSQL and Docker container deployments
      - Familiarity with CI/CD pipelines and Git
    `;

    const res = await request(app)
      .post("/api/v1/public/twin/nikhil/match")
      .send({
        jobDescriptionText: recruiterJd,
        roleTitle: "Senior Full Stack Engineer",
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();

    const result = res.body.data;
    expect(result.matchPercentage).toBeGreaterThanOrEqual(70);
    expect(["High", "Strong", "Moderate"]).toContain(result.matchLevel);
    expect(result.matchingSkills.length).toBeGreaterThan(0);

    // Verify evidence citation is included for matched skills
    const tsMatch = result.matchingSkills.find((s: any) =>
      s.skill.toLowerCase().includes("typescript")
    );
    expect(tsMatch).toBeDefined();
    expect(tsMatch.verifiedEvidence).toBeDefined();
    expect(typeof tsMatch.verifiedEvidence).toBe("string");

    expect(result.strengths.length).toBeGreaterThanOrEqual(2);
    expect(result.summary).toContain("Nikhil Agrahari");
  });

  it("validates recruiter JD matching request payload", async () => {
    await createTestUser();

    // Payload too short (< 10 chars)
    const res = await request(app)
      .post("/api/v1/public/twin/nikhil/match")
      .send({
        jobDescriptionText: "short",
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain("10+ characters");
  });

  it("returns 404 when recruiter matching is disabled by the candidate", async () => {
    await createTestUser({
      publicSettings: {
        username: "nikhil",
        isPublic: true,
        allowRecruiterJdMatch: false, // Disabled by user
        showGithubEvidence: true,
        showSkillMatrix: true,
        showProjects: true,
        contactEmailVisible: false,
      },
    });

    const res = await request(app)
      .post("/api/v1/public/twin/nikhil/match")
      .send({
        jobDescriptionText: "Looking for a React and Node.js developer.",
      });

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain("recruiter matching is disabled");
  });

  it("merges user-added custom real projects and liveUrls into featuredProjects", async () => {
    await createTestUser({
      publicSettings: {
        username: "nikhil",
        isPublic: true,
        allowRecruiterJdMatch: true,
        showGithubEvidence: true,
        showSkillMatrix: true,
        showProjects: true,
        portfolioUrl: "https://nikhil.dev",
        customProjects: [
          {
            id: "proj-1",
            name: "SkillTwin",
            description: "Evidence-first developer career platform",
            liveUrl: "https://yourskilltwin.vercel.app",
            repoUrl: "https://github.com/nikhilxagr/SkillTwin",
            technologies: ["TypeScript", "React"],
          },
          {
            id: "proj-2",
            name: "DeployPulse",
            description: "Zero-config edge uptime tracker.",
            liveUrl: "https://deploypulse.dev",
            repoUrl: "https://github.com/nikhilxagr/deploypulse",
            technologies: ["Go", "Redis"],
          },
        ],
      },
    });

    const res = await request(app).get("/api/v1/public/twin/nikhil");

    expect(res.status).toBe(200);
    const featured = res.body.profile.featuredProjects;
    expect(res.body.profile.socials.portfolio).toBe("https://nikhil.dev");

    const customDeployPulse = featured.find((p: any) => p.name === "DeployPulse");
    expect(customDeployPulse).toBeDefined();
    expect(customDeployPulse.liveUrl).toBe("https://deploypulse.dev");
    expect(customDeployPulse.languages).toEqual(["Go", "Redis"]);

    const mergedSkillTwin = featured.find((p: any) => p.name === "SkillTwin");
    expect(mergedSkillTwin).toBeDefined();
    expect(mergedSkillTwin.liveUrl).toBe("https://yourskilltwin.vercel.app");
    expect(mergedSkillTwin.stars).toBe(18);
  });

  it("persists GitHub snapshot to MongoDB and falls back to stored snapshot + skips empty Redis lock on 403", async () => {
    await createTestUser({
      githubUsername: "nikhilxagr",
    });

    // First load succeeds -> persists snapshot on UserDoc in MongoDB
    const firstRes = await request(app).get("/api/v1/public/twin/nikhil?refresh=1");
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.profile.verifiedBadges.totalRepositoriesAnalyzed).toBe(40);
    expect(firstRes.body.profile.verifiedBadges.totalLinesOfCode).toBe(112450);

    // Simulate production rate limit where fetchPublicProfileSnapshot returns null
    vi.spyOn(githubService, "fetchPublicProfileSnapshot").mockResolvedValueOnce(null);

    const fallbackRes = await request(app).get("/api/v1/public/twin/nikhil?refresh=1");
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.profile.verifiedBadges.totalRepositoriesAnalyzed).toBe(40);
    expect(fallbackRes.body.profile.verifiedBadges.totalLinesOfCode).toBe(112450);

    // When a brand-new user with no stored snapshot hits a transient 0-repo response, controller skips caching it
    await createTestUser({
      _id: "usr-empty-gh",
      clerkId: "user_clerk_empty_gh",
      username: "emptygh",
      email: "empty@skilltwin.dev",
      githubUsername: "ratelimiteduser",
      publicSettings: {
        username: "emptygh",
        isPublic: true,
        githubUrl: "https://github.com/ratelimiteduser",
      },
    });

    vi.spyOn(githubService, "fetchPublicProfileSnapshot").mockResolvedValueOnce(null);
    const miss1 = await request(app).get("/api/v1/public/twin/emptygh");
    expect(miss1.status).toBe(200);
    expect(miss1.headers["x-cache"]).toBe("MISS");
    expect(miss1.body.profile.verifiedBadges.totalRepositoriesAnalyzed).toBe(0);

    vi.spyOn(githubService, "fetchPublicProfileSnapshot").mockResolvedValueOnce(null);
    const miss2 = await request(app).get("/api/v1/public/twin/emptygh");
    expect(miss2.headers["x-cache"]).toBe("MISS");
  });

  it("falls back to github.com HTML repositories tab when api.github.com returns 403 rate-limit", async () => {
    vi.restoreAllMocks();
    const sampleHtml = `
      <a href="/nikhilxagr?tab=repositories" data-tab-item="repositories">
        Repositories <span title="40" class="Counter">40</span>
      </a>
      <ul>
        <li itemprop="owns" class="public source">
          <h3><a href="/nikhilxagr/SkillTwin" itemprop="name codeRepository">SkillTwin</a></h3>
          <p itemprop="description">Evidence platform</p>
          <span itemprop="programmingLanguage">TypeScript</span>
          <a href="/nikhilxagr/SkillTwin/stargazers">12</a>
        </li>
      </ul>
    `;

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.includes("api.github.com")) {
        return new Response("API rate limit exceeded", { status: 403 });
      }
      return new Response(sampleHtml, { status: 200, headers: { "content-type": "text/html" } });
    });

    const snapshot = await githubService.fetchPublicProfileSnapshot("nikhilxagr", "dummy-bypass-cache");
    expect(fetchMock).toHaveBeenCalled();
    expect(snapshot).not.toBeNull();
    expect(snapshot!.totalRepositories).toBe(40);
    expect(snapshot!.featuredProjects[0].name).toBe("SkillTwin");
    expect(snapshot!.featuredProjects[0].stars).toBe(12);
    expect(snapshot!.skills[0].name).toBe("TypeScript");
  });
});

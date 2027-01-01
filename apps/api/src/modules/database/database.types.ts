import type {
  ResumeExtraction,
  SkillMatrix,
  JobExtraction,
  JobAnalysis,
  GapAnalysisReport,
  ResumeOptimizationReport,
  UserPublicSettings,
  PublicFeaturedProject,
  PublicVerifiedSkill,
} from "@skilltwin/contracts";

export interface PersistedGithubSnapshot {
  username: string;
  totalRepositories: number;
  totalLinesOfCode: number;
  featuredProjects: PublicFeaturedProject[];
  languageBreakdown: Array<{ language: string; percentage: number }>;
  skills: PublicVerifiedSkill[];
  syncedAt?: Date | string;
}

export interface UserDoc {
  _id: string;
  clerkId?: string;
  name: string;
  username?: string;
  email: string;
  emailVerified: boolean;
  emailVerifiedAt: Date | null;
  avatarUrl: string;
  githubUsername?: string;
  githubSnapshot?: PersistedGithubSnapshot;
  profile: {
    headline: string;
    targetRole: string;
    bio: string;
  };
  publicSettings?: UserPublicSettings;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
}

export interface ResumeDoc {
  _id: string;
  userId: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  extractedText: string;
  analysis?: any;
  resumeData: ResumeExtraction;
  createdAt: Date;
  updatedAt: Date;
}

export interface SkillProfileDoc {
  _id: string;
  userId: string;
  resumeId: string;
  skills: string[];
  matrix: SkillMatrix;
  createdAt: Date;
  updatedAt: Date;
}

export interface JobAnalysisDoc {
  _id: string;
  userId: string;
  company: string;
  role: string;
  requirements: any;
  jobData: JobExtraction;
  analysis: JobAnalysis;
  createdAt: Date;
  updatedAt: Date;
}

export interface GapAnalysisDoc {
  _id: string;
  userId: string;
  jobId: string;
  resumeId: string;
  results: GapAnalysisReport;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResumeOptimizationDoc {
  _id: string;
  userId: string;
  resumeId: string;
  jobId: string;
  recommendations: ResumeOptimizationReport;
  createdAt: Date;
  updatedAt: Date;
}

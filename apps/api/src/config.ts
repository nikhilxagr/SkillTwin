import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dns from "node:dns";
import { z } from "zod";

// Configure public DNS servers to resolve MongoDB Atlas SRV records reliably on Windows
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch {
  // Ignore in restricted environments
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const managedKeys = [
  "NODE_ENV",
  "API_PORT",
  "PORT",
  "API_BASE_URL",
  "WEB_ORIGIN",
  "GEMINI_API_KEY",
  "GEMINI_APIKEY",
  "GITHUB_TOKEN",
  "MONGODB_URI",
  "CLERK_PUBLISHABLE_KEY",
  "VITE_CLERK_PUBLISHABLE_KEY",
  "CLERK_SECRET_KEY",
  "CLERK_WEBHOOK_SIGNING_SECRET",
  "REDIS_URL",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "CLOUDINARY_FOLDER",
];

// Strip empty strings loaded from `.env` files before cascading across fallback paths,
// otherwise a blank line in a local `.env` overrides the root monorepo value.
function clearBlankEnvVars() {
  for (const key of managedKeys) {
    if (process.env[key] !== undefined && !process.env[key]!.trim()) {
      delete process.env[key];
    }
  }
}

// Load package-local apps/api/.env first, then fill missing values from root .env
dotenv.config({ path: path.resolve(__dirname, "../.env") });
clearBlankEnvVars();
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
clearBlankEnvVars();
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
clearBlankEnvVars();

// Normalize GEMINI_APIKEY vs GEMINI_API_KEY and PORT vs API_PORT
if (!process.env.GEMINI_API_KEY && process.env.GEMINI_APIKEY) {
  process.env.GEMINI_API_KEY = process.env.GEMINI_APIKEY;
}
if (!process.env.API_PORT && process.env.PORT) {
  process.env.API_PORT = process.env.PORT;
}
// Allow sharing VITE_CLERK_PUBLISHABLE_KEY when running monorepo locally from a single root .env
if (!process.env.CLERK_PUBLISHABLE_KEY && process.env.VITE_CLERK_PUBLISHABLE_KEY) {
  process.env.CLERK_PUBLISHABLE_KEY = process.env.VITE_CLERK_PUBLISHABLE_KEY;
}

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_BASE_URL: z
    .string()
    .optional()
    .default("http://localhost:4000")
    .transform((val) => val.trim().replace(/%20/g, "-").replace(/\s+/g, "-").replace(/\/+$/, "")),
  WEB_ORIGIN: z
    .string()
    .url()
    .default("http://localhost:5173")
    .transform((val) => val.replace(/\/+$/, "")),
  GEMINI_API_KEY: z.string().optional().default(""),
  GITHUB_TOKEN: z.string().optional().default(""),
  MONGODB_URI: z.string().optional().default(""),
  CLERK_PUBLISHABLE_KEY: z.string().optional().default(""),
  CLERK_SECRET_KEY: z.string().optional().default(""),
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().optional().default(""),
  REDIS_URL: z.string().optional().default(""),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  CLOUDINARY_FOLDER: z.string().optional().default("skilltwin/avatars"),
});

export const config = environmentSchema.parse(process.env);

import { z } from "zod";

// Neon injects DATABASE_URL and the AI Gateway variables; neon.ts declares the rest.
export const env = z
  .object({
    DATABASE_URL: z.string().min(1),
    NEON_AI_GATEWAY_BASE_URL: z.url(),
    NEON_AI_GATEWAY_TOKEN: z.string().min(1),
    GITHUB_REPO: z.string().regex(/^[\w.-]+\/[\w.-]+$/, "owner/name"),
    GITHUB_TOKEN: z.string().min(1),
    SENTRY_ORG: z.string().min(1),
    SENTRY_PROJECT: z.string().min(1),
    SENTRY_TOKEN: z.string().min(1),
    FREESTYLE_API_KEY: z.string().min(1),
    FACTORY_TOKEN: z.string().min(32),
  })
  .parse(process.env);

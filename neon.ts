import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  aiGateway: true,
  functions: {
    factory: {
      name: "factory",
      source: "src/index.ts",
      env: {
        GITHUB_REPO: process.env.GITHUB_REPO!,
        GITHUB_TOKEN: process.env.GITHUB_TOKEN!,
        SENTRY_ORG: process.env.SENTRY_ORG!,
        SENTRY_PROJECT: process.env.SENTRY_PROJECT!,
        SENTRY_TOKEN: process.env.SENTRY_TOKEN!,
        FREESTYLE_API_KEY: process.env.FREESTYLE_API_KEY!,
        FACTORY_TOKEN: process.env.FACTORY_TOKEN!,
      },
    },
  },
  triggers: {
    tick: {
      type: "schedule",
      function: "factory",
      cron: "* * * * *",
      functionPath: "/tick",
    },
  },
});

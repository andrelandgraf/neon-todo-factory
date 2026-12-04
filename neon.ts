import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  aiGateway: true,
  functions: {
    factory: {
      name: "factory",
      source: "src/index.ts",
      env: {
        GITHUB_REPO: "andrelandgraf/neon-todo",
        GITHUB_TOKEN: process.env.GITHUB_TOKEN!,
        SENTRY_ORG: "andre-landgraf",
        SENTRY_PROJECT: "neon-todo",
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

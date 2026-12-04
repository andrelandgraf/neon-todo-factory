<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://neon.com/brand/neon-logo-dark-color.svg">
  <source media="(prefers-color-scheme: light)" srcset="https://neon.com/brand/neon-logo-light-color.svg">
  <img width="250px" alt="Neon" src="https://neon.com/brand/neon-logo-dark-color.svg">
</picture>

# neon-todo-factory

[neon-factory](https://github.com/andrelandgraf/neon-factory) deployed against [neon-todo](https://github.com/andrelandgraf/neon-todo), a realtime todo app on Vercel at <https://neon-todo-six.vercel.app>.

| Signal | What happens |
| --- | --- |
| A new error in the `neon-todo` Sentry project | An agent fixes it, and the factory merges the fix and resolves the Sentry issue. Vercel deploys the merge. |
| An issue on `neon-todo` | An agent implements it and opens a pull request. |
| A pull request on `neon-todo` | Security, user experience, and engineering agents each post a review. |

The repository and the Sentry project are set in `neon.ts`. Everything else is the template's code; see its [README](https://github.com/andrelandgraf/neon-factory#readme) for how it works.

## Deploy

```bash
npm install
neon link
cp .env.example .env.prod   # then fill in the secrets
neon deploy --env .env.prod
```

## Connect an MCP client

```bash
npx add-mcp https://br-rapid-rice-bdobq4yo-factory.compute.c-8.us-east-2.aws.neon.tech/mcp \
  --header "Authorization: Bearer $FACTORY_TOKEN"
```

`list_jobs` shows what the factory did, `get_job` shows one job with its live log, and `start_task` asks it for a change.

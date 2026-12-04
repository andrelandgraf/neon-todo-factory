<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://neon.com/brand/neon-logo-dark-color.svg">
  <source media="(prefers-color-scheme: light)" srcset="https://neon.com/brand/neon-logo-light-color.svg">
  <img width="250px" alt="Neon" src="https://neon.com/brand/neon-logo-dark-color.svg">
</picture>

# Neon factory

A software factory in one Neon Function. It watches a GitHub repository and a Sentry project, and starts a coding agent for each new signal:

| Signal | What the factory does |
| --- | --- |
| A Sentry issue | An agent fixes the root cause, and the factory opens the pull request, merges it, and resolves the issue. |
| A GitHub issue | An agent implements it, and the factory opens a pull request that closes the issue. |
| A GitHub pull request | Three agents review it for security, user experience, and engineering, and each posts a comment. |

Only issues and pull requests from the repository's owner, members, and collaborators start jobs. A pull request the factory opens for an issue gets reviewed like any other.

Built on Neon:

- **Neon Functions** host the factory and its MCP server.
- **Function Triggers** run a tick every minute.
- **Lakebase Postgres** stores the jobs.
- **The AI Gateway** serves Claude Opus 5.5 to every agent, with the branch's own credential.

The agents are [Pi](https://www.npmjs.com/package/@earendil-works/pi-coding-agent) running in [Freestyle](https://freestyle.sh) VMs, one VM per job.

[neon-todo-factory](https://github.com/andrelandgraf/neon-todo-factory) is this template deployed against [neon-todo](https://github.com/andrelandgraf/neon-todo).

## How it works

```
src/
├── index.ts    # Routes: /tick for the trigger, /mcp for MCP clients
├── factory.ts  # Each tick: publish finished jobs, then start jobs for new signals
├── jobs.ts     # The jobs table
├── sandbox.ts  # Boots a VM, runs the agents, reads their results
├── github.ts   # Issues, pull requests, comments, merges
├── sentry.ts   # Unresolved issues, latest events, resolving
└── prompts.ts  # What each agent is asked to do
```

1. **Tick.** The trigger POSTs to `/tick` every minute. The tick lists unresolved Sentry issues, open issues, and open pull requests, and claims a job for each with a key such as `sentry:4567`, `issue:12`, or `review:13`. The key is the primary key of the `jobs` table, so a signal starts one job however often it is seen. At most three jobs run at once; the rest wait for a later tick.
2. **Sandbox.** A job boots a Freestyle VM, installs Pi, clones the repository at the default branch or the pull request's head, and runs its agents in the background. Code jobs push their changes to a `factory/<key>` branch.
3. **Publish.** A later tick finds the finished VM, reads each agent's final message, and opens the pull request, merges it, or posts the reviews. Then it deletes the VM. A job that runs for 50 minutes fails, and every VM is deleted after an hour.

The tick route accepts any caller, because a tick only polls and its jobs are idempotent. The MCP route needs `FACTORY_TOKEN`.

## MCP server

`/mcp` serves three tools:

| Tool | What it does |
| --- | --- |
| `list_jobs` | The most recent jobs, with status and result: a pull request URL, review comment URLs, or the error. |
| `get_job` | One job by key, with the tail of its log while it runs. |
| `start_task` | Starts an agent on a request you write. It opens a pull request for review, like an issue does. |

```bash
npx add-mcp https://<branch-id>-factory.compute.<cell>.us-east-2.aws.neon.tech/mcp \
  --header "Authorization: Bearer $FACTORY_TOKEN"
```

## Deploy it

Create a repository from this template, then link a Neon project in a region that has Functions and the AI Gateway (`aws-us-east-2`, `aws-us-east-1`, `aws-eu-central-1`, or `aws-ap-southeast-1`):

```bash
npm install
neon link
cp .env.example .env.prod   # then fill it in
neon deploy --env .env.prod
```

`neon deploy` provisions the AI Gateway, deploys the function, and creates the trigger. `neon functions get factory` prints the function's URL.

The GitHub token needs read and write access to Contents, Issues, and Pull requests on the target repository. Agents run with it in their VM, so scope it to that one repository.

## Change it

- **Signals.** Add a source in `signals()` in `src/factory.ts`. A signal is a key, a kind, and a plan: which ref to check out, which agents to run, and whether to push.
- **Agents.** Edit `src/prompts.ts`. Reviewers are the `REVIEWERS` list.
- **Model.** `MODEL` in `src/sandbox.ts` is any Anthropic model id the AI Gateway serves.

import { z } from "zod";

const REPO = process.env.GITHUB_REPO!;

// Anyone can open an issue or a pull request on a public repo; only these authors start jobs.
const TRUSTED = ["OWNER", "MEMBER", "COLLABORATOR"];

const Issue = z.object({
  number: z.number(),
  title: z.string(),
  body: z.string().nullable(),
  author_association: z.string(),
  pull_request: z.unknown().optional(),
});

const Pull = Issue.extend({
  head: z.object({ ref: z.string() }),
  base: z.object({ ref: z.string() }),
});

const Created = z.object({ number: z.number(), html_url: z.string() });

async function github<T>(schema: z.ZodType<T>, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = init.method ?? "GET";
  const response = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "x-github-api-version": "2022-11-28",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!response.ok) throw new Error(`GitHub ${method} ${path} returned ${response.status}: ${await response.text()}`);
  return schema.parse(await response.json());
}

export async function defaultBranch(): Promise<string> {
  return (await github(z.object({ default_branch: z.string() }), "")).default_branch;
}

export async function openIssues() {
  const issues = await github(z.array(Issue), "/issues?state=open&per_page=50");
  return issues.filter((issue) => !issue.pull_request && TRUSTED.includes(issue.author_association));
}

export async function openPulls() {
  const pulls = await github(z.array(Pull), "/pulls?state=open&per_page=50");
  return pulls.filter((pull) => TRUSTED.includes(pull.author_association));
}

export async function createPull(branch: string, title: string, body: string) {
  return github(Created, "/pulls", { method: "POST", body: { head: branch, base: await defaultBranch(), title, body } });
}

export async function mergePull(pull: number): Promise<void> {
  await github(z.object({ merged: z.literal(true) }), `/pulls/${pull}/merge`, { method: "PUT", body: { merge_method: "squash" } });
}

export async function comment(issue: number, body: string): Promise<string> {
  return (await github(Created.pick({ html_url: true }), `/issues/${issue}/comments`, { method: "POST", body: { body } })).html_url;
}

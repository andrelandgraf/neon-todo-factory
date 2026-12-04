import { z } from "zod";

const ORG = process.env.SENTRY_ORG!;

const Issue = z.object({ id: z.string(), title: z.string(), culprit: z.string().nullable(), permalink: z.string() });

async function sentry<T>(schema: z.ZodType<T>, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = init.method ?? "GET";
  const response = await fetch(`https://sentry.io/api/0${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.SENTRY_TOKEN}`, "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!response.ok) throw new Error(`Sentry ${method} ${path} returned ${response.status}: ${await response.text()}`);
  return schema.parse(await response.json());
}

export function unresolvedIssues() {
  return sentry(z.array(Issue), `/projects/${ORG}/${process.env.SENTRY_PROJECT}/issues/?query=is:unresolved&statsPeriod=14d`);
}

// The stack trace, breadcrumbs, and request of the newest event, as the agent's evidence.
export async function latestEvent(id: string): Promise<string> {
  const event = await sentry(z.object({ entries: z.array(z.unknown()), tags: z.unknown() }), `/organizations/${ORG}/issues/${id}/events/latest/`);
  return JSON.stringify(event, null, 1).slice(0, 30_000);
}

export async function resolve(id: string): Promise<void> {
  await sentry(z.unknown(), `/organizations/${ORG}/issues/${id}/`, { method: "PUT", body: { status: "resolved" } });
}

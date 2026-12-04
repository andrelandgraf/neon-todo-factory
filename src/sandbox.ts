import { Freestyle } from "freestyle";

const freestyle = new Freestyle();
const HOME = "/home/ubuntu";
const PI = "@earendil-works/pi-coding-agent@1.7.0";
const MODEL = "claude-opus-5-5";

export type Agent = { name: string; prompt: string };

export type Outcome = { ok: boolean; pushed: boolean; outputs: Record<string, string>; log: string };

// Pi reads the gateway token from the job's environment at request time.
const models = () => ({
  providers: {
    neon: {
      baseUrl: `${process.env.NEON_AI_GATEWAY_BASE_URL}/anthropic`,
      api: "anthropic-messages",
      apiKey: "$NEON_AI_GATEWAY_TOKEN",
      // Opus 5.5 rejects Pi's default thinking request.
      models: [{ id: MODEL, reasoning: true, input: ["text", "image"], contextWindow: 1_000_000, maxTokens: 64_000, compat: { forceAdaptiveThinking: true, supportsTemperature: false } }],
    },
  },
});

function script(ref: string, agents: Agent[], branch?: string): string {
  const run = agents.map((a) => `pi --print --approve --no-session --no-mcp --model neon/${MODEL} @/tmp/prompts/${a.name}.md > ~/out/${a.name}.md & pids+=($!)`);
  const push = branch
    ? `git add -A
if ! git diff --cached --quiet; then
  git -c user.name=factory -c user.email=factory@users.noreply.github.com commit --quiet -m "${branch}"
  git push --quiet origin HEAD:refs/heads/${branch}
  touch ~/out/pushed
fi`
    : "";
  return `set -euo pipefail
exec > ~/job.log 2>&1
trap 'echo $? > ~/status' EXIT
npm install --global --prefix ~/.local --silent ${PI}
export PATH="$HOME/.local/bin:$PATH"
mkdir -p ~/.pi/agent ~/out
cp /tmp/models.json ~/.pi/agent/models.json
git clone --quiet "https://x-access-token:$GITHUB_TOKEN@github.com/${process.env.GITHUB_REPO}.git" ~/repo
cd ~/repo
git fetch --quiet origin ${ref}
git checkout --quiet FETCH_HEAD
pids=()
${run.join("\n")}
for pid in "\${pids[@]}"; do wait "$pid"; done
${push}
`;
}

/** Boots a VM that checks out `ref`, runs every agent in parallel, and pushes their changes to `branch` when set. */
export async function start(ref: string, agents: Agent[], branch?: string): Promise<string> {
  const { vm, vmId } = await freestyle.vms.create({
    snapshotId: "freestyle/ubuntu",
    ttlSeconds: 60 * 60,
    firewall: { rules: [{ action: "allow", source: {}, destination: { public: true } }] },
  });
  await vm.fs.writeTextFile("/tmp/models.json", JSON.stringify(models()));
  for (const agent of agents) await vm.fs.writeTextFile(`/tmp/prompts/${agent.name}.md`, agent.prompt);
  await vm.fs.writeTextFile("/tmp/job.sh", script(ref, agents, branch));
  // An exec returns once nothing holds its output open, so the job detaches.
  await vm.exec({
    command: "setsid -f bash /tmp/job.sh < /dev/null > /dev/null 2>&1",
    env: { GITHUB_TOKEN: process.env.GITHUB_TOKEN!, NEON_AI_GATEWAY_TOKEN: process.env.NEON_AI_GATEWAY_TOKEN! },
  });
  return vmId;
}

// The last `bytes` of a file. Freestyle refuses a read that starts at the end of the file, so an empty file is "".
async function tail(vmId: string, path: string, bytes = Infinity): Promise<string> {
  const { fs } = freestyle.vms.ref(vmId);
  const { size } = await fs.stat(path);
  return size === 0 ? "" : fs.readTextFile(path, { offset: Math.max(0, size - bytes) });
}

export function log(vmId: string): Promise<string> {
  return tail(vmId, `${HOME}/job.log`, 4000);
}

/** The job's result once its script has exited, or undefined while it runs. */
export async function outcome(vmId: string, agents: string[]): Promise<Outcome | undefined> {
  const { fs } = freestyle.vms.ref(vmId);
  if (!(await fs.exists(`${HOME}/status`))) return undefined;
  const ok = (await tail(vmId, `${HOME}/status`)).trim() === "0";
  const outputs: Record<string, string> = {};
  for (const name of agents) outputs[name] = ok ? (await tail(vmId, `${HOME}/out/${name}.md`)).trim() : "";
  return { ok, pushed: await fs.exists(`${HOME}/out/pushed`), outputs, log: await log(vmId) };
}

export function stop(vmId: string): Promise<void> {
  return freestyle.vms.delete(vmId);
}

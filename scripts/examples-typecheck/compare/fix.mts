import { writeFile } from "node:fs/promises";
import { Sandbox } from "@tangle-network/sandbox";

const apiKey = process.env.TANGLE_API_KEY;
if (!apiKey) throw new Error("Set TANGLE_API_KEY first.");
const client = new Sandbox({ apiKey, baseUrl: "https://sandbox.tangle.tools" });
const box = await client.create({
  git: { url: "https://github.com/tangle-network/sandbox-demo" },
  backend: { type: "claude-code" },
});
try {
  const base = (await box.exec("git rev-parse HEAD")).stdout.trim();
  if (!/^[a-f0-9]{40}$/.test(base)) throw new Error("Check the clone.");

  const run = await box.prompt(
    "Fix the failing npm tests. Edit only existing files in packages/."
  );
  console.log(run.response, run.usage, run.costUsd);
  if (!run.success) throw new Error(run.error);

  // Test just the patch against the original tests.
  const check = await box.exec(`
    set -e
    dir=$(mktemp -d)
    git diff --binary ${base} -- packages > "$dir/fix.patch"
    git worktree add -q --detach "$dir/check" ${base}
    cd "$dir/check"
    git apply --whitespace=nowarn ../fix.patch
    npm test >../tests.log 2>&1 || { cat ../tests.log; exit 1; }
    cat ../fix.patch
  `);
  if (check.exitCode !== 0 || !check.stdout.startsWith("diff --git ")) {
    throw new Error(check.stderr || check.stdout || "No working patch.");
  }
  const file = `fix-${box.id}.patch`;
  await writeFile(file, check.stdout, { flag: "wx" });
  console.log("Saved", file);
} finally {
  await box.delete();
}

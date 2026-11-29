#!/usr/bin/env node
// Sets the release number in every package.json and checks CHANGELOG.md has
// a matching entry on top. Usage: pnpm release 1.1.0
// Commit and tag yourself afterwards; see docs/deploy/releasing.md.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PACKAGES = [
  "package.json",
  "apps/backend/package.json",
  "apps/frontend/package.json",
];
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

function fail(message) {
  console.error(`release: ${message}`);
  process.exit(1);
}

function compare(left, right) {
  const a = SEMVER.exec(left).slice(1).map(Number);
  const b = SEMVER.exec(right).slice(1).map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

const next = process.argv[2];
if (!next || !SEMVER.test(next)) {
  fail("give the new version, e.g. pnpm release 1.1.1");
}

const current = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8"),
).version;
if (current && SEMVER.test(current) && compare(next, current) <= 0) {
  fail(`${next} is not above the current ${current}`);
}

const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
const top = /^##\s+(\d+\.\d+\.\d+)\s+-\s+\d{4}-\d{2}-\d{2}\s*$/m.exec(
  changelog,
);
if (!top || top[1] !== next) {
  fail(
    `CHANGELOG.md must start its entries with "## ${next} - YYYY-MM-DD" (found ${top ? top[1] : "none"})`,
  );
}

for (const file of PACKAGES) {
  const path = join(root, file);
  const json = JSON.parse(readFileSync(path, "utf8"));
  json.version = next;
  writeFileSync(path, `${JSON.stringify(json, null, 2)}\n`);
}

console.log(`release: ${current ?? "(none)"} -> ${next}
Next:
  git add CHANGELOG.md ${PACKAGES.join(" ")}
  git commit -m "chore(release): ${next}"
  git tag -a v${next} -m "v${next}"`);

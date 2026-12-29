import { join, resolve } from "node:path";

import * as v from "valibot";

const repositoryRoot = join(import.meta.dir, "..");
const fixtureConfig = join(import.meta.dir, "fixtures.oxlintrc.json");
const LintReport = v.object({
  diagnostics: v.array(v.object({ code: v.string(), filename: v.string() })),
});

export const lintFixtures = (rule: string, fixtures: ReadonlyArray<string>) => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "lint",
      "--no-script",
      "--format",
      "json",
      "--config",
      fixtureConfig,
      "--rule",
      `figma-cli/${rule}: error`,
      ...fixtures,
    ],
    {
      cwd: repositoryRoot,
      stderr: "pipe",
      stdout: "pipe",
    },
  );

  const stdout = result.stdout.toString();
  if (stdout === "") {
    throw new Error(result.stderr.toString() || `bun lint exited with ${result.exitCode}`);
  }

  const { diagnostics } = v.parse(LintReport, JSON.parse(stdout));
  return {
    exitCode: result.exitCode,
    diagnostics: diagnostics.map((diagnostic) => ({
      code: diagnostic.code,
      filename: resolve(repositoryRoot, diagnostic.filename),
    })),
  };
};

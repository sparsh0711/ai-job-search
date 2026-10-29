import { describe, test, expect } from "bun:test";
import { runCLI } from "./helpers";

function parsedStderr(stderr: string): { error?: string; code?: string } {
  try {
    return JSON.parse(stderr);
  } catch {
    return {};
  }
}

// Every case here fails validation before any request is made.
async function expectCode(args: string[], code: string) {
  const result = await runCLI(args);
  expect(result.exitCode).toBe(1);
  expect(result.stdout).toBe("");
  const err = parsedStderr(result.stderr);
  expect(err.code).toBe(code);
  return err;
}

describe("Arbeitnow CLI flag validation", () => {
  test("an unknown flag exits UNKNOWN_FLAG instead of being dropped", async () => {
    const err = await expectCode(["search", "--country", "de"], "UNKNOWN_FLAG");
    expect(err.error).toMatch(/--country/);
  });

  test("an unknown market exits BAD_ARG", async () => {
    await expectCode(["search", "-m", "in"], "BAD_ARG");
    await expectCode(["search", "-m", "constructor"], "BAD_ARG");
  });

  for (const name of ["remote", "visa", "description"]) {
    test(`--${name} given a value exits BAD_ARG instead of swallowing it`, async () => {
      const err = await expectCode(["search", `--${name}`, "London"], "BAD_ARG");
      expect(err.error).toMatch(new RegExp(name));
    });
  }

  test("an unknown --site code exits BAD_ARG", async () => {
    const err = await expectCode(["search", "--site", "nl,es"], "BAD_ARG");
    expect(err.error).toMatch(/"es"/);
  });

  test("detail takes no --market", async () => {
    await expectCode(["detail", "abc-1", "-m", "uk"], "UNKNOWN_FLAG");
  });

  test("--title-only without --query exits BAD_ARG", async () => {
    await expectCode(["search", "--title-only"], "BAD_ARG");
  });

  for (const name of ["query", "location"]) {
    test(`a bare --${name} exits BAD_ARG`, async () => {
      await expectCode(["search", `--${name}`], "BAD_ARG");
    });
  }

  for (const name of ["jobage", "max-pages", "page", "limit"]) {
    test(`--${name} 1.5 exits BAD_ARG instead of truncating`, async () => {
      const err = await expectCode(["search", `--${name}`, "1.5"], "BAD_ARG");
      expect(err.error).toMatch(new RegExp(name));
    });
  }

  test("--max-pages above 60 exits BAD_ARG", async () => {
    await expectCode(["search", "--max-pages", "61"], "BAD_ARG");
  });

  test("--limit above 100 exits BAD_ARG", async () => {
    await expectCode(["search", "--limit", "101"], "BAD_ARG");
  });

  test("an unknown --format exits BAD_ARG", async () => {
    await expectCode(["search", "--format", "csv"], "BAD_ARG");
  });

  test("detail without an id exits NO_ID", async () => {
    await expectCode(["detail"], "NO_ID");
  });

  test("detail on a non-Arbeitnow URL exits BAD_ID without fetching it", async () => {
    await expectCode(["detail", "https://boards.greenhouse.io/acme/jobs/123"], "BAD_ID");
    await expectCode(["detail", "https://arbeitnow.com.evil.example/view/abc"], "BAD_ID");
  });

  test("an unknown command exits BAD_CMD", async () => {
    await expectCode(["list"], "BAD_CMD");
  });
});

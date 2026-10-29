import { describe, expect, test } from "bun:test";
import { runCLI, parseJSON } from "./helpers";

// Live smoke tests against the real API: one feed page per market plus a job
// page lookup (up to two requests for a UK slug), well inside the API's
// 50-per-minute limit.

interface SearchOutput {
  meta: { count: number; pages_fetched: number };
  results: Array<{ id: string; title: string; company: string | null; date: string | null; url: string | null }>;
}

describe("live Arbeitnow search", () => {
  const firstIds: Record<string, string> = {};

  for (const market of ["eu", "uk"]) {
    test(`search -m ${market} returns real jobs`, async () => {
      const out = parseJSON<SearchOutput>(
        await runCLI(["search", "-m", market, "--max-pages", "1", "--jobage", "30", "--limit", "5"]),
      );
      expect(out.meta.pages_fetched).toBe(1);
      expect(out.results.length).toBeGreaterThan(0);
      for (const job of out.results) {
        expect(job.id).toBeTruthy();
        expect(job.title).toBeTruthy();
        expect(job.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(job.url).toMatch(/^https:\/\/www\.arbeitnow\.(com|de|co\.uk|fr|nl|ch)\/jobs\//);
      }
      firstIds[market] = out.results[0].id;
    });
  }

  test("detail reads a real job page", async () => {
    const id = firstIds.uk;
    expect(id).toBeTruthy();
    const job = parseJSON<{ title: string; description: string | null; url: string }>(
      await runCLI(["detail", id]),
    );
    expect(job.title).toBeTruthy();
    expect((job.description ?? "").length).toBeGreaterThan(100);
    expect(job.url).toMatch(/^https:\/\/www\.arbeitnow\.co\.uk\/jobs\/companies\//);
  });
});

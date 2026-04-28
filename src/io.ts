import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { BenchmarkReport } from "./types.js";

export async function writeReport(outputDir: string, report: BenchmarkReport): Promise<string> {
  await mkdir(outputDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const outPath = path.join(outputDir, `report-${ts}.json`);
  await writeFile(outPath, JSON.stringify(report, null, 2), "utf8");
  return outPath;
}

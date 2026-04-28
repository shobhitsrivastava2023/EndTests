import path from "node:path";
import { estimateCapacity } from "./analysis.js";
import { AWS_INSTANCE_CATALOG } from "./aws-catalog.js";
import { createDefaultScenarios, sampleEndpoints } from "./defaults.js";
import { writeReport } from "./io.js";
import { projectToAwsInstances } from "./projector.js";
import { runScenario } from "./runner.js";
import { getMachineProfile } from "./telemetry.js";
import { BenchmarkPlan, StepRunResult } from "./types.js";

interface CliConfig {
  baseUrl: string;
  maxWorkers: number;
  outputDir: string;
}

function parseArgs(): CliConfig {
  const args = process.argv.slice(2);
  const get = (flag: string): string | undefined => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] : undefined;
  };

  return {
    baseUrl: get("--base-url") ?? "http://localhost:3000",
    maxWorkers: Number(get("--max-workers") ?? "4"),
    outputDir: get("--output-dir") ?? path.join(process.cwd(), "reports")
  };
}

function estimatePlanRuntimeSeconds(plan: BenchmarkPlan): number {
  const stepSecondsPerEndpoint = plan.scenarios
    .flatMap((scenario) => scenario.steps)
    .reduce((sum, step) => sum + step.durationSec + step.warmupSec, 0);
  return stepSecondsPerEndpoint * plan.endpoints.length;
}

async function executePlan(plan: BenchmarkPlan): Promise<void> {
  const runs: StepRunResult[] = [];
  const estimated = estimatePlanRuntimeSeconds(plan);
  console.log(`Estimated runtime: ~${Math.ceil(estimated / 60)} minute(s) (${estimated}s)\n`);

  for (const endpoint of plan.endpoints) {
    for (const scenario of plan.scenarios) {
      // Sequential execution keeps local test noise lower and improves data quality.
      const scenarioRuns = await runScenario(endpoint, scenario);
      runs.push(...scenarioRuns);
      const latest = scenarioRuns[scenarioRuns.length - 1];
      console.log(
        `[${endpoint.id}] ${scenario.scenario} ${latest.step.name} -> ` +
          `rps=${latest.autocannon.requestsAverage.toFixed(2)} p95=${latest.autocannon.latencyP95.toFixed(
            2
          )}ms errorRate=${(latest.quality.errorRate * 100).toFixed(3)}%`
      );
    }
  }

  const machine = getMachineProfile();
  const capacity = estimateCapacity(plan.endpoints, runs);
  const awsProjections = projectToAwsInstances(machine, capacity, AWS_INSTANCE_CATALOG);

  console.log("\nLocal capacity summary (simple view)");
  console.table(
    capacity.map((item) => ({
      endpoint: item.endpointId,
      type: item.endpointKind,
      safeRps: item.safeRps,
      bottleneck: item.bottleneck,
      saturationStep: item.saturationStepName ?? "not-hit"
    }))
  );

  console.log("AWS projection summary (phase 3, uncalibrated)");
  console.table(
    awsProjections.map((item) => ({
      endpoint: item.endpointId,
      instance: item.instanceType,
      estimatedSafeRps: item.estimatedSafeRps,
      confidence: item.confidence
    }))
  );

  const report = {
    generatedAt: new Date().toISOString(),
    machine,
    runs,
    capacity,
    awsProjections
  };

  const outPath = await writeReport(plan.outputDir, report);
  console.log(`Report written to ${outPath}`);
}

async function main(): Promise<void> {
  const cfg = parseArgs();
  const plan: BenchmarkPlan = {
    endpoints: sampleEndpoints(cfg.baseUrl),
    scenarios: createDefaultScenarios(cfg.maxWorkers),
    outputDir: cfg.outputDir
  };
  await executePlan(plan);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

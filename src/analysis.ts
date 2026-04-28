import { CapacityEstimate, EndpointDefinition, StepRunResult } from "./types.js";

function average<T>(values: T[], selector: (value: T) => number): number {
  if (!values.length) {
    return 0;
  }
  return values.reduce((sum, item) => sum + selector(item), 0) / values.length;
}

function getCpuBusy(snapshot: StepRunResult["telemetry"][number]): number {
  const cpuTotals = snapshot.cpus.map(
    (core) => core.times.user + core.times.nice + core.times.sys + core.times.idle + core.times.irq
  );
  const idleTotals = snapshot.cpus.map((core) => core.times.idle);
  const total = cpuTotals.reduce((sum, value) => sum + value, 0);
  const idle = idleTotals.reduce((sum, value) => sum + value, 0);
  return total > 0 ? 1 - idle / total : 0;
}

function runPressure(run: StepRunResult): { lagMs: number; heapRatio: number; cpuBusy: number } {
  return {
    lagMs: average(run.telemetry, (x) => x.eventLoopLagP95Ms),
    heapRatio: average(run.telemetry, (x) =>
      x.processHeapTotalBytes === 0 ? 0 : x.processHeapUsedBytes / x.processHeapTotalBytes
    ),
    cpuBusy: average(run.telemetry, (x) => {
      return getCpuBusy(x);
    })
  };
}

function classifyBottleneckFromRun(run: StepRunResult): CapacityEstimate["bottleneck"] {
  const pressure = runPressure(run);

  if (pressure.lagMs > 50) {
    return "event-loop";
  }
  if (pressure.cpuBusy > 0.85) {
    return "cpu";
  }
  if (pressure.heapRatio > 0.85) {
    return "memory";
  }
  return "unknown";
}

function classifyBottleneckFromTrends(endpointRuns: StepRunResult[]): {
  bottleneck: CapacityEstimate["bottleneck"];
  notes: string[];
} {
  const baseline = endpointRuns.find((x) => x.scenario === "baseline");
  const saturation = endpointRuns.find((x) => x.scenario === "saturation");
  const notes: string[] = [];

  if (!baseline || !saturation) {
    return { bottleneck: "unknown", notes: ["Trend classification skipped (missing baseline/saturation run)."] };
  }

  const basePressure = runPressure(baseline);
  const satPressure = runPressure(saturation);

  const latencyGrowth =
    baseline.autocannon.latencyP95 > 0
      ? saturation.autocannon.latencyP95 / baseline.autocannon.latencyP95
      : 1;
  const rpsDrop =
    baseline.autocannon.requestsAverage > 0
      ? 1 - saturation.autocannon.requestsAverage / baseline.autocannon.requestsAverage
      : 0;

  const cpuScore = (satPressure.cpuBusy > 0.7 ? 1 : 0) + (rpsDrop > 0.07 ? 1 : 0);
  const loopScore = (satPressure.lagMs > 25 ? 1 : 0) + (latencyGrowth > 1.8 ? 1 : 0);
  const memoryScore = (satPressure.heapRatio > 0.72 ? 1 : 0) + (satPressure.heapRatio - basePressure.heapRatio > 0.1 ? 1 : 0);

  const topScore = Math.max(cpuScore, loopScore, memoryScore);
  if (topScore === 0) {
    notes.push("No dominant pressure pattern detected in short-run trends.");
    return { bottleneck: "unknown", notes };
  }

  if (loopScore === topScore) {
    notes.push(
      `Trend signal: p95 growth x${latencyGrowth.toFixed(2)}, event-loop lag ${satPressure.lagMs.toFixed(2)}ms.`
    );
    return { bottleneck: "event-loop", notes };
  }

  if (cpuScore === topScore) {
    notes.push(
      `Trend signal: CPU busy ${(satPressure.cpuBusy * 100).toFixed(1)}%, throughput drop ${(rpsDrop * 100).toFixed(1)}%.`
    );
    return { bottleneck: "cpu", notes };
  }

  notes.push(
    `Trend signal: heap pressure ${(satPressure.heapRatio * 100).toFixed(1)}%, increase ${(
      (satPressure.heapRatio - basePressure.heapRatio) *
      100
    ).toFixed(1)}%.`
  );
  return { bottleneck: "memory", notes };
}

function classifyBottleneck(run: StepRunResult): CapacityEstimate["bottleneck"] {
  const avgLagP95 = average(run.telemetry, (x) => x.eventLoopLagP95Ms);
  const avgHeapRatio = average(run.telemetry, (x) =>
    x.processHeapTotalBytes === 0 ? 0 : x.processHeapUsedBytes / x.processHeapTotalBytes
  );
  const avgCpuBusy = average(run.telemetry, (x) => {
    const cpuTotals = x.cpus.map(
      (core) => core.times.user + core.times.nice + core.times.sys + core.times.idle + core.times.irq
    );
    const idleTotals = x.cpus.map((core) => core.times.idle);
    const total = cpuTotals.reduce((sum, value) => sum + value, 0);
    const idle = idleTotals.reduce((sum, value) => sum + value, 0);
    return total > 0 ? 1 - idle / total : 0;
  });

  if (avgLagP95 > 50) {
    return "event-loop";
  }
  if (avgCpuBusy > 0.85) {
    return "cpu";
  }
  if (avgHeapRatio > 0.85) {
    return "memory";
  }
  return "unknown";
}

export function estimateCapacity(
  endpoints: EndpointDefinition[],
  runs: StepRunResult[]
): CapacityEstimate[] {
  return endpoints.map((endpoint) => {
    const endpointRuns = runs.filter((run) => run.endpointId === endpoint.id);
    const passing = endpointRuns
      .filter((run) => run.quality.slaPass)
      .sort((a, b) => b.autocannon.requestsAverage - a.autocannon.requestsAverage);

    const bestPass = passing[0];
    const firstFail = endpointRuns.find((run) => !run.quality.slaPass);
    const trendClassification = classifyBottleneckFromTrends(endpointRuns);
    const bottleneck = firstFail ? classifyBottleneckFromRun(firstFail) : trendClassification.bottleneck;
    const notes: string[] = [];

    if (!bestPass) {
      notes.push("No SLA-passing step found. Tune endpoint, infra, or scenario profile.");
    } else {
      notes.push(`Best SLA-passing step: ${bestPass.step.name}`);
    }

    if (endpoint.kind === "react-server") {
      notes.push(
        "React-server estimate includes render path behavior; test both warm-cache and cold-cache scenarios."
      );
    } else {
      notes.push("Node API estimate emphasizes handler and middleware execution path.");
    }

    if (firstFail) {
      notes.push(`First failing step: ${firstFail.step.name}, inferred bottleneck: ${bottleneck}`);
    } else {
      notes.push("No hard fail observed; using trend-based bottleneck inference.");
      notes.push(...trendClassification.notes);
    }

    return {
      endpointId: endpoint.id,
      endpointName: endpoint.name,
      endpointKind: endpoint.kind,
      safeRps: bestPass ? Number(bestPass.autocannon.requestsAverage.toFixed(2)) : 0,
      bottleneck,
      saturationStepName: firstFail?.step.name,
      notes
    };
  });
}

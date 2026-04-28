import autocannon from "autocannon";
import { TelemetryCollector } from "./telemetry.js";
import {
  AutocannonResult,
  EndpointDefinition,
  ScenarioDefinition,
  StepRunResult
} from "./types.js";

function runAutocannon(
  endpoint: EndpointDefinition,
  step: ScenarioDefinition["steps"][number]
): Promise<AutocannonResult> {
  return new Promise((resolve, reject) => {
    const instance = autocannon(
      {
        url: endpoint.url,
        method: endpoint.method,
        headers: endpoint.headers,
        body: endpoint.body,
        workers: step.workers,
        connections: step.connections,
        amount: undefined,
        duration: step.durationSec,
        pipelining: step.pipelining ?? 1
      },
      (err, result) => {
        if (err) {
          reject(err);
          return;
        }

        const latencyP95 =
          result.latency.p90 + (result.latency.p97_5 - result.latency.p90) * (2 / 3);

        resolve({
          requestsAverage: result.requests.average,
          requestsP50: result.requests.p50,
          requestsP97_5: result.requests.p97_5,
          latencyAverage: result.latency.average,
          latencyP50: result.latency.p50,
          latencyP95: Number(latencyP95.toFixed(3)),
          latencyP99: result.latency.p99,
          latencyMax: result.latency.max,
          bytesAverage: result.throughput.average,
          errors: result.errors,
          timeouts: result.timeouts,
          durationSec: result.duration
        });
      }
    );

    instance.on("error", reject);
  });
}

export async function runScenario(
  endpoint: EndpointDefinition,
  scenario: ScenarioDefinition
): Promise<StepRunResult[]> {
  const results: StepRunResult[] = [];

  for (const step of scenario.steps) {
    if (step.warmupSec > 0) {
      await runAutocannon(endpoint, {
        ...step,
        name: `${step.name}-warmup`,
        durationSec: step.warmupSec,
        warmupSec: 0
      });
    }

    const telemetry = new TelemetryCollector(1000);
    const runStartedAt = new Date().toISOString();
    telemetry.start();
    const benchmark = await runAutocannon(endpoint, step);
    const telemetryData = telemetry.stop();
    const runEndedAt = new Date().toISOString();
    const totalRequestsApprox = benchmark.requestsAverage * benchmark.durationSec;
    const totalBad = benchmark.errors + benchmark.timeouts;
    const errorRate = totalRequestsApprox > 0 ? totalBad / totalRequestsApprox : 1;
    const slaPass =
      benchmark.latencyP95 <= endpoint.sla.p95Ms &&
      (endpoint.sla.p99Ms ? benchmark.latencyP99 <= endpoint.sla.p99Ms : true) &&
      errorRate <= endpoint.sla.maxErrorRate;

    results.push({
      endpointId: endpoint.id,
      scenario: scenario.scenario,
      step,
      runStartedAt,
      runEndedAt,
      autocannon: benchmark,
      telemetry: telemetryData,
      quality: {
        totalRequestsApprox,
        errorRate,
        slaPass
      }
    });
  }

  return results;
}

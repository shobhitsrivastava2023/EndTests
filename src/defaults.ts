import { EndpointDefinition, ScenarioDefinition } from "./types.js";

export function createDefaultScenarios(maxWorkers: number): ScenarioDefinition[] {
  const workers = Math.max(1, maxWorkers);

  return [
    {
      scenario: "baseline",
      description: "Low load correctness and baseline latency",
      steps: [
        {
          name: "baseline-1",
          workers: 1,
          connections: 20,
          durationSec: 20,
          warmupSec: 10,
          pipelining: 1
        }
      ]
    },
    {
      scenario: "ramp",
      description: "Progressive load increase to find latency knee",
      steps: [40, 80].map((connections, idx) => ({
        name: `ramp-${idx + 1}`,
        workers: Math.min(workers, Math.max(1, idx + 1)),
        connections,
        durationSec: 25,
        warmupSec: 10,
        pipelining: 1
      }))
    },
    {
      scenario: "saturation",
      description: "Push past stable range to observe saturation behavior",
      steps: [
        {
          name: "saturation-1",
          workers,
          connections: 180,
          durationSec: 35,
          warmupSec: 10,
          pipelining: 1
        }
      ]
    },
    {
      scenario: "soak",
      description: "Medium load sustained stability test",
      steps: [
        {
          name: "soak-1",
          workers: Math.max(1, Math.min(workers, 2)),
          connections: 70,
          durationSec: 90,
          warmupSec: 15,
          pipelining: 1
        }
      ]
    }
  ];
}

export function sampleEndpoints(baseUrl: string): EndpointDefinition[] {
  return [
    {
      id: "health-node-api",
      name: "Health API",
      kind: "node-api",
      method: "GET",
      url: `${baseUrl}/health`,
      sla: {
        p95Ms: 120,
        p99Ms: 250,
        maxErrorRate: 0.001
      }
    },
    {
      id: "home-react-server",
      name: "Home SSR Route",
      kind: "react-server",
      method: "GET",
      url: `${baseUrl}/`,
      sla: {
        p95Ms: 450,
        p99Ms: 750,
        maxErrorRate: 0.005
      }
    }
  ];
}

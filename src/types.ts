export type EndpointKind = "node-api" | "react-server";

export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

export interface SlaDefinition {
  p95Ms: number;
  p99Ms?: number;
  maxErrorRate: number;
}

export interface EndpointDefinition {
  id: string;
  name: string;
  kind: EndpointKind;
  method: HttpMethod;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  notes?: string;
  sla: SlaDefinition;
}

export type ScenarioName = "baseline" | "ramp" | "saturation" | "soak";

export interface ScenarioStep {
  name: string;
  connections: number;
  workers: number;
  durationSec: number;
  warmupSec: number;
  pipelining?: number;
}

export interface ScenarioDefinition {
  scenario: ScenarioName;
  description: string;
  steps: ScenarioStep[];
}

export interface HostSnapshot {
  timestamp: number;
  processCpuUserMicros: number;
  processCpuSystemMicros: number;
  processRssBytes: number;
  processHeapUsedBytes: number;
  processHeapTotalBytes: number;
  systemLoadAverage: [number, number, number];
  freeMemoryBytes: number;
  totalMemoryBytes: number;
  cpus: Array<{
    model: string;
    speedMhz: number;
    times: {
      user: number;
      nice: number;
      sys: number;
      idle: number;
      irq: number;
    };
  }>;
  eventLoopLagMeanMs: number;
  eventLoopLagP95Ms: number;
}

export interface MachineProfile {
  hostname: string;
  platform: NodeJS.Platform;
  arch: string;
  nodeVersion: string;
  cpuModel: string;
  logicalCores: number;
  totalMemoryBytes: number;
}

export interface AutocannonResult {
  requestsAverage: number;
  requestsP50: number;
  requestsP97_5: number;
  latencyAverage: number;
  latencyP50: number;
  latencyP95: number;
  latencyP99: number;
  latencyMax: number;
  bytesAverage: number;
  errors: number;
  timeouts: number;
  durationSec: number;
}

export interface StepRunResult {
  endpointId: string;
  scenario: ScenarioName;
  step: ScenarioStep;
  runStartedAt: string;
  runEndedAt: string;
  autocannon: AutocannonResult;
  telemetry: HostSnapshot[];
  quality: {
    totalRequestsApprox: number;
    errorRate: number;
    slaPass: boolean;
  };
}

export interface CapacityEstimate {
  endpointId: string;
  endpointName: string;
  endpointKind: EndpointKind;
  safeRps: number;
  bottleneck: "cpu" | "memory" | "event-loop" | "unknown";
  saturationStepName?: string;
  notes: string[];
}

export interface AwsInstanceProfile {
  instanceType: string;
  family: string;
  vcpu: number;
  memoryGiB: number;
  networkClass: "low" | "moderate" | "high";
}

export interface AwsProjection {
  endpointId: string;
  endpointName: string;
  instanceType: string;
  estimatedSafeRps: number;
  confidence: "low" | "medium";
  notes: string[];
}

export interface BenchmarkPlan {
  endpoints: EndpointDefinition[];
  scenarios: ScenarioDefinition[];
  outputDir: string;
}

export interface BenchmarkReport {
  generatedAt: string;
  machine: MachineProfile;
  runs: StepRunResult[];
  capacity: CapacityEstimate[];
  awsProjections: AwsProjection[];
}

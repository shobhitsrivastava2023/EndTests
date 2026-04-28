import { AwsInstanceProfile, AwsProjection, CapacityEstimate, MachineProfile } from "./types.js";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function networkMultiplier(networkClass: AwsInstanceProfile["networkClass"]): number {
  if (networkClass === "high") {
    return 1.06;
  }
  if (networkClass === "moderate") {
    return 1;
  }
  return 0.94;
}

export function projectToAwsInstances(
  machine: MachineProfile,
  capacity: CapacityEstimate[],
  instances: AwsInstanceProfile[]
): AwsProjection[] {
  const localMemoryGiB = machine.totalMemoryBytes / (1024 * 1024 * 1024);

  return capacity.flatMap((estimate) => {
    return instances.map((instance) => {
      const vcpuRatio = instance.vcpu / Math.max(1, machine.logicalCores);
      const memoryRatio = instance.memoryGiB / Math.max(1, localMemoryGiB);

      const cpuWeight = estimate.bottleneck === "cpu" ? 0.8 : 0.55;
      const memoryWeight = estimate.bottleneck === "memory" ? 0.5 : 0.25;
      const netWeight = estimate.bottleneck === "event-loop" ? 0.05 : 0.2;

      const baseScale =
        vcpuRatio * cpuWeight +
        clamp(memoryRatio, 0.5, 2) * memoryWeight +
        networkMultiplier(instance.networkClass) * netWeight;

      const architecturePenalty = machine.arch === "x64" ? 1 : 0.97;
      const projected = estimate.safeRps * baseScale * architecturePenalty;

      const confidence: AwsProjection["confidence"] = estimate.bottleneck === "unknown" ? "low" : "medium";
      const notes = [
        "Projection is uncalibrated; run at least one real benchmark on AWS for tighter estimates.",
        `Scale factors: vCPU=${vcpuRatio.toFixed(2)}, memory=${memoryRatio.toFixed(2)}, network=${instance.networkClass}.`
      ];

      return {
        endpointId: estimate.endpointId,
        endpointName: estimate.endpointName,
        instanceType: instance.instanceType,
        estimatedSafeRps: Number(projected.toFixed(2)),
        confidence,
        notes
      };
    });
  });
}

import { AwsInstanceProfile } from "./types.js";

export const AWS_INSTANCE_CATALOG: AwsInstanceProfile[] = [
  {
    instanceType: "t3.medium",
    family: "general-purpose",
    vcpu: 2,
    memoryGiB: 4,
    networkClass: "low"
  },
  {
    instanceType: "t3.large",
    family: "general-purpose",
    vcpu: 2,
    memoryGiB: 8,
    networkClass: "low"
  },
  {
    instanceType: "c7i.large",
    family: "compute-optimized",
    vcpu: 2,
    memoryGiB: 4,
    networkClass: "moderate"
  },
  {
    instanceType: "c7i.xlarge",
    family: "compute-optimized",
    vcpu: 4,
    memoryGiB: 8,
    networkClass: "high"
  },
  {
    instanceType: "m7i.xlarge",
    family: "general-purpose",
    vcpu: 4,
    memoryGiB: 16,
    networkClass: "high"
  }
];

import os from "node:os";
import process from "node:process";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { HostSnapshot, MachineProfile } from "./types.js";

export class TelemetryCollector {
  private readonly intervalMs: number;
  private readonly snapshots: HostSnapshot[] = [];
  private timer?: NodeJS.Timeout;
  private readonly loopLag = monitorEventLoopDelay({ resolution: 20 });

  constructor(intervalMs = 1000) {
    this.intervalMs = intervalMs;
  }

  start(): void {
    if (this.timer) {
      return;
    }
    this.loopLag.enable();
    this.capture();
    this.timer = setInterval(() => this.capture(), this.intervalMs);
  }

  stop(): HostSnapshot[] {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    this.capture();
    this.loopLag.disable();
    const data = [...this.snapshots];
    this.snapshots.length = 0;
    return data;
  }

  private capture(): void {
    const mem = process.memoryUsage();
    const cpu = process.cpuUsage();
    const cpus = os.cpus();
    this.snapshots.push({
      timestamp: Date.now(),
      processCpuUserMicros: cpu.user,
      processCpuSystemMicros: cpu.system,
      processRssBytes: mem.rss,
      processHeapUsedBytes: mem.heapUsed,
      processHeapTotalBytes: mem.heapTotal,
      systemLoadAverage: os.loadavg() as [number, number, number],
      freeMemoryBytes: os.freemem(),
      totalMemoryBytes: os.totalmem(),
      cpus: cpus.map((core) => ({
        model: core.model,
        speedMhz: core.speed,
        times: core.times
      })),
      eventLoopLagMeanMs: Number((this.loopLag.mean / 1e6).toFixed(3)),
      eventLoopLagP95Ms: Number((this.loopLag.percentile(95) / 1e6).toFixed(3))
    });
  }
}

export function getMachineProfile(): MachineProfile {
  const cpus = os.cpus();
  return {
    hostname: os.hostname(),
    platform: os.platform(),
    arch: os.arch(),
    nodeVersion: process.version,
    cpuModel: cpus[0]?.model ?? "unknown",
    logicalCores: cpus.length,
    totalMemoryBytes: os.totalmem()
  };
}

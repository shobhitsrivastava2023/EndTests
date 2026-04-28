# EndTest

EndTest is a Node.js API benchmarking toolkit that runs `autocannon` under the hood, collects runtime telemetry, and gives you:

- local safe throughput (`safeRps`)
- bottleneck hints (`cpu` / `memory` / `event-loop`)
- initial AWS instance projections

It is built for endpoint-level benchmarking on local machines before cloud deployment.

![EndTest Console Output](sample_jpegs/image.png)

## Features

- Autocannon-based load testing with scenario steps:
  - `baseline`
  - `ramp`
  - `saturation`
  - `soak`
- Node telemetry capture during tests:
  - process CPU and memory
  - event-loop lag
  - system CPU snapshots
- SLA-aware evaluation:
  - p95 / p99 latency checks
  - error-rate checks
- Capacity output:
  - `safeRps`
  - inferred bottleneck
- AWS projections (phase 3):
  - starter EC2 catalog
  - uncalibrated projection estimates with confidence labels

## Project structure

```text
.
├─ src/                 # benchmark engine, analysis, projections, CLI
├─ sample-api/          # local target API to test quickly
├─ reports/             # generated JSON benchmark reports
└─ sample_jpegs/        # screenshots/images used in docs
```

## Quick start

### 1) Install dependencies

```bash
npm install
```

### 2) Start the sample API

```bash
cd sample-api
npm install
npm start
```

Sample API runs on `http://localhost:3000`.

### 3) Run EndTest from project root

```bash
cd ..
npm run dev -- --base-url http://localhost:3000 --max-workers 4
```

You will get:

- per-step logs in terminal
- table summaries in terminal
- a full JSON report in `reports/`

## CLI options

- `--base-url` target service URL (default: `http://localhost:3000`)
- `--max-workers` maximum worker threads used in scenario steps (default: `4`)
- `--output-dir` directory for JSON reports (default: `./reports`)

## Output summary

EndTest prints two console tables:

- **Local capacity summary**
  - endpoint id
  - endpoint type
  - safe RPS
  - inferred bottleneck
  - saturation step
- **AWS projection summary**
  - endpoint id
  - instance type
  - estimated safe RPS
  - confidence

## Accuracy guidance

For reliable results:

- keep the laptop plugged in and cool
- avoid heavy background apps
- run multiple times and compare variance
- use longer runs for production-like decisions
- calibrate with at least one real AWS benchmark before trusting projections

## Current limitations

- AWS projections are **uncalibrated estimates** in this phase.
- p95 is estimated from autocannon histogram percentiles.
- default endpoint set is code-defined (`sampleEndpoints` in `src/defaults.ts`).

## Scripts

- `npm run dev` run CLI with TypeScript (`tsx`)
- `npm run build` compile to `dist/`
- `npm run start` run compiled CLI
- `npm run typecheck` run strict TypeScript checks

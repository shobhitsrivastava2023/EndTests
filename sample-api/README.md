# Sample API Target

This is a minimal Express API you can benchmark with EndTest.

## Run

```bash
npm install
npm start
```

Server runs on `http://localhost:3000` by default.

## Endpoints

- `GET /health` - lightweight health response
- `GET /` - heavy per-request compute + dynamic payload (default benchmark target)
- `GET /large-form-data` - returns a very large form-style JSON payload
- `GET /users/:id` - simple parameterized endpoint
- `POST /echo` - echoes JSON request body

## Benchmark from parent project

From the parent `EndTest` folder:

```bash
npm run dev -- --base-url http://localhost:3000 --max-workers 4
```

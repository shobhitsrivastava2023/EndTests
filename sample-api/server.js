const express = require("express");

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.json());

function buildLargeFormData() {
  const fields = {};
  for (let i = 0; i < 1500; i += 1) {
    fields[`field_${i}`] = `value_${i}_${"x".repeat(40)}`;
  }

  return {
    formId: "signup-large-v1",
    title: "Large Synthetic Form Payload",
    sectionCount: 30,
    fields
  };
}

const largeFormData = buildLargeFormData();

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "sample-api",
    timestamp: new Date().toISOString()
  });
});


app.get("/", (req, res) => {
  const name = String(req.query.name || "world");
  // Per-request compute keeps this endpoint realistic under load.
  let checksum = 0;
  for (let i = 0; i < 100000; i += 1) {
    checksum += (i * 17) % 19;
  }

  const dynamicFields = {};
  for (let i = 0; i < 150; i += 1) {
    dynamicFields[`f_${i}`] = `${name}_${i}_${Date.now() % 10000}`;
  }

  res.json({
    ok: true,
    message: `Hello ${name}`,
    payloadType: "heavy-data-exchange",
    checksum,
    dynamicFields
  });
});

app.get("/users/:id", (req, res) => {
  const id = Number(req.params.id);
  res.json({
    id,
    username: `user-${id}`,
    tier: id % 2 === 0 ? "pro" : "free"
  });
});

app.post("/echo", (req, res) => {
  res.json({
    received: req.body,
    receivedAt: Date.now()
  });
});

app.listen(port, () => {
  console.log(`sample-api listening on http://localhost:${port}`);
});

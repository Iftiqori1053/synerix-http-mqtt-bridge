const express = require("express");
const mqtt = require("mqtt");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "10kb" }));

const PORT = process.env.PORT || 10000;
const BRIDGE_TOKEN = process.env.BRIDGE_TOKEN;
const MQTT_URL = process.env.MQTT_URL || "mqtt://broker.hivemq.com:1883";

// Matches the existing SYNERIX ESP32 firmware:
// subscribes to smarthome/relay/#
// command topics: smarthome/relay/1 ... smarthome/relay/8
const TOPIC_PREFIX = "smarthome/relay";

app.get("/", (_req, res) => {
  res.status(200).json({
    service: "SYNERIX HTTP-MQTT Bridge",
    status: "running",
    endpoint: "POST /api/relay"
  });
});

app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true, service: "synerix-bridge" });
});

app.post("/api/relay", async (req, res) => {
  if (!BRIDGE_TOKEN) {
    return res.status(503).json({ ok: false, error: "Server token is not configured" });
  }

  const supplied = req.get("x-bridge-token") || "";
  const a = Buffer.from(supplied);
  const b = Buffer.from(BRIDGE_TOKEN);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ ok: false, error: "Unauthorized" });
  }

  const { device, relay, command } = req.body || {};
  const relayNumber = Number(relay);
  const normalizedCommand = String(command || "").toUpperCase();

  if (device !== "SYNERIX" || !Number.isInteger(relayNumber) ||
      relayNumber < 1 || relayNumber > 8 ||
      !["ON", "OFF"].includes(normalizedCommand)) {
    return res.status(400).json({
      ok: false,
      error: "Expected device=SYNERIX, relay=1..8, command=ON|OFF"
    });
  }

  const topic = `${TOPIC_PREFIX}/${relayNumber}`;
  let client;

  try {
    client = await mqtt.connectAsync(MQTT_URL, {
      clientId: `synerix_bridge_${crypto.randomBytes(6).toString("hex")}`,
      connectTimeout: 10000,
      reconnectPeriod: 0,
      clean: true
    });

    await client.publishAsync(topic, normalizedCommand, { qos: 0, retain: false });
    await client.endAsync();

    return res.status(200).json({
      ok: true,
      device: "SYNERIX",
      topic,
      command: normalizedCommand,
      message: "MQTT command published"
    });
  } catch (err) {
    if (client) {
      try { await client.endAsync(true); } catch (_) {}
    }
    console.error("MQTT publish failed:", err.message);
    return res.status(502).json({ ok: false, error: "MQTT publish failed" });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`SYNERIX bridge listening on port ${PORT}`);
});

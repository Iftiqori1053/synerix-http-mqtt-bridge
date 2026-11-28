# SYNERIX HTTP–MQTT Bridge

Node.js/Express endpoint that accepts authenticated HTTP POST requests from IFTTT and publishes relay commands to the existing SYNERIX MQTT topics.

## Existing firmware topic contract

- Broker: `mqtt://broker.hivemq.com:1883`
- ESP32 subscribes: `smarthome/relay/#`
- Relay command topics: `smarthome/relay/1` through `smarthome/relay/8`
- Payload: exactly `ON` or `OFF`

## Deploy on Render

1. Create a GitHub account and a **new public repository** named `synerix-http-mqtt-bridge`.
2. Upload `server.js` and `package.json` from this folder to the repository root.
3. In Render, create **New → Web Service**, connect GitHub, and select this repository.
4. Set:
   - Runtime: Node
   - Build Command: `npm install`
   - Start Command: `npm start`
5. Add Environment Variables:
   - `BRIDGE_TOKEN`: create a long random secret (at least 32 characters); do not share it.
   - `MQTT_URL`: `mqtt://broker.hivemq.com:1883`
6. Deploy. Test `https://YOUR-SERVICE.onrender.com/health`; expected JSON includes `"ok":true`.

## IFTTT action for Relay 1 ON

- URL: `https://YOUR-SERVICE.onrender.com/api/relay`
- Method: `POST`
- Content Type: `application/json`
- Additional Header: `x-bridge-token: YOUR_BRIDGE_TOKEN`
- Body:
```json
{
  "device": "SYNERIX",
  "relay": 1,
  "command": "ON"
}
```

For Relay 1 OFF, change only `"command"` to `"OFF"`.

For other relays, change `"relay"` to 2 through 8.

## Security warning

HiveMQ Public Broker is shared and unauthenticated. Anyone who knows these topic names can publish or subscribe. Use it only for bench testing with no hazardous/critical loads. For deployment in a real home, move to a private authenticated broker and use TLS; update the ESP32 and bridge together.

The bridge token protects the HTTP endpoint, but it does **not** make the shared MQTT topics private.

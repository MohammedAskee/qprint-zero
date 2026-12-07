# Testing Strategy

## Week 1 — Architecture Proof

To validate the core architectural assumption (that a local shop PC can receive WebSocket messages from the cloud without inbound firewall configuration), we built a minimal test.

### How to run the test:
1. Start the backend locally: `cd apps/backend && node src/server.js`
2. Start the deployed backend on Suga.
3. Run the local test client against either endpoint:
   ```bash
   node scripts/test-client.mjs ws://localhost:8080
   # OR
   node scripts/test-client.mjs wss://mmmz1vy2zxl3-production-88nwgs0r.australia-southeast1.suga.run
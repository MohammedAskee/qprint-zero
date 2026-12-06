// scripts/test-client.js
// Local test client that connects to the deployed backend via WebSocket.
// Run: node scripts/test-client.js <wss-url>
// Example: node scripts/test-client.js wss://qprint-zero-backend.suga.app

import WebSocket from 'ws';

const url = process.argv[2];

if (!url) {
  console.error('Usage: node scripts/test-client.js <wss-url>');
  console.error('Example: node scripts/test-client.js wss://qprint-zero-backend.suga.app');
  process.exit(1);
}

console.log(`[TEST] Connecting to ${url}...`);

const ws = new WebSocket(url);
const startTime = Date.now();

// Timeout: if we don't hear back in 10 seconds, fail
const timeout = setTimeout(() => {
  console.error('[TEST] ❌ TIMEOUT — no message received within 10 seconds');
  ws.terminate();
  process.exit(1);
}, 10_000);

ws.on('open', () => {
  console.log('[TEST] ✅ WebSocket connection opened');
});

ws.on('message', (data) => {
  const latency = Date.now() - startTime;
  const parsed = JSON.parse(data.toString());
  console.log(`[TEST] ✅ Received message in ${latency}ms:`, parsed);

  if (parsed.type === 'hello') {
    console.log('');
    console.log('════════════════════════════════════════════════════════');
    console.log('  ARCHITECTURE PROVEN');
    console.log('  The shop PC can receive messages from the cloud');
    console.log('  without any inbound firewall configuration.');
    console.log(`  Latency: ${latency}ms`);
    console.log('════════════════════════════════════════════════════════');
    clearTimeout(timeout);
    ws.close();
    process.exit(0);
  }
});

ws.on('error', (err) => {
  clearTimeout(timeout);
  console.error(`[TEST] ❌ Connection error: ${err.message}`);
  process.exit(1);
});

ws.on('close', (code, reason) => {
  clearTimeout(timeout);
  if (code !== 1000) {
    console.error(`[TEST] ❌ Closed unexpectedly. Code: ${code}, Reason: ${reason}`);
    process.exit(1);
  }
});
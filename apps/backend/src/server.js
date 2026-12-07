// apps/backend/src/server.js
import { WebSocketServer } from 'ws';
import http from 'node:http';

const PORT = process.env.PORT || 8080;

const httpServer = http.createServer((req, res) => {
  // Add CORS headers so the frontend can talk to us
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }));
    return;
  }
  
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server: httpServer });

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  console.log(`[WS] Client connected from ${clientIp}`);
  console.log(`[WS] ReadyState: ${ws.readyState} (1 = OPEN)`);

  // Small delay so client's message handler is attached
  setTimeout(() => {
    if (ws.readyState === 1) {
      const payload = JSON.stringify({
        type: 'hello',
        message: 'hello from qprint-zero backend',
        serverTime: new Date().toISOString(),
      });
      ws.send(payload);
      console.log(`[WS] Sent: ${payload}`);
    } else {
      console.log(`[WS] Cannot send — socket not open (state: ${ws.readyState})`);
    }
  }, 100);

  ws.on('message', (data) => {
    console.log(`[WS] Received from client: ${data.toString()}`);
    ws.send(JSON.stringify({
      type: 'echo',
      received: data.toString(),
      serverTime: new Date().toISOString(),
    }));
  });

  ws.on('close', () => {
    console.log(`[WS] Client disconnected (${clientIp})`);
  });

  ws.on('error', (err) => {
    console.error(`[WS] Error from ${clientIp}:`, err.message);
  });
});

httpServer.listen(PORT, () => {
  console.log(`[HTTP] Server listening on port ${PORT}`);
  console.log(`[WS]   WebSocket endpoint available at ws://localhost:${PORT}`);
});

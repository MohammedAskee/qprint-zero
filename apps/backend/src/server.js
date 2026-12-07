// apps/backend/src/server.js
import { WebSocketServer } from 'ws';
import http from 'node:http';
import { createClient } from '@supabase/supabase-js';
import Busboy from 'busboy';
import crypto from 'node:crypto';

const PORT = process.env.PORT || 8080;

// Supabase Setup
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment variables.");
}

const supabase = createClient(supabaseUrl, supabaseKey);

const httpServer = http.createServer(async (req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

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

  if (req.url === '/api/upload' && req.method === 'POST') {
    try {
      const bb = Busboy({ headers: req.headers });
      let fileBuffer = null;
      let mimeType = 'application/octet-stream';
      let fileExt = 'jpg';

      bb.on('file', (name, file, info) => {
        mimeType = info.mimeType;
        fileExt = info.filename.split('.').pop() || 'jpg';
        const chunks = [];
        file.on('data', (data) => chunks.push(data));
        file.on('end', () => {
          fileBuffer = Buffer.concat(chunks);
        });
      });

      bb.on('close', async () => {
        if (!fileBuffer) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'No file uploaded' }));
          return;
        }

        const jobId = crypto.randomUUID();
        const fileName = `${jobId}.${fileExt}`;

        // 1. Upload to private Supabase Storage
        const { data, error } = await supabase.storage
          .from('documents')
          .upload(fileName, fileBuffer, {
            contentType: mimeType,
            upsert: false,
          });

        if (error) {
          console.error('Supabase upload error:', error);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Failed to upload file to storage' }));
          return;
        }

        // 2. Generate a Signed URL (Valid for 15 minutes)
        const { data: urlData, error: urlError } = await supabase.storage
          .from('documents')
          .createSignedUrl(fileName, 60 * 15); // 15 minutes

        if (urlError) {
          console.error('Supabase signed URL error:', urlError);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Failed to generate secure link' }));
          return;
        }

        // 3. Return success
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'success',
          jobId,
          fileUrl: urlData.signedUrl,
        }));
      });

      req.pipe(bb);
    } catch (err) {
      console.error(err);
      res.writeHead(500);
      res.end(JSON.stringify({ error: 'Server error' }));
    }
    return;
  }

  res.writeHead(404);
  res.end();
});

// WebSocket Server
const wss = new WebSocketServer({ server: httpServer });

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress;
  console.log(`[WS] Client connected from ${clientIp}`);

  setTimeout(() => {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'hello', message: 'connected' }));
    }
  }, 100);

  ws.on('close', () => console.log(`[WS] Client disconnected`));
  ws.on('error', (err) => console.error(`[WS] Error:`, err.message));
});

httpServer.listen(PORT, () => {
  console.log(`[HTTP] Server listening on port ${PORT}`);
});
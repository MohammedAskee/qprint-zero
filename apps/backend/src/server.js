// apps/backend/src/server.js
import { WebSocketServer } from 'ws';
import http from 'node:http';
import { createClient } from '@supabase/supabase-js';
import Busboy from 'busboy';
import crypto from 'node:crypto';

const PORT = process.env.PORT || 8080;

// Supabase Setup
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in environment variables.");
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
      let originalFilename = 'file.pdf'; // fallback

      bb.on('file', (name, file, info) => {
        originalFilename = info.filename || 'file.pdf';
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

        // Ensure we have a valid extension, default to pdf
        let ext = originalFilename.split('.').pop()?.toLowerCase() || 'pdf';
        if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
          ext = 'pdf'; // Fallback for safety
        }

        const fileName = `${jobId}.${ext}`;

        // Bulletproof MIME type detection
        let mimeType = 'application/pdf';
        if (ext === 'jpg' || ext === 'jpeg') mimeType = 'image/jpeg';
        else if (ext === 'png') mimeType = 'image/png';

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
          // Expose the exact Supabase error for debugging
          res.end(JSON.stringify({
            error: 'Failed to upload file to storage',
            details: error.message || error
          }));
          return;
        }

        // 2. Generate a Signed URL (Valid for 15 minutes)
        const { data: urlData, error: urlError } = await supabase.storage
          .from('documents')
          .createSignedUrl(fileName, 60 * 15);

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
      res.end(JSON.stringify({ error: 'Server error', details: err.message }));
    }
    return;
  }

  // 1. Get Price (POST /api/jobs/price)
  if (req.url === '/api/jobs/price' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        const { paperSize, colorMode, copies, duplex, pageCount, colorPageCount } = JSON.parse(body);

        const pages = Number.isInteger(pageCount) && pageCount > 0 ? pageCount : 1;
        const colorPages = Number.isInteger(colorPageCount) && colorPageCount > 0 ? colorPageCount : 0;
        const c = Number.isInteger(copies) && copies > 0 ? copies : 1;

        if (colorPages > pages) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'colorPageCount cannot exceed pageCount' }));
          return;
        }

        let pricePerCopy = 0;

        if (colorMode === 'BW' && colorPages === 0) {
          // B&W only
          if (duplex) {
            const sheets = Math.ceil(pages / 2);
            pricePerCopy = sheets * 15;
          } else {
            pricePerCopy = pages * 10;
          }
        } else {
          // Color pages force single-sided
          const bwPages = pages - colorPages;
          pricePerCopy = (colorPages * 30) + (bwPages * 10);
        }

        const price = pricePerCopy * c;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ price, currency: 'LKR' }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  // 2. Confirm Job (POST /api/jobs/confirm)
  if (req.url === '/api/jobs/confirm' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        const { jobId, paperSize, colorMode, copies, duplex, price } = JSON.parse(body);

        console.log(`[JOB CONFIRMED] Job ID: ${jobId}, Price: Rs. ${price}/-`);

        // TODO Week 3: Save to Postgres and push to WebSocket Agent queue

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'confirmed', jobId }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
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
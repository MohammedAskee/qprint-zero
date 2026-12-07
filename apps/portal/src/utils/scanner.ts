// apps/portal/src/utils/scanner.ts

export type Point = { x: number; y: number };
export type Corners = [Point, Point, Point, Point];
export type PrintMode = "original" | "clean" | "bw";

export const DEFAULT_CORNERS: Corners = [
  { x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.9 }, { x: 0.1, y: 0.9 }
];

export async function detectCorners(imageFile: File): Promise<Corners> {
  // ... (Keep the existing detectCorners logic exactly as it is)
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(imageFile);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 400;
      const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
      const w = Math.floor(img.width * scale);
      const h = Math.floor(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return resolve(DEFAULT_CORNERS);
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      let minX = w, maxX = 0, minY = h, maxY = 0, edgesFound = 0;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          const gray = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
          if (gray < 128) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            edgesFound++;
          }
        }
      }
      if (edgesFound > (w * h) * 0.01 && (maxX - minX) > w * 0.4) {
        resolve([{ x: minX / w, y: minY / h }, { x: maxX / w, y: minY / h }, { x: maxX / w, y: maxY / h }, { x: minX / w, y: maxY / h }]);
      } else { resolve(DEFAULT_CORNERS); }
    };
    img.onerror = () => resolve(DEFAULT_CORNERS);
    img.src = url;
  });
}

export async function extractDocument(imageFile: File, corners: Corners, mode: PrintMode = "bw"): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(imageFile);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxRes = 2400; // Increased to near A4 300DPI
      const scale = Math.min(maxRes / img.width, maxRes / img.height, 1);
      
      const srcCanvas = document.createElement("canvas");
      srcCanvas.width = img.width * scale; srcCanvas.height = img.height * scale;
      const srcCtx = srcCanvas.getContext("2d");
      if (!srcCtx) return reject("No 2d context");
      srcCtx.drawImage(img, 0, 0, srcCanvas.width, srcCanvas.height);

      const p0 = { x: corners[0].x * srcCanvas.width, y: corners[0].y * srcCanvas.height };
      const p1 = { x: corners[1].x * srcCanvas.width, y: corners[1].y * srcCanvas.height };
      const p2 = { x: corners[2].x * srcCanvas.width, y: corners[2].y * srcCanvas.height };
      const p3 = { x: corners[3].x * srcCanvas.width, y: corners[3].y * srcCanvas.height };

      const width = Math.max(Math.hypot(p1.x - p0.x, p1.y - p0.y), Math.hypot(p2.x - p3.x, p2.y - p3.y));
      const height = Math.max(Math.hypot(p3.x - p0.x, p3.y - p0.y), Math.hypot(p2.x - p1.x, p2.y - p1.y));

      const outCanvas = document.createElement("canvas");
      outCanvas.width = Math.max(1, Math.floor(width)); outCanvas.height = Math.max(1, Math.floor(height));
      const outCtx = outCanvas.getContext("2d");
      if (!outCtx) return reject("No 2d context");

      // Draw perspective (keep existing triangle slicing function)
      drawPerspective(outCtx, srcCanvas, [p0, p1, p2, p3], outCanvas.width, outCanvas.height);

      // Apply Image Processing based on Mode
      if (mode !== "original") {
        const outData = outCtx.getImageData(0, 0, outCanvas.width, outCanvas.height);
        const d = outData.data;
        const w = outCanvas.width;
        const h = outCanvas.height;

        // 1. Calculate Integral Image for Adaptive Thresholding
        const integral = new Float64Array(w * h);
        for (let y = 0; y < h; y++) {
          let sum = 0;
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const gray = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
            sum += gray;
            if (x === 0) integral[y * w + x] = sum;
            else if (y === 0) integral[y * w + x] = integral[x - 1] + sum;
            else integral[y * w + x] = integral[(y - 1) * w + x] + sum;
          }
        }

        // 2. Apply Mode
        const s = Math.floor(w / 16); // Window size
        const t = 0.15; // Threshold

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const gray = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;

            if (mode === "clean") {
              // Clean Mode: Stretch whites, keep colors
              if (gray > 175) {
                d[i] = 255; d[i+1] = 255; d[i+2] = 255;
              } else {
                // Simple contrast boost
                d[i] = Math.min(255, d[i] * 1.2);
                d[i+1] = Math.min(255, d[i+1] * 1.2);
                d[i+2] = Math.min(255, d[i+2] * 1.2);
              }
            } else if (mode === "bw") {
              // Bradley's Adaptive Thresholding
              const x1 = Math.max(0, x - s), y1 = Math.max(0, y - s);
              const x2 = Math.min(w - 1, x + s), y2 = Math.min(h - 1, y + s);
              const count = (x2 - x1) * (y2 - y1);
              
              let sum = integral[y2 * w + x2];
              if (x1 > 0) sum -= integral[y2 * w + (x1 - 1)];
              if (y1 > 0) sum -= integral[(y1 - 1) * w + x2];
              if (x1 > 0 && y1 > 0) sum += integral[(y1 - 1) * w + (x1 - 1)];

              const mean = sum / count;
              const val = (gray > mean * (1 - t)) ? 255 : 0;
              d[i] = d[i+1] = d[i+2] = val;
            }
          }
        }
        outCtx.putImageData(outData, 0, 0);
      }

      outCanvas.toBlob((blob) => {
        if (!blob) return reject("Blob creation failed");
        const newFile = new File([blob], `scanned_${imageFile.name.replace(/\.[^/.]+$/, "")}.jpg`, { type: "image/jpeg" });
        resolve(newFile);
      }, "image/jpeg", 0.88);
    };
    img.onerror = reject;
    img.src = url;
  });
}

function drawPerspective(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, corners: Point[], w: number, h: number) {
  const [p0, p1, p2, p3] = corners;
  ctx.save(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.clip();
  ctx.save(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w / 2, h / 2); ctx.closePath(); ctx.clip(); ctx.drawImage(src, p0.x, p0.y, p1.x - p0.x, p1.y - p0.y, 0, 0, w / 2, h / 2); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w, h); ctx.lineTo(w / 2, h / 2); ctx.closePath(); ctx.clip(); ctx.drawImage(src, p1.x, p1.y, p2.x - p1.x, p2.y - p1.y, w / 2, 0, w / 2, h / 2); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.moveTo(w, h); ctx.lineTo(0, h); ctx.lineTo(w / 2, h / 2); ctx.closePath(); ctx.clip(); ctx.drawImage(src, p2.x, p2.y, p3.x - p2.x, p3.y - p2.y, w / 2, h / 2, w / 2, h / 2); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, 0); ctx.lineTo(w / 2, h / 2); ctx.closePath(); ctx.clip(); ctx.drawImage(src, p3.x, p3.y, p0.x - p3.x, p0.y - p3.y, 0, h / 2, w / 2, h / 2); ctx.restore();
  ctx.restore();
}
// apps/portal/src/utils/scanner.ts
export type Point = { x: number; y: number };
export type Corners = [Point, Point, Point, Point];
export type EnhanceMode = "none" | "bright" | "document";
export type CompositeMode = "id-card" | "passport" | "collage";

export const DEFAULT_CORNERS: Corners = [
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
];

export async function detectCorners(imageFile: File): Promise<Corners> {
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
        resolve([
          { x: minX / w, y: minY / h },
          { x: maxX / w, y: minY / h },
          { x: maxX / w, y: maxY / h },
          { x: minX / w, y: maxY / h }
        ]);
      } else { resolve(DEFAULT_CORNERS); }
    };
    img.onerror = () => resolve(DEFAULT_CORNERS);
    img.src = url;
  });
}

export async function extractToRectangle(
  imageFile: File,
  corners: Corners,
  mode: EnhanceMode = "document",
  forceAspectRatio?: number
): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(imageFile);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxRes = 2400;
      const scale = Math.min(maxRes / img.width, maxRes / img.height, 1);

      const srcCanvas = document.createElement("canvas");
      srcCanvas.width = img.width * scale;
      srcCanvas.height = img.height * scale;
      const srcCtx = srcCanvas.getContext("2d");
      if (!srcCtx) return reject("No 2d context");
      srcCtx.drawImage(img, 0, 0, srcCanvas.width, srcCanvas.height);

      const p0 = { x: corners[0].x * srcCanvas.width, y: corners[0].y * srcCanvas.height };
      const p1 = { x: corners[1].x * srcCanvas.width, y: corners[1].y * srcCanvas.height };
      const p2 = { x: corners[2].x * srcCanvas.width, y: corners[2].y * srcCanvas.height };
      const p3 = { x: corners[3].x * srcCanvas.width, y: corners[3].y * srcCanvas.height };

      let width, height;
      if (forceAspectRatio) {
        const maxEdge = Math.max(
          Math.hypot(p1.x - p0.x, p1.y - p0.y),
          Math.hypot(p2.x - p1.x, p2.y - p1.y),
          Math.hypot(p2.x - p3.x, p2.y - p3.y),
          Math.hypot(p3.x - p0.x, p3.y - p0.y)
        );
        width = maxEdge;
        height = maxEdge / forceAspectRatio;
      } else {
        const minX = Math.min(p0.x, p1.x, p2.x, p3.x);
        const maxX = Math.max(p0.x, p1.x, p2.x, p3.x);
        const minY = Math.min(p0.y, p1.y, p2.y, p3.y);
        const maxY = Math.max(p0.y, p1.y, p2.y, p3.y);
        width = maxX - minX;
        height = maxY - minY;
      }

      const outCanvas = document.createElement("canvas");
      outCanvas.width = Math.max(1, Math.floor(width));
      outCanvas.height = Math.max(1, Math.floor(height));
      const outCtx = outCanvas.getContext("2d");
      if (!outCtx) return reject("No 2d context");

      drawPerspective(outCtx, srcCanvas, [p0, p1, p2, p3], outCanvas.width, outCanvas.height);

      if (mode !== "none") {
        const outData = outCtx.getImageData(0, 0, outCanvas.width, outCanvas.height);
        const d = outData.data;
        const w = outCanvas.width;
        const h = outCanvas.height;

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
        // const s = Math.floor(w / 16);
        // const t = 0.15;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const gray = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
            if (mode === "bright") {
              if (gray > 175) { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; }
              else { d[i] = Math.min(255, d[i] * 1.2); d[i + 1] = Math.min(255, d[i + 1] * 1.2); d[i + 2] = Math.min(255, d[i + 2] * 1.2); }
            } else if (mode === "document") {
              // const x1 = Math.max(0, x - s), y1 = Math.max(0, y - s);
              // const x2 = Math.min(w - 1, x + s), y2 = Math.min(h - 1, y + s);
              // const count = (x2 - x1) * (y2 - y1);
              // let sum = integral[y2 * w + x2];
              // if (x1 > 0) sum -= integral[y2 * w + (x1 - 1)];
              // if (y1 > 0) sum -= integral[(y1 - 1) * w + x2];
              // if (x1 > 0 && y1 > 0) sum += integral[(y1 - 1) * w + (x1 - 1)];
              // const mean = sum / count;
              // const val = (gray > mean * (1 - t)) ? 255 : 0;
              d[i] = d[i + 1] = d[i + 2] = gray;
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

export async function extractAndPlaceOnA4(
  imageFile: File,
  corners: Corners,
  mode: EnhanceMode = "document"
): Promise<File> {
  const extracted = await extractToRectangle(imageFile, corners, mode);

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(extracted);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const a4Canvas = document.createElement("canvas");
      a4Canvas.width = 2480;
      a4Canvas.height = 3508;
      const ctx = a4Canvas.getContext("2d");
      if (!ctx) return reject("No 2d context");

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, a4Canvas.width, a4Canvas.height);

      let drawWidth = img.width;
      let drawHeight = img.height;

      if (drawWidth > a4Canvas.width || drawHeight > a4Canvas.height) {
        const scaleW = a4Canvas.width / drawWidth;
        const scaleH = a4Canvas.height / drawHeight;
        const scale = Math.min(scaleW, scaleH);
        drawWidth *= scale;
        drawHeight *= scale;
      }

      ctx.drawImage(img, 0, 0, drawWidth, drawHeight);

      a4Canvas.toBlob((blob) => {
        if (!blob) return reject("Blob creation failed");
        resolve(new File([blob], `a4_print_${Date.now()}.jpg`, { type: "image/jpeg" }));
      }, "image/jpeg", 0.9);
    };
    img.onerror = reject;
    img.src = url;
  });
}

export async function generateComposite(
  files: File[],
  mode: CompositeMode,
  options: {
    colorMode: string;
    imagesPerPage?: number;
    passportCount?: number;
    orientation?: "portrait" | "landscape";
    rotations?: number[];
    marginInches?: number;
  }
): Promise<File> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = 2480;
    canvas.height = 3508;

    if (options.orientation === "landscape") {
      canvas.width = 3508;
      canvas.height = 2480;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return reject("No 2d context");

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const marginPx = (options.marginInches || 0) * 300;

    if (options.colorMode === "GRAYSCALE") {
      ctx.filter = "grayscale(100%) contrast(120%)";
    }

    const loadImg = (file: File): Promise<HTMLImageElement> => {
      return new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = rej;
        img.src = URL.createObjectURL(file);
      });
    };

    const drawRotatedImage = (img: HTMLImageElement, x: number, y: number, w: number, h: number, rotation: number) => {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      if (rotation === 90 || rotation === 270) {
        ctx.drawImage(img, -h / 2, -w / 2, h, w);
      } else {
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
    };

    const drawImages = async () => {
      try {
        if (mode === "id-card" && files.length >= 1) {
          const cardW = 1000;
          const cardH = Math.round(cardW / 1.586);
          const startX = (canvas.width - (cardW * 2 + 100)) / 2;
          const startY = 300;

          for (let i = 0; i < Math.min(files.length, 2); i++) {
            const img = await loadImg(files[i]);
            ctx.drawImage(img, startX + (i * (cardW + 100)), startY, cardW, cardH);
            ctx.strokeStyle = "#ccc"; ctx.strokeRect(startX + (i * (cardW + 100)), startY, cardW, cardH);
          }
        }
        else if (mode === "passport" && files.length > 0) {
          const count = options.passportCount || 10;
          const cols = 5;
          const rows = Math.ceil(count / cols);
          const img = await loadImg(files[0]);
          const photoW = 413;
          const photoH = 531;
          const margin = 150;
          const availableW = canvas.width - (margin * 2);
          const availableH = canvas.height - (margin * 2);
          const gapX = (availableW - (cols * photoW)) / (cols - 1);
          const gapY = (availableH - (rows * photoH)) / (rows - 1);

          for (let i = 0; i < count; i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = margin + (col * photoW) + (col * gapX);
            const y = margin + (row * photoH) + (row * gapY);
            ctx.drawImage(img, x, y, photoW, photoH);
            ctx.strokeStyle = "#d1d5db"; ctx.setLineDash([10, 10]);
            ctx.strokeRect(x, y, photoW, photoH);
            ctx.setLineDash([]);
          }
        }
        else if (mode === "collage") {
          const perPage = options.imagesPerPage || 4;
          const isLandscape = options.orientation === "landscape";

          let cols = 2;
          let rows = 2;

          if (isLandscape) {
            if (perPage === 2) { cols = 2; rows = 1; }
            else if (perPage === 4) { cols = 2; rows = 2; }
            else if (perPage === 6) { cols = 3; rows = 2; }
            else if (perPage === 8) { cols = 4; rows = 2; }
            else if (perPage === 9) { cols = 3; rows = 3; }
          } else {
            if (perPage === 2) { cols = 1; rows = 2; }
            else if (perPage === 4) { cols = 2; rows = 2; }
            else if (perPage === 6) { cols = 2; rows = 3; }
            else if (perPage === 8) { cols = 2; rows = 4; }
            else if (perPage === 9) { cols = 3; rows = 3; }
          }

          const availableW = canvas.width - (marginPx * 2);
          const availableH = canvas.height - (marginPx * 2);
          const tileW = availableW / cols;
          const tileH = availableH / rows;

          ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 2;
          for (let c = 1; c < cols; c++) {
            ctx.beginPath(); ctx.moveTo(marginPx + c * tileW, marginPx); ctx.lineTo(marginPx + c * tileW, canvas.height - marginPx); ctx.stroke();
          }
          for (let r = 1; r < rows; r++) {
            ctx.beginPath(); ctx.moveTo(marginPx, marginPx + r * tileH); ctx.lineTo(canvas.width - marginPx, marginPx + r * tileH); ctx.stroke();
          }

          for (let i = 0; i < Math.min(files.length, perPage); i++) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = marginPx + col * tileW;
            const y = marginPx + row * tileH;
            const rotation = options.rotations?.[i] || 0;
            const img = await loadImg(files[i]);
            drawRotatedImage(img, x, y, tileW, tileH, rotation);
          }
        }

        canvas.toBlob((blob) => {
          if (!blob) return reject("Blob failed");
          resolve(new File([blob], `print_composite_${Date.now()}.jpg`, { type: "image/jpeg" }));
        }, "image/jpeg", 0.9);
      } catch (err) { reject(err); }
    };
    drawImages();
  });
}

function getPerspectiveTransform(src: Point[], dst: Point[]): number[] {
  const A: number[][] = [];
  const B: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    B.push(v);
  }
  const h = solve(A, B);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

function solve(A: number[][], B: number[]): number[] {
  const n = B.length;
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k;
    }
    [A[i], A[maxRow]] = [A[maxRow], A[i]];
    [B[i], B[maxRow]] = [B[maxRow], B[i]];
    for (let k = i + 1; k < n; k++) {
      const c = -A[k][i] / A[i][i];
      for (let j = i; j < n; j++) {
        if (i === j) A[k][j] = 0;
        else A[k][j] += c * A[i][j];
      }
      B[k] += c * B[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    x[i] = B[i] / A[i][i];
    for (let k = i - 1; k >= 0; k--) {
      B[k] -= A[k][i] * x[i];
    }
  }
  return x;
}

function applyMatrix(m: number[], x: number, y: number): [number, number] {
  const w = m[6] * x + m[7] * y + m[8];
  const sx = (m[0] * x + m[1] * y + m[2]) / w;
  const sy = (m[3] * x + m[4] * y + m[5]) / w;
  return [sx, sy];
}

function drawPerspective(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, corners: Point[], w: number, h: number) {
  const [p0, p1, p2, p3] = corners;
  const matrix = getPerspectiveTransform(
    [p0, p1, p2, p3],
    [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]
  );
  const srcData = src.getContext("2d")!.getImageData(0, 0, src.width, src.height).data;
  const imgData = ctx.createImageData(w, h);
  const outData = imgData.data;
  const sw = src.width;
  const sh = src.height;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [sx, sy] = applyMatrix(matrix, x, y);
      const sxi = Math.round(sx);
      const syi = Math.round(sy);
      const outIdx = (y * w + x) * 4;
      if (sxi >= 0 && sxi < sw && syi >= 0 && syi < sh) {
        const srcIdx = (syi * sw + sxi) * 4;
        outData[outIdx] = srcData[srcIdx];
        outData[outIdx + 1] = srcData[srcIdx + 1];
        outData[outIdx + 2] = srcData[srcIdx + 2];
        outData[outIdx + 3] = 255;
      } else {
        outData[outIdx] = 255;
        outData[outIdx + 1] = 255;
        outData[outIdx + 2] = 255;
        outData[outIdx + 3] = 255;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}


// Declare the global window interface to include jscanify
declare global {
  interface Window {
    jscanify: new () => {
      extractPaper: (image: HTMLCanvasElement, width: number, height: number) => HTMLCanvasElement;
    };
  }
}

export async function extractDocumentWithJscanify(
  imageFile: File,
  mode: "original" | "grayscale"
): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(imageFile);
    img.onload = async () => {
      URL.revokeObjectURL(url);
      
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject("No 2d context");
      ctx.drawImage(img, 0, 0);

      try {
        // 1. Load jscanify from CDN if not already loaded
        if (!(window as any).jscanify) {
          await loadScript("https://cdn.jsdelivr.net/npm/jscanify@1.4.3/dist/jscanify.min.js");
        }

        // 2. Initialize the library
        const Jscanify = (window as any).jscanify;
        const scanner = new Jscanify();
        
        // 3. Extract and rectify to A4 size (2480 x 3508 @ 300 DPI)
        const resultCanvas = scanner.extractPaper(canvas, 2480, 3508);
        
        if (mode === "grayscale") {
          const resultCtx = resultCanvas.getContext("2d");
          if (resultCtx) {
            const imageData = resultCtx.getImageData(0, 0, resultCanvas.width, resultCanvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
              const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
              data[i] = gray;
              data[i + 1] = gray;
              data[i + 2] = gray;
            }
            resultCtx.putImageData(imageData, 0, 0);
          }
        }

        resultCanvas.toBlob((blob) => {
          if (!blob) return reject("Blob creation failed");
          resolve(new File([blob], `scanned_${Date.now()}.jpg`, { type: "image/jpeg" }));
        }, "image/jpeg", 0.9);
      } catch (err) {
        console.error("jscanify error:", err);
        reject("Failed to process document with jscanify.");
      }
    };
    img.onerror = reject;
    img.src = url;
  });
}

// Helper function to load scripts dynamically
function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });
}
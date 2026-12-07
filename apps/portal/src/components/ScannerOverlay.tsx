// apps/portal/src/components/ScannerOverlay.tsx
"use client";

import { useRef, useState, useEffect } from "react";
import { Corners } from "../utils/scanner";

interface Props {
  imageUrl: string;
  corners: Corners;
  onCornersChange: (c: Corners) => void;
}

export default function ScannerOverlay({ imageUrl, corners, onCornersChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [touchPos, setTouchPos] = useState({ x: 0, y: 0, screenX: 0, screenY: 0 });
  const [imageBounds, setImageBounds] = useState({ width: 0, height: 0, aspectRatio: 1 });

  // Load image to get its natural aspect ratio
  useEffect(() => {
    const img = new Image();
    img.src = imageUrl;
    img.onload = () => {
      setImageBounds({
        width: img.naturalWidth,
        height: img.naturalHeight,
        aspectRatio: img.naturalWidth / img.naturalHeight
      });
    };
  }, [imageUrl]);

  const handlePointerDown = (e: React.PointerEvent, index: number) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDraggingIndex(index);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggingIndex === null || !containerRef.current || imageBounds.width === 0) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    // Allow dragging 20px OUTSIDE the image bounds so edge corners are reachable
    const padding = 20;
    const minX = -padding;
    const maxX = rect.width + padding;
    const minY = -padding;
    const maxY = rect.height + padding;

    const clampedX = Math.max(minX, Math.min(maxX, localX));
    const clampedY = Math.max(minY, Math.min(maxY, localY));

    // Normalize to 0-1 relative to the exact image container
    const normX = clampedX / rect.width;
    const normY = clampedY / rect.height;

    // Loupe safety (Keep loupe inside the container visually)
    const loupeSize = 120;
    const safeLeft = Math.max(0, Math.min(rect.width - loupeSize, localX - loupeSize / 2));
    const safeTop = Math.max(0, Math.min(rect.height - loupeSize, localY - loupeSize - 20));

    setTouchPos({ 
      x: clampedX, 
      y: clampedY, 
      screenX: safeLeft, 
      screenY: safeTop 
    });

    const newCorners = [...corners] as Corners;
    newCorners[draggingIndex] = { x: normX, y: normY };
    onCornersChange(newCorners);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (draggingIndex !== null) {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      setDraggingIndex(null);
    }
  };

  // Draw Loupe
  useEffect(() => {
    if (draggingIndex === null || !canvasRef.current || !containerRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.src = imageUrl;
    
    img.onload = () => {
      const rect = containerRef.current!.getBoundingClientRect();
      // Clamp normalized coords to 0-1 for the image drawing
      const normX = Math.max(0, Math.min(1, touchPos.x / rect.width));
      const normY = Math.max(0, Math.min(1, touchPos.y / rect.height));
      
      const zoomLevel = 3; 
      const loupeSize = 120;
      const sourceSize = loupeSize / zoomLevel;
      
      ctx.clearRect(0, 0, loupeSize, loupeSize);
      ctx.beginPath();
      ctx.arc(loupeSize/2, loupeSize/2, loupeSize/2, 0, Math.PI * 2);
      ctx.clip();
      
      ctx.drawImage(
        img,
        (normX * img.width) - (sourceSize / 2), 
        (normY * img.height) - (sourceSize / 2),
        sourceSize, sourceSize,
        0, 0, loupeSize, loupeSize
      );

      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(loupeSize/2 - 8, loupeSize/2); ctx.lineTo(loupeSize/2 + 8, loupeSize/2);
      ctx.moveTo(loupeSize/2, loupeSize/2 - 8); ctx.lineTo(loupeSize/2, loupeSize/2 + 8);
      ctx.stroke();
    };
  }, [draggingIndex, touchPos, imageUrl]);

  return (
    // Outer container to hold the image + padding for handles
    <div className="relative w-full max-w-sm mx-auto flex items-center justify-center bg-gray-200 rounded-lg overflow-hidden p-4">
      
      {/* Inner image wrapper that EXACTLY matches the image aspect ratio */}
      <div 
        ref={containerRef}
        className="relative touch-none select-none shadow-sm"
        style={{ 
          aspectRatio: imageBounds.aspectRatio,
          width: '100%', // Fill max width, height auto-adjusts via aspect-ratio
          maxHeight: '60vh' // Prevent extremely tall images from breaking layout
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img 
          src={imageUrl} 
          alt="To scan" 
          className="w-full h-full object-fill pointer-events-none rounded-sm" 
          draggable={false} 
        />
        
        {/* SVG Overlay */}
        <svg 
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 100 100" 
          preserveAspectRatio="none"
        >
          <polygon 
            points={corners.map((c) => `${c.x * 100},${c.y * 100}`).join(" ")} 
            fill="rgba(34, 197, 94, 0.2)" 
            stroke="#22c55e" 
            strokeWidth="0.5" 
            vectorEffect="non-scaling-stroke" 
          />
        </svg>

        {/* Handles */}
        {corners.map((point, index) => (
          <div
            key={index}
            onPointerDown={(e) => handlePointerDown(e, index)}
            className="absolute w-8 h-8 -ml-4 -mt-4 bg-white/50 border-4 border-green-500 rounded-full cursor-grab active:cursor-grabbing pointer-events-auto shadow-md touch-none flex items-center justify-center backdrop-blur-sm z-10"
            style={{ 
              left: `${point.x * 100}%`,
              top: `${point.y * 100}%`,
            }}
          >
            <div className="w-2 h-2 bg-green-500 rounded-full" />
          </div>
        ))}

        {/* Zoom Loupe */}
        {draggingIndex !== null && (
          <div 
            className="absolute pointer-events-none z-50 overflow-hidden rounded-full border-4 border-white shadow-2xl"
            style={{ 
              width: 120, 
              height: 120, 
              left: touchPos.screenX,
              top: touchPos.screenY,
            }}
          >
            <canvas ref={canvasRef} width={120} height={120} className="bg-white" />
          </div>
        )}
      </div>
    </div>
  );
}
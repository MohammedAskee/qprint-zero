"use client";

import { useState, useEffect } from "react";
import { UploadCloud, FileText, CheckCircle2, ChevronRight, ScanLine, RotateCcw, Image as ImageIcon, Sun, Contrast } from "lucide-react";
import ScannerOverlay from "../components/ScannerOverlay";
import { detectCorners, extractDocument, Corners, DEFAULT_CORNERS, PrintMode } from "../utils/scanner";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [showScanner, setShowScanner] = useState(false);
  const [corners, setCorners] = useState<Corners>(DEFAULT_CORNERS);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [printMode, setPrintMode] = useState<PrintMode>("bw");

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!apiUrl) {
      console.warn("NEXT_PUBLIC_API_URL is not set");
      return;
    }
    const controller = new AbortController();
    const checkBackend = async () => {
      try {
        const res = await fetch(`${apiUrl}/health`, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        console.log("Backend Status:", data.status);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error("Backend unreachable:", err);
        }
      }
    };
    checkBackend();
    return () => controller.abort();
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (selected.type === "application/pdf") {
      setFile(selected); setShowScanner(false);
    } else if (selected.type.startsWith("image/")) {
      setFile(selected); setImagePreviewUrl(URL.createObjectURL(selected));
      setShowScanner(true); setIsProcessing(true);
      const detected = await detectCorners(selected);
      setCorners(detected); setIsProcessing(false);
    }
  };

  const handleApplyCrop = async () => {
    if (!file) return;
    setIsProcessing(true);
    try {
      const processedFile = await extractDocument(file, corners, printMode);
      setFile(processedFile);
      setShowScanner(false); setImagePreviewUrl(null);
    } catch (err) {
      console.error(err);
      alert("Failed to process image.");
    } finally { setIsProcessing(false); }
  };

    const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
      const res = await fetch(`${apiUrl}/api/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Upload failed');
      }

      const data = await res.json();
      
      // Store the Job ID and secure URL for the next steps (Formatting & Printing)
      sessionStorage.setItem('currentJobId', data.jobId);
      sessionStorage.setItem('currentFileUrl', data.fileUrl);
      
      console.log("Upload success:", data);
      alert(`Success! File securely uploaded.\nJob ID: ${data.jobId}\nNext step: Format selection!`);
      
    } catch (err: unknown) {
      console.error(err);
      // Safely extract the error message
      const errorMessage = err instanceof Error ? err.message : "An unknown error occurred";
      alert(`Upload Error: ${errorMessage}`);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-blue-600 p-6 text-white text-center">
          <h1 className="text-2xl font-bold">QPrint Zero</h1>
          <p className="text-blue-100 text-sm mt-1">Fast. Secure. Cash only.</p>
        </div>

        <div className="p-6">
          {showScanner ? (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="font-semibold text-gray-800 flex items-center justify-center gap-2">
                  <ScanLine className="w-5 h-5 text-blue-600" /> Align Document
                </h2>
                <p className="text-sm text-gray-500">Drag the corners to fit the paper</p>
              </div>

              {imagePreviewUrl && (
                <ScannerOverlay imageUrl={imagePreviewUrl} corners={corners} onCornersChange={setCorners} />
              )}

              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => setPrintMode("original")} className={`flex flex-col items-center p-2 rounded-xl border-2 transition-all ${printMode === "original" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500"}`}>
                  <ImageIcon className="w-5 h-5 mb-1" />
                  <span className="text-xs font-medium">Original</span>
                </button>
                <button onClick={() => setPrintMode("clean")} className={`flex flex-col items-center p-2 rounded-xl border-2 transition-all ${printMode === "clean" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500"}`}>
                  <Sun className="w-5 h-5 mb-1" />
                  <span className="text-xs font-medium">Clean</span>
                </button>
                <button onClick={() => setPrintMode("bw")} className={`flex flex-col items-center p-2 rounded-xl border-2 transition-all ${printMode === "bw" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500"}`}>
                  <Contrast className="w-5 h-5 mb-1" />
                  <span className="text-xs font-medium">B&W</span>
                </button>
              </div>

              <div className="flex gap-4">
                <button onClick={() => { setShowScanner(false); setFile(null); setImagePreviewUrl(null); }} className="flex-1 py-3 text-gray-600 font-medium rounded-xl border border-gray-300 hover:bg-gray-50">Cancel</button>
                <button onClick={handleApplyCrop} disabled={isProcessing} className="flex-1 py-3 bg-blue-600 text-white font-medium rounded-xl flex items-center justify-center gap-2 disabled:opacity-70 hover:bg-blue-700">
                  {isProcessing ? "Processing..." : "Apply Crop"}
                </button>
              </div>
              <button onClick={() => setCorners(DEFAULT_CORNERS)} className="w-full text-center text-sm text-gray-500 flex items-center justify-center gap-1 mt-2 hover:text-gray-700">
                <RotateCcw className="w-4 h-4" /> Reset Corners
              </button>
            </div>
          ) : !file ? (
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-10 flex flex-col items-center justify-center text-center hover:bg-gray-50 transition-colors relative cursor-pointer">
              <input type="file" accept="image/*,application/pdf" onChange={handleFileChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
              <UploadCloud className="w-12 h-12 text-blue-500 mb-4" />
              <p className="font-semibold text-gray-700">Tap to select document</p>
              <p className="text-sm text-gray-500 mt-1">PDF, JPG, or PNG</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-xl border border-blue-100">
                <div className="bg-white p-2 rounded-lg shadow-sm"><FileText className="w-6 h-6 text-blue-600" /></div>
                <div className="flex-1 overflow-hidden">
                  <p className="font-medium text-gray-900 truncate">{file.name}</p>
                  <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
                <CheckCircle2 className="w-6 h-6 text-green-500" />
              </div>
              <button onClick={handleUpload} disabled={isUploading} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 px-6 rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-70">
                {isUploading ? "Uploading..." : <><span>Continue to Format</span><ChevronRight className="w-5 h-5" /></>}
              </button>
              <button onClick={() => setFile(null)} className="w-full text-center text-sm text-gray-500 hover:text-gray-700">Choose a different file</button>
            </div>
          )}
        </div>
        <div className="bg-gray-50 p-4 text-center border-t border-gray-100"><p className="text-xs text-gray-500">Powered by QPrint Zero</p></div>
      </div>
    </main>
  );
}
"use client";

import { useState, useEffect } from "react";
import { UploadCloud, FileText, CheckCircle2, ChevronRight, ScanLine, RotateCcw, Image as ImageIcon, Sun, Contrast, Minus, Plus, Printer } from "lucide-react";
import ScannerOverlay from "../components/ScannerOverlay";
import { detectCorners, extractDocument, Corners, DEFAULT_CORNERS, PrintMode } from "../utils/scanner";

type Screen = "upload" | "scanner" | "format" | "success";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [screen, setScreen] = useState<Screen>("upload");
  
  // Scanner States
  const [corners, setCorners] = useState<Corners>(DEFAULT_CORNERS);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [printMode, setPrintMode] = useState<PrintMode>("bw");

  // Job & Format States
  const [jobId, setJobId] = useState<string | null>(null);
  const [paperSize, setPaperSize] = useState("A4");
  const [colorMode, setColorMode] = useState("BW");
  const [copies, setCopies] = useState(1);
  const [duplex, setDuplex] = useState(false);
  const [price, setPrice] = useState<number | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!apiUrl) return;
    fetch(`${apiUrl}/health`).then(res => res.json()).then(data => console.log("Backend Status:", data.status)).catch(err => console.error(err));
  }, []);

  // Update price whenever options change
  useEffect(() => {
    if (screen !== "format") return;
    
    const fetchPrice = async () => {
      setIsCalculating(true);
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
        const res = await fetch(`${apiUrl}/api/jobs/price`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paperSize, colorMode, copies, duplex })
        });
        const data = await res.json();
        if (data.price) setPrice(data.price);
      } catch (err) {
        console.error("Failed to get price", err);
      } finally {
        setIsCalculating(false);
      }
    };
    
    fetchPrice();
  }, [screen, paperSize, colorMode, copies, duplex]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (selected.type === "application/pdf") {
      setFile(selected); setScreen("format");
    } else if (selected.type.startsWith("image/")) {
      setFile(selected); setImagePreviewUrl(URL.createObjectURL(selected));
      setScreen("scanner"); setIsProcessing(true);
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
      setScreen("format"); setImagePreviewUrl(null);
    } catch (err) {
      console.error(err); alert("Failed to process image.");
    } finally { setIsProcessing(false); }
  };

  const handleUploadAndConfirm = async () => {
    if (!file) return;
    setIsUploading(true);

    try {
      // 1. Upload the file
      const formData = new FormData();
      formData.append('file', file);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
      
      const uploadRes = await fetch(`${apiUrl}/api/upload`, { method: 'POST', body: formData });
      if (!uploadRes.ok) throw new Error("Upload failed");
      const uploadData = await uploadRes.json();
      
      // 2. Confirm the job
      const confirmRes = await fetch(`${apiUrl}/api/jobs/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: uploadData.jobId,
          paperSize, colorMode, copies, duplex, price
        })
      });
      
      if (!confirmRes.ok) throw new Error("Confirm failed");
      
      setJobId(uploadData.jobId);
      setScreen("success");
    } catch (err: unknown) {
      console.error(err);
      alert(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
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
          {screen === "scanner" && (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="font-semibold text-gray-800 flex items-center justify-center gap-2">
                  <ScanLine className="w-5 h-5 text-blue-600" /> Align Document
                </h2>
              </div>
              {imagePreviewUrl && (
                <ScannerOverlay imageUrl={imagePreviewUrl} corners={corners} onCornersChange={setCorners} />
              )}
              <div className="grid grid-cols-3 gap-2">
                <button onClick={() => setPrintMode("original")} className={`flex flex-col items-center p-2 rounded-xl border-2 ${printMode === "original" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500"}`}><ImageIcon className="w-5 h-5 mb-1" /><span className="text-xs font-medium">Original</span></button>
                <button onClick={() => setPrintMode("clean")} className={`flex flex-col items-center p-2 rounded-xl border-2 ${printMode === "clean" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500"}`}><Sun className="w-5 h-5 mb-1" /><span className="text-xs font-medium">Clean</span></button>
                <button onClick={() => setPrintMode("bw")} className={`flex flex-col items-center p-2 rounded-xl border-2 ${printMode === "bw" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-500"}`}><Contrast className="w-5 h-5 mb-1" /><span className="text-xs font-medium">B&W</span></button>
              </div>
              <div className="flex gap-4">
                <button onClick={() => { setScreen("upload"); setFile(null); setImagePreviewUrl(null); }} className="flex-1 py-3 text-gray-600 font-medium rounded-xl border border-gray-300">Cancel</button>
                <button onClick={handleApplyCrop} disabled={isProcessing} className="flex-1 py-3 bg-blue-600 text-white font-medium rounded-xl disabled:opacity-70">{isProcessing ? "Processing..." : "Apply Crop"}</button>
              </div>
            </div>
          )}

          {screen === "upload" && (
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-10 flex flex-col items-center justify-center text-center relative cursor-pointer">
              <input type="file" accept="image/*,application/pdf" onChange={handleFileChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
              <UploadCloud className="w-12 h-12 text-blue-500 mb-4" />
              <p className="font-semibold text-gray-700">Tap to select document</p>
              <p className="text-sm text-gray-500 mt-1">PDF, JPG, or PNG</p>
            </div>
          )}

          {screen === "format" && (
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-xl border border-blue-100">
                <FileText className="w-8 h-8 text-blue-600" />
                <div className="flex-1 overflow-hidden">
                  <p className="font-medium text-gray-900 truncate">{file?.name || "Document"}</p>
                  <p className="text-xs text-gray-500">{file ? (file.size / 1024 / 1024).toFixed(2) : "0"} MB</p>
                </div>
              </div>

              {/* Paper Size */}
              <div>
                <label className="text-sm font-semibold text-gray-700 mb-2 block">Paper Size</label>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setPaperSize("A4")} className={`py-2 rounded-lg border-2 font-medium ${paperSize === "A4" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600"}`}>A4</button>
                  <button onClick={() => setPaperSize("A3")} className={`py-2 rounded-lg border-2 font-medium ${paperSize === "A3" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600"}`}>A3</button>
                </div>
              </div>

              {/* Color Mode */}
              <div>
                <label className="text-sm font-semibold text-gray-700 mb-2 block">Color</label>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setColorMode("BW")} className={`py-2 rounded-lg border-2 font-medium ${colorMode === "BW" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600"}`}>Black & White</button>
                  <button onClick={() => setColorMode("COLOR")} className={`py-2 rounded-lg border-2 font-medium ${colorMode === "COLOR" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600"}`}>Color</button>
                </div>
              </div>

              {/* Copies & Duplex */}
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-semibold text-gray-700 mb-2 block">Copies</label>
                  <div className="flex items-center gap-3 bg-gray-100 rounded-lg p-1">
                    <button onClick={() => setCopies(Math.max(1, copies - 1))} className="p-1 bg-white rounded shadow-sm"><Minus className="w-4 h-4" /></button>
                    <span className="font-semibold w-6 text-center">{copies}</span>
                    <button onClick={() => setCopies(copies + 1)} className="p-1 bg-white rounded shadow-sm"><Plus className="w-4 h-4" /></button>
                  </div>
                </div>
                <div className="text-right">
                  <label className="text-sm font-semibold text-gray-700 mb-2 block">Double-sided</label>
                  <button onClick={() => setDuplex(!duplex)} className={`px-4 py-2 rounded-lg border-2 font-medium ${duplex ? "border-blue-600 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600"}`}>
                    {duplex ? "Yes" : "No"}
                  </button>
                </div>
              </div>

              {/* Action */}
              <div className="pt-4 border-t border-gray-100">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-gray-600 font-medium">Total Price</span>
                  <span className="text-2xl font-bold text-gray-900">
                    {isCalculating ? "..." : `₹${price || 0}`}
                  </span>
                </div>
                <button onClick={handleUploadAndConfirm} disabled={isUploading || isCalculating} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-70">
                  {isUploading ? "Processing..." : <><Printer className="w-5 h-5" /> Confirm & Print</>}
                </button>
                <button onClick={() => setScreen("upload")} className="w-full text-center text-sm text-gray-500 mt-3">Cancel</button>
              </div>
            </div>
          )}

          {screen === "success" && (
            <div className="text-center space-y-4 py-8">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">Job Confirmed!</h2>
              <p className="text-gray-500">Job ID: {jobId?.slice(0, 8)}</p>
              <p className="text-sm font-medium text-blue-600">Please pay ₹{price} at the counter.</p>
              <button onClick={() => { setScreen("upload"); setFile(null); setPrice(null); setJobId(null); setCopies(1); }} className="mt-6 px-6 py-2 bg-gray-100 rounded-lg font-medium text-gray-700">Print another</button>
            </div>
          )}
        </div>
        
        <div className="bg-gray-50 p-4 text-center border-t border-gray-100">
          <p className="text-xs text-gray-500">Powered by QPrint Zero</p>
        </div>
      </div>
    </main>
  );
}
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useState } from "react";
import { Printer, ChevronLeft } from "lucide-react";
import { generateComposite } from "../../utils/scanner";
import { useRouter } from "next/navigation";
import { submitJob } from "../../utils/submitJob";

export default function IdCardTool({ onBack, language }: { onBack: () => void, language: string }) {
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [colorMode, setColorMode] = useState("BW");
  const [copies, setCopies] = useState(1);
  const [isUploading, setIsUploading] = useState(false);
  const router = useRouter();

  const handlePrint = async () => {
    if (!front) return alert("Please upload the Front side.");
    setIsUploading(true);
    try {
      const composite = await generateComposite([front, back].filter(Boolean) as File[], "id-card", { colorMode });
      const result = await submitJob(composite, {
        paperSize: "A4",
        colorMode,
        copies,
        duplex: false
      });
      localStorage.setItem("lastJob", JSON.stringify(result));
      router.push("/success");
    } catch (err) {
      console.error(err);
      alert("Failed to process job.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full">
      <div className="mb-6">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 font-medium transition-colors"><ChevronLeft className="w-4 h-4" /> Back to tools</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Controls (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">ID Card Copy</h2>
            <p className="text-sm text-slate-500 mt-1">Upload front and back. We will align them perfectly on an A4 sheet.</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <label className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center cursor-pointer hover:bg-slate-50 hover:border-amber-400 transition-all">
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setFront(e.target.files?.[0] || null)} />
                <span className="text-sm font-semibold text-slate-700">{front ? "Change Front" : "Upload Front"}</span>
              </label>
              <label className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center cursor-pointer hover:bg-slate-50 hover:border-amber-400 transition-all">
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setBack(e.target.files?.[0] || null)} />
                <span className="text-sm font-semibold text-slate-700">{back ? "Change Back" : "Upload Back"}</span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100">
              <div className="space-x-2">
                <button onClick={() => setColorMode("BW")} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${colorMode === "BW" ? "bg-slate-900 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>B&W</button>
                <button onClick={() => setColorMode("COLOR")} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${colorMode === "COLOR" ? "bg-slate-900 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Color</button>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => setCopies(Math.max(1, copies - 1))} className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center font-bold hover:bg-slate-200">-</button>
                <span className="font-bold text-sm w-4 text-center">{copies}</span>
                <button onClick={() => setCopies(copies + 1)} className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center font-bold hover:bg-slate-200">+</button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Elevated Preview (5 cols) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full bg-slate-100/50 rounded-2xl p-6 border border-slate-200 flex flex-col items-center">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Live Preview</h3>

            <div className="bg-white shadow-xl w-full max-w-70 aspect-[1/1.414] p-4 flex flex-col items-center relative border border-slate-200 rounded-sm">
              <div className="w-full mt-4 flex gap-2">
                <div className="relative flex-1 aspect-[1.586/1] bg-slate-50 border-2 border-amber-400 rounded-md overflow-hidden shadow-sm">
                  <span className="absolute top-0.5 left-0.5 bg-amber-400 text-white text-[8px] font-bold px-1 rounded">FRONT</span>
                  {front && <img src={URL.createObjectURL(front)} className={`w-full h-full object-cover ${colorMode === "BW" ? "grayscale" : ""}`} alt="Front" />}
                </div>
                <div className="relative flex-1 aspect-[1.586/1] bg-slate-50 border-2 border-amber-400 rounded-md overflow-hidden shadow-sm">
                  <span className="absolute top-0.5 left-0.5 bg-amber-400 text-white text-[8px] font-bold px-1 rounded">BACK</span>
                  {back && <img src={URL.createObjectURL(back)} className={`w-full h-full object-cover ${colorMode === "BW" ? "grayscale" : ""}`} alt="Back" />}
                </div>
              </div>
            </div>

            <p className="text-[11px] font-medium text-slate-500 mt-4 text-center">Standard ID Card (85.6mm × 54mm)</p>
          </div>

          <button onClick={handlePrint} disabled={isUploading} className="w-full max-w-70 mt-6 bg-amber-500 hover:bg-amber-600 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 text-sm transition-all disabled:opacity-70">
            {isUploading ? "Processing..." : <><Printer className="w-4 h-4" /> Continue • ₹{5 * copies}</>}
          </button>
        </div>
      </div>
    </div>
  );
}
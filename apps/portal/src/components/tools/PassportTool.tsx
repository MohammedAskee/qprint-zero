/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useState } from "react";
import { Printer, ChevronLeft } from "lucide-react";
import { generateComposite } from "../../utils/scanner";
import { useRouter } from "next/navigation";
import { submitJob } from "../../utils/submitJob";

export default function PassportTool({ onBack, language }: { onBack: () => void, language: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [count, setCount] = useState(10);
  const router = useRouter();
  const [isUploading, setIsUploading] = useState(false);

  const handlePrint = async () => {
    if (!file) return alert("Please upload an image.");
    setIsUploading(true);
    try {
      const composite = await generateComposite([file], "passport", { colorMode: "COLOR", passportCount: count });
      const result = await submitJob(composite, {
        paperSize: "A4",
        colorMode: "COLOR",
        copies: 1,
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
        <div className="lg:col-span-7 space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Passport Photos</h2>
            <p className="text-sm text-slate-500 mt-1">Standard Sri Lankan passport dimensions (35x45mm) on A4.</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <label className="block border-2 border-dashed border-slate-200 rounded-xl p-8 text-center cursor-pointer hover:bg-slate-50 hover:border-purple-400 transition-all">
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <span className="text-sm font-semibold text-slate-700">{file ? "Change Image" : "Upload Image"}</span>
            </label>

            <div className="space-y-3">
              <label className="text-sm font-bold text-slate-700">Copies per sheet</label>
              <div className="flex flex-wrap gap-2">
                {[5, 10, 15, 20, 25, 30].map(n => (
                  <button key={n} onClick={() => setCount(n)} className={`flex-1 min-w-12 py-2 rounded-lg font-bold text-sm transition-all ${count === n ? "bg-slate-900 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{n}</button>
                ))}
              </div>
              <div className="flex items-center gap-3 pt-2">
                <span className="text-sm font-medium text-slate-600">Custom amount:</span>
                <input
                  type="number"
                  value={count}
                  onChange={(e) => setCount(parseInt(e.target.value) || 1)}
                  className="border border-slate-200 rounded-lg p-1.5 w-20 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-purple-500"
                  min="1"
                  max="30"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full bg-slate-200/50 rounded-2xl p-6 border border-slate-200 flex flex-col items-center">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Live Preview</h3>

            {/* Correct A4 aspect with 12.7mm margin padding */}
            <div className="bg-white shadow-xl w-full max-w-70 aspect-[1/1.414] p-[6.05%] flex flex-col items-start justify-start border border-slate-200 rounded-sm">
              <div
                className="grid grid-cols-5 w-full gap-x-[0.87%] gap-y-[0.14%]"
              // Gap matches the mathematical leftover space from the canvas
              >
                {Array.from({ length: count }).map((_, i) => (
                  <div key={i} className="aspect-35/45 bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden">
                    {file && <img src={URL.createObjectURL(file)} className="w-full h-full object-cover" alt="Passport" />}
                  </div>
                ))}
              </div>
            </div>
            <p className="text-[11px] font-medium text-slate-500 mt-4 text-center">12.7mm margin • 5x6 grid • real 35x45mm photo size</p>
          </div>

          <button onClick={handlePrint} className="w-full max-w-70 mt-6 bg-purple-600 hover:bg-purple-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-purple-600/20 flex items-center justify-center gap-2 text-sm transition-all">
            <Printer className="w-4 h-4" /> Continue • ₹{5}
          </button>
        </div>
      </div>
    </div>
  );
}
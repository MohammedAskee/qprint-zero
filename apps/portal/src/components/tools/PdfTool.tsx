"use client";
import { useState } from "react";
import { Printer, ChevronLeft, FileText, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { submitJob } from "../../utils/submitJob";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function ImageTool({ onBack, language }: { onBack: () => void, language: string }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [colorMode, setColorMode] = useState("BW");
  const [duplex, setDuplex] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles([...files, ...Array.from(e.target.files)]);
    }
  };

  const handleRemove = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
  };

  const handlePrint = async () => {
    if (files.length === 0) return alert("Please upload at least one PDF.");
    setIsUploading(true);
    try {
      const result = await submitJob(files[0], { 
        paperSize: "A4", 
        colorMode, 
        copies: 1, 
        duplex 
      });
      localStorage.setItem("lastJob", JSON.stringify(result));
      router.push("/success");
    } catch (err) {
      console.error(err);
      alert("Failed to process PDF.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full">
      <div className="mb-6">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 font-medium"><ChevronLeft className="w-4 h-4" /> Back</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <h2 className="text-2xl font-bold">Print PDFs</h2>
          
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <label className="block border-2 border-dashed border-slate-200 rounded-xl p-8 text-center cursor-pointer hover:bg-slate-50 hover:border-blue-400 transition-all">
              <input type="file" multiple accept="application/pdf" className="hidden" onChange={handleFiles} />
              <span className="text-sm font-semibold text-slate-700">Upload PDF Files ({files.length})</span>
            </label>

            {files.length > 0 && (
              <div className="space-y-2">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-blue-600" />
                      <span className="text-sm font-medium text-slate-700 truncate max-w-50">{f.name}</span>
                    </div>
                    <button onClick={() => handleRemove(i)} className="p-1 hover:bg-slate-200 rounded">
                      <X className="w-4 h-4 text-slate-500" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-4 pt-4 border-t border-slate-100">
              <div className="flex-1">
                <label className="text-sm font-bold text-slate-700 block mb-2">Color</label>
                <div className="flex gap-2">
                  <button onClick={() => setColorMode("BW")} className={`flex-1 py-2 rounded-lg font-bold text-sm ${colorMode === "BW" ? "bg-slate-900 text-white" : "bg-slate-100"}`}>Grayscale</button>
                  <button onClick={() => setColorMode("COLOR")} className={`flex-1 py-2 rounded-lg font-bold text-sm ${colorMode === "COLOR" ? "bg-slate-900 text-white" : "bg-slate-100"}`}>Color</button>
                </div>
              </div>
              <div className="flex-1">
                <label className="text-sm font-bold text-slate-700 block mb-2">Sides</label>
                <button onClick={() => setDuplex(!duplex)} className={`w-full py-2 rounded-lg font-bold text-sm ${duplex ? "bg-slate-900 text-white" : "bg-slate-100"}`}>
                  {duplex ? "Double-sided" : "Single-sided"}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full bg-slate-200/50 rounded-2xl p-6 border border-slate-200 flex flex-col items-center h-64 justify-center">
             <FileText className="w-16 h-16 text-slate-300 mb-4" />
             <p className="text-sm font-medium text-slate-500 text-center">PDF Preview is not available.<br/>We will print the exact file you uploaded.</p>
          </div>
          <button onClick={handlePrint} disabled={isUploading || files.length === 0} className="w-full max-w-70 mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-lg flex items-center justify-center gap-2 text-sm">
            {isUploading ? "Processing..." : <><Printer className="w-4 h-4" /> Continue • ₹{2 * files.length}</>}
          </button>
        </div>
      </div>
    </div>
  );
}
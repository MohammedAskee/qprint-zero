/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useState } from "react";
import { Printer, ChevronLeft, UploadCloud, RotateCw, X } from "lucide-react";
import { generateComposite } from "../../utils/scanner";
import { submitJob } from "../../utils/submitJob";
import { useRouter } from "next/navigation"; // Add this

export default function CollageTool({ onBack, language }: { onBack: () => void, language: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [rotations, setRotations] = useState<number[]>([]);
  const [perPage, setPerPage] = useState(4);
  const [colorMode, setColorMode] = useState("COLOR");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [margin, setMargin] = useState(0); // Margin in inches
  const router = useRouter();
  const [isUploading, setIsUploading] = useState(false);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = [...files, ...Array.from(e.target.files)];
      setFiles(newFiles);
      setRotations([...rotations, ...new Array(e.target.files.length).fill(0)]);
    }
  };

  const handleRotate = (index: number) => {
    const newRotations = [...rotations];
    newRotations[index] = (newRotations[index] + 90) % 360;
    setRotations(newRotations);
  };

  const handleRemove = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
    setRotations(rotations.filter((_, i) => i !== index));
  };

  const handlePrint = async () => {
    if (files.length === 0) return alert("Please upload images.");
    setIsUploading(true);
    try {
      // Generate the Canvas Composite (Page 1 only for MVP)
      const composite = await generateComposite(files.slice(0, perPage), "collage", {
        colorMode, imagesPerPage: perPage, orientation, rotations, marginInches: margin
      });

      // Submit to backend
      const result = await submitJob(composite, {
        paperSize: orientation === "portrait" ? "A4" : "A4-L",
        colorMode,
        copies: 1, // We will add copies later
        duplex: false
      });

      // Redirect to success screen with data
      localStorage.setItem("lastJob", JSON.stringify(result));
      router.push("/success");
    } catch (err) {
      console.error(err);
      alert("Failed to process job. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const getGridClass = () => {
    const isLandscape = orientation === "landscape";
    if (isLandscape) {
      if (perPage === 2) return "grid-cols-2 grid-rows-1";
      if (perPage === 4) return "grid-cols-2 grid-rows-2";
      if (perPage === 6) return "grid-cols-3 grid-rows-2";
      if (perPage === 8) return "grid-cols-4 grid-rows-2";
      if (perPage === 9) return "grid-cols-3 grid-rows-3";
    } else {
      if (perPage === 2) return "grid-cols-1 grid-rows-2";
      if (perPage === 4) return "grid-cols-2 grid-rows-2";
      if (perPage === 6) return "grid-cols-2 grid-rows-3";
      if (perPage === 8) return "grid-cols-2 grid-rows-4";
      if (perPage === 9) return "grid-cols-3 grid-rows-3";
    }
    return "grid-cols-2 grid-rows-2";
  };

  const totalPages = Math.ceil(files.length / perPage);
  const pages = Array.from({ length: totalPages }, (_, i) => files.slice(i * perPage, (i + 1) * perPage));

  // Calculate CSS padding based on margin (inches) relative to paper width/height
  const cssPadding = orientation === "portrait"
    ? `${(margin / 8.27) * 100}%` // 8.27 inches is A4 width
    : `${(margin / 11.69) * 100}%`; // 11.69 inches is A4 length (landscape width)

  return (
    <div className="max-w-5xl mx-auto w-full">
      <div className="mb-6">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 font-medium transition-colors"><ChevronLeft className="w-4 h-4" /> Back to tools</button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">A4 Photo Collage</h2>
            <p className="text-sm text-slate-500 mt-1">Combine multiple images into a clean grid layout.</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <label className="block border-2 border-dashed border-slate-200 rounded-xl p-6 text-center cursor-pointer hover:bg-slate-50 hover:border-rose-400 transition-all">
              <input type="file" multiple accept="image/*" className="hidden" onChange={handleFiles} />
              <UploadCloud className="w-6 h-6 text-rose-500 mx-auto mb-2" />
              <span className="text-sm font-semibold text-slate-700">Select Multiple Images ({files.length} selected)</span>
            </label>

            {files.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-2 pt-1">
                {files.map((f, i) => (
                  <div key={i} className="relative shrink-0 w-16 h-16 bg-slate-100 rounded-lg border border-slate-200 overflow-hidden group">
                    <img src={URL.createObjectURL(f)} alt={`Thumb ${i}`} className="w-full h-full object-cover transition-transform duration-300" style={{ transform: `rotate(${rotations[i]}deg)` }} />
                    <button onClick={() => handleRotate(i)} className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <RotateCw className="w-5 h-5 text-white" />
                    </button>
                    <button onClick={() => handleRemove(i)} className="absolute top-1 right-1 bg-white rounded-full p-0.5 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
                      <X className="w-3 h-3 text-rose-600" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-4 pt-4 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row gap-6">
                <div className="flex-1">
                  <label className="text-sm font-bold text-slate-700 block mb-2">Images per page</label>
                  <div className="flex flex-wrap gap-2">
                    {[2, 4, 6, 8, 9].map(n => (
                      <button key={n} onClick={() => setPerPage(n)} className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${perPage === n ? "bg-slate-900 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{n}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-bold text-slate-700 block mb-2">Orientation</label>
                  <div className="flex gap-2">
                    <button onClick={() => setOrientation("portrait")} className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${orientation === "portrait" ? "bg-slate-900 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Portrait</button>
                    <button onClick={() => setOrientation("landscape")} className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${orientation === "landscape" ? "bg-slate-900 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Landscape</button>
                  </div>
                </div>
              </div>

              <div>
                <label className="text-sm font-bold text-slate-700 block mb-2">Page Margin</label>
                <select value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="w-full p-2 border border-slate-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-900">
                  <option value={0}>None</option>
                  <option value={0.1}>0.1 inch</option>
                  <option value={0.2}>0.2 inch</option>
                  <option value={0.3}>0.3 inch</option>
                  <option value={0.4}>0.4 inch</option>
                  <option value={0.5}>0.5 inch</option>
                  <option value={0.6}>0.6 inch</option>
                  <option value={0.7}>0.7 inch</option>
                  <option value={0.8}>0.8 inch</option>
                  <option value={0.9}>0.9 inch</option>
                  <option value={1.0}>1.0 inch (Max)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full bg-slate-200/50 rounded-2xl p-6 border border-slate-200 flex flex-col items-center">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Live Preview ({totalPages} {totalPages === 1 ? 'Page' : 'Pages'})</h3>

            <div className="w-full space-y-6 flex flex-col items-center">
              {pages.map((pageFiles, pageIndex) => (
                <div
                  key={pageIndex}
                  className={`bg-white shadow-xl w-full max-w-70 ${orientation === "portrait" ? "aspect-[1/1.414]" : "aspect-[1.414/1]"} border border-slate-200 rounded-sm transition-all duration-300`}
                  style={{ padding: cssPadding }}
                >
                  <div className={`w-full h-full grid gap-1 ${getGridClass()}`}>
                    {pageFiles.map((f, i) => (
                      <div key={i} className="bg-slate-50 flex items-center justify-center overflow-hidden relative">
                        <img src={URL.createObjectURL(f)} alt={`Img ${i}`} className="w-full h-full object-cover transition-transform duration-300" style={{ transform: `rotate(${rotations[pageIndex * perPage + i]}deg)` }} />
                      </div>
                    ))}
                    {Array.from({ length: Math.max(0, perPage - pageFiles.length) }).map((_, i) => (
                      <div key={`empty-${i}`} className="bg-slate-50 border border-dashed border-slate-200" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button onClick={handlePrint} className="w-full max-w-70 mt-6 bg-rose-600 hover:bg-rose-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2 text-sm transition-all">
            {isUploading ? "Processing..." : <><Printer className="w-4 h-4" /> Continue • Rs.{15}/-</>}
          </button>
        </div>
      </div>
    </div>
  );
}
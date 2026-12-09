/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useState, useEffect } from "react";
import { Printer, ChevronLeft, ScanLine, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { submitJob } from "../../utils/submitJob";
import { detectCorners, extractAndPlaceOnA4, Corners, DEFAULT_CORNERS, EnhanceMode, extractDocumentWithJscanify } from "../../utils/scanner";
import ScannerOverlay from "../ScannerOverlay";

export default function ImageTool({ onBack, language: _language }: { onBack: () => void, language: string }) {
    const router = useRouter();
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [corners, setCorners] = useState<Corners>(DEFAULT_CORNERS);
    const [enhanceMode, setEnhanceMode] = useState<EnhanceMode>("document");
    const [isProcessing, setIsProcessing] = useState(false);

    const [processedPreview, setProcessedPreview] = useState<string | null>(null);
    const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const selected = e.target.files?.[0];
        if (!selected) return;
        setFile(selected);
        setPreviewUrl(URL.createObjectURL(selected));
        setIsProcessing(true);
        const detected = await detectCorners(selected);
        setCorners(detected);
        setIsProcessing(false);
    };

    useEffect(() => {
        if (!file || !previewUrl) return;

        let isMounted = true;
        const updatePreview = async () => {
            setIsGeneratingPreview(true);
            try {
                const processedFile = await extractAndPlaceOnA4(file, corners, enhanceMode);
                if (isMounted) setProcessedPreview(URL.createObjectURL(processedFile));
            } catch (err) {
                console.error("Preview generation failed", err);
            } finally {
                if (isMounted) setIsGeneratingPreview(false);
            }
        };

        const timeoutId = setTimeout(updatePreview, 300);
        return () => {
            isMounted = false;
            clearTimeout(timeoutId);
        };
    }, [file, previewUrl, corners, enhanceMode]);

    // Inside ImageTool.tsx

    const handleCropAndPrint = async () => {
        if (!file) return;
        setIsProcessing(true);
        try {
            // Map the UI "enhanceMode" to the jscanify mode
            const isGrayscale = enhanceMode === "document"; // We use "document" as the UI label for Grayscale

            const processed = await extractDocumentWithJscanify(
                file,
                isGrayscale ? "grayscale" : "original"
            );

            const result = await submitJob(processed, {
                paperSize: "A4",
                colorMode: isGrayscale ? "GRAYSCALE" : "COLOR", // Use GRAYSCALE label for backend
                copies: 1,
                duplex: false
            });
            localStorage.setItem("lastJob", JSON.stringify(result));
            router.push("/success");
        } catch (err) {
            console.error(err);
            alert("Failed to process image.");
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="max-w-5xl mx-auto w-full">
            <div className="mb-6">
                <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 font-medium"><ChevronLeft className="w-4 h-4" /> Back</button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7 space-y-6">
                    <h2 className="text-2xl font-bold">Upload Image</h2>

                    {!previewUrl ? (
                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                            <label className="block border-2 border-dashed border-slate-200 rounded-xl p-8 text-center cursor-pointer hover:bg-slate-50 hover:border-emerald-400 transition-all">
                                <input type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />
                                <span className="text-sm font-semibold text-slate-700">Select Image</span>
                            </label>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="text-center">
                                <h3 className="text-sm font-semibold text-slate-700 flex items-center justify-center gap-2 mb-2">
                                    <ScanLine className="w-4 h-4 text-emerald-600" /> Align Document
                                </h3>
                            </div>

                            <ScannerOverlay imageUrl={previewUrl} corners={corners} onCornersChange={setCorners} />

                            <div className="grid grid-cols-3 gap-3">
                                <button onClick={() => setEnhanceMode("none")} className={`flex flex-col items-center p-3 rounded-xl border-2 transition-all ${enhanceMode === "none" ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-600"}`}>
                                    <span className="text-sm font-bold">Original</span>
                                </button>
                                <button onClick={() => setEnhanceMode("bright")} className={`flex flex-col items-center p-3 rounded-xl border-2 transition-all ${enhanceMode === "bright" ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-600"}`}>
                                    <span className="text-sm font-bold">Clean</span>
                                </button>
                                <button onClick={() => setEnhanceMode("document")} className={`flex flex-col items-center p-3 rounded-xl border-2 transition-all ${enhanceMode === "document" ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-600"}`}>
                                    <span className="text-sm font-bold">Grayscale</span>
                                </button>
                            </div>

                            <button onClick={() => { setFile(null); setPreviewUrl(null); setProcessedPreview(null); }} className="w-full text-xs font-medium text-slate-500 hover:text-slate-900 flex items-center justify-center gap-1 mt-2">
                                <RotateCcw className="w-3 h-3" /> Choose a different image
                            </button>
                        </div>
                    )}
                </div>

                <div className="lg:col-span-5 flex flex-col items-center">
                    <div className="w-full bg-slate-200/50 rounded-2xl p-6 border border-slate-200 flex flex-col items-center">
                        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Live A4 Preview</h3>

                        <div className="bg-white shadow-xl w-full max-w-70 aspect-[1/1.414] p-2 relative border border-slate-200 rounded-sm flex flex-col items-start justify-start">
                            {isGeneratingPreview && (
                                <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10 backdrop-blur-sm">
                                    <span className="text-xs font-bold text-emerald-600 animate-pulse">Updating...</span>
                                </div>
                            )}
                            {processedPreview ? (
                                <img src={processedPreview} alt="Final Preview" className="w-full h-full object-contain" />
                            ) : previewUrl ? (
                                <p className="text-xs text-slate-400 text-center mt-10 w-full">Generating preview...</p>
                            ) : (
                                <p className="text-xs text-slate-400 text-center mt-10 w-full">Upload an image to see the preview.</p>
                            )}
                        </div>

                        <p className="text-[11px] font-medium text-slate-500 mt-4 text-center">This is exactly what will be printed.</p>
                    </div>

                    <button onClick={handleCropAndPrint} disabled={isProcessing || !file || isGeneratingPreview} className="w-full max-w-70 mt-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 text-sm transition-all disabled:opacity-70">
                        {isProcessing ? "Processing..." : <><Printer className="w-4 h-4" /> Continue • ₹5</>}
                    </button>
                </div>
            </div>
        </div>
    );
}
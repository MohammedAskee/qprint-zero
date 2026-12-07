"use client";

import { useState, useEffect } from "react";
import { UploadCloud, FileText, CheckCircle2, ChevronRight } from "lucide-react";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!apiUrl) {
      console.warn("NEXT_PUBLIC_API_URL is not set");
      return;
    }

    const controller = new AbortController();

    const checkBackend = async () => {
      try {
        const res = await fetch(`${apiUrl}/health`, {
          signal: controller.signal,
        });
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


  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);

    // TODO (Week 2, Day 8): Call backend presign endpoint, upload to R2, create job
    // For now, we simulate a network request to test the UI state.
    setTimeout(() => {
      setIsUploading(false);
      alert(`File selected: ${file.name}\nNext step: Backend integration!`);
    }, 1500);
  };

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden">

        {/* Header */}
        <div className="bg-blue-600 p-6 text-white text-center">
          <h1 className="text-2xl font-bold">QPrint Zero</h1>
          <p className="text-blue-100 text-sm mt-1">Fast. Secure. Cash only.</p>
        </div>

        {/* Body */}
        <div className="p-6">
          {!file ? (
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-10 flex flex-col items-center justify-center text-center hover:bg-gray-50 transition-colors relative cursor-pointer">
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <UploadCloud className="w-12 h-12 text-blue-500 mb-4" />
              <p className="font-semibold text-gray-700">Tap to select document</p>
              <p className="text-sm text-gray-500 mt-1">PDF, JPG, or PNG</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-xl border border-blue-100">
                <div className="bg-white p-2 rounded-lg shadow-sm">
                  <FileText className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="font-medium text-gray-900 truncate">{file.name}</p>
                  <p className="text-xs text-gray-500">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <CheckCircle2 className="w-6 h-6 text-green-500" />
              </div>

              <button
                onClick={handleUpload}
                disabled={isUploading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 px-6 rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-70"
              >
                {isUploading ? (
                  "Uploading..."
                ) : (
                  <>
                    Continue to Format
                    <ChevronRight className="w-5 h-5" />
                  </>
                )}
              </button>

              <button
                onClick={() => setFile(null)}
                className="w-full text-center text-sm text-gray-500 hover:text-gray-700"
              >
                Choose a different file
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-gray-50 p-4 text-center border-t border-gray-100">
          <p className="text-xs text-gray-500">Powered by QPrint Zero</p>
        </div>
      </div>
    </main>
  );
}
//eslint-disable @next/next/no-img-element
"use client";

import { useState } from "react";
import { Printer, FileText, Camera, UserSquare, Images, ShieldCheck } from "lucide-react";
import IdCardTool from "../components/tools/IdCardTool";
import PassportTool from "../components/tools/PassportTool";
import CollageTool from "../components/tools/CollageTool";
import PdfTool from "../components/tools/PdfTool"; // Add this
import ImageTool from "../components/tools/ImageTool"; // Add this

type Screen = "dashboard" | "pdf" | "image" | "id-card" | "passport" | "collage";

export default function QPrintApp() {
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [language, setLanguage] = useState("En");

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-900">
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setScreen("dashboard")}>
          <div className="bg-slate-900 p-1.5 rounded-lg"><Printer className="w-4 h-4 text-white" /></div>
          <h1 className="text-lg font-bold tracking-tight">QPrint</h1>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {["En", "த", "සිං"].map(lang => (
              <button key={lang} onClick={() => setLanguage(lang)} className={`px-2.5 py-1 text-xs font-bold rounded-md flex items-center justify-center leading-none transition-all ${language === lang ? "bg-white shadow-sm text-slate-900" : "text-slate-500"}`}>{lang}</button>
            ))}
          </div>
          <div className="hidden md:flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100">
            <ShieldCheck className="w-3.5 h-3.5" /> Secure
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-8 pb-24">
        {screen === "dashboard" && (
          <div className="space-y-8">
            <div className="text-center space-y-2">
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">What would you like to print?</h2>
              <p className="text-slate-500 font-medium">Select a service below to get started.</p>
            </div>
            
            {/* Grid forced to 2 columns globally */}
            <div className="grid grid-cols-2 gap-5">
              <button onClick={() => setScreen("pdf")} className="group flex flex-col items-start p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-400 transition-all text-left">
                <div className="bg-blue-100 p-3 rounded-xl mb-4 group-hover:scale-105 transition-transform"><FileText className="w-6 h-6 text-blue-700" /></div>
                <h3 className="text-lg font-bold text-slate-900">Print PDFs</h3>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">Upload PDF files. Choose sides and color options.</p>
              </button>
              
              <button onClick={() => setScreen("image")} className="group flex flex-col items-start p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-emerald-400 transition-all text-left">
                <div className="bg-emerald-100 p-3 rounded-xl mb-4 group-hover:scale-105 transition-transform"><Camera className="w-6 h-6 text-emerald-700" /></div>
                <h3 className="text-lg font-bold text-slate-900">Upload Images</h3>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">Upload or capture photos. Crop and enhance.</p>
              </button>
              
              <button onClick={() => setScreen("id-card")} className="group flex flex-col items-start p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-amber-400 transition-all text-left">
                <div className="bg-amber-100 p-3 rounded-xl mb-4 group-hover:scale-105 transition-transform"><UserSquare className="w-6 h-6 text-amber-700" /></div>
                <h3 className="text-lg font-bold text-slate-900">ID Card Copy</h3>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">Upload Front & Back. Placed side-by-side on A4.</p>
              </button>
              
              <button onClick={() => setScreen("passport")} className="group flex flex-col items-start p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-purple-400 transition-all text-left">
                <div className="bg-purple-100 p-3 rounded-xl mb-4 group-hover:scale-105 transition-transform"><UserSquare className="w-6 h-6 text-purple-700" /></div>
                <h3 className="text-lg font-bold text-slate-900">Passport Photos</h3>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">Fit photo to passport size. Print multiples on A4.</p>
              </button>
              
              <button onClick={() => setScreen("collage")} className="group flex flex-col items-start p-6 bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-rose-400 transition-all text-left">
                <div className="bg-rose-100 p-3 rounded-xl mb-4 group-hover:scale-105 transition-transform"><Images className="w-6 h-6 text-rose-700" /></div>
                <h3 className="text-lg font-bold text-slate-900">A4 Photo Collage</h3>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">Combine multiple images into a grid on A4.</p>
              </button>
            </div>
          </div>
        )}

        {screen === "id-card" && <IdCardTool onBack={() => setScreen("dashboard")} language={language} />}
        {screen === "passport" && <PassportTool onBack={() => setScreen("dashboard")} language={language} />}
        {screen === "collage" && <CollageTool onBack={() => setScreen("dashboard")} language={language} />}
        {screen === "pdf" && <PdfTool onBack={() => setScreen("dashboard")} language={language} />}
        {screen === "image" && <ImageTool onBack={() => setScreen("dashboard")} language={language} />}

        {(screen === "pdf" || screen === "image") && (
           <div className="text-center py-20">
             <h2 className="text-2xl font-bold mb-4 capitalize">{screen} Tool</h2>
             <button onClick={() => setScreen("dashboard")} className="px-6 py-2 bg-slate-900 text-white rounded-lg">Back</button>
           </div>
        )}
      </main>
    </div>
  );
}
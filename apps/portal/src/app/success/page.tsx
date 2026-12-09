/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function SuccessPage() {
  const router = useRouter();
  const [job, setJob] = useState<{ jobId: string, price: number } | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("lastJob");
    if (saved) {
      setJob(JSON.parse(saved));
    } else {
      router.push("/"); // If no job, go back home
    }
  }, [router]);

  if (!job) return null;

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white p-8 rounded-3xl shadow-xl text-center space-y-6">
        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-10 h-10 text-emerald-600" />
        </div>
        <h1 className="text-3xl font-bold text-slate-900">Job Confirmed!</h1>
        <p className="text-slate-500">Your document is being sent to the printer.</p>
        
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-amber-800">
          <p className="text-sm font-bold uppercase tracking-wider mb-1">Amount to pay</p>
          <p className="text-4xl font-extrabold">₹{job.price}</p>
          <p className="text-xs mt-2 opacity-80">Please pay at the counter to collect your print.</p>
        </div>

        <button onClick={() => { localStorage.removeItem("lastJob"); router.push("/"); }} className="w-full py-4 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-colors flex items-center justify-center gap-2">
          <ArrowLeft className="w-5 h-5" /> Return to Home
        </button>
      </div>
    </div>
  );
}
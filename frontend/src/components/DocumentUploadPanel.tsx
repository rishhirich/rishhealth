"use client";

import { useEffect, useState } from "react";
import { FileText, Upload } from "lucide-react";
import { apiFetch, API_BASE, getSession } from "@/lib/api";

interface MedicalDoc {
  id: number;
  filename: string;
  document_type: string;
  report_date: string;
  structured_measurements: string;
  clinical_summary: string;
  patient_explanation: string;
}

export default function DocumentUploadPanel({ role }: { role: string }) {
  const [docs, setDocs] = useState<MedicalDoc[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function fetchDocs() {
    try {
      const res = await apiFetch<MedicalDoc[]>("/documents");
      setDocs(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load documents");
    }
  }

  useEffect(() => {
    fetchDocs();
  }, []);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const session = getSession();
      const res = await fetch(`${API_BASE}/documents/upload`, {
        method: "POST",
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Upload failed" }));
        throw new Error(err.detail || "Upload failed");
      }
      setFile(null);
      await fetchDocs();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleUpload}
        className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-white">
            AI Medical Document Assistant (OCR)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Upload PDF, JPG, or PNG lab reports & prescriptions for automatic extraction & summary
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-200 dark:hover:file:bg-slate-700"
          />
          <button
            type="submit"
            disabled={!file || uploading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-50 transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {uploading ? "Processing..." : "Upload & Extract"}
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {docs.map((d) => (
          <div
            key={d.id}
            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-sm">
                <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                {d.filename}
              </div>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium">
                {d.document_type} • {d.report_date}
              </span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
              Extracted Metrics: {d.structured_measurements}
            </div>
            <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong className="text-slate-900 dark:text-white">
                {role === "patient" ? "Simple Explanation:" : "Clinical Summary:"}
              </strong>{" "}
              {role === "patient" ? d.patient_explanation : d.clinical_summary}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Stethoscope, AlertCircle, BookOpen, HelpCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface PatientOption {
  id: number;
  full_name: string;
  abha_id?: string;
}

interface ClinicalSummaryResponse {
  patient_id: number;
  patient_name: string;
  allergies: string;
  existing_medications: string;
  summary: string;
  missing_information: string[];
  suggested_follow_up_questions: string[];
  citations: string[];
  disclaimer: string;
}

export default function ClinicalIntelligencePanel({ patients }: { patients: PatientOption[] }) {
  const [selectedPatientId, setSelectedPatientId] = useState<number>(patients[0]?.id || 1);
  const [data, setData] = useState<ClinicalSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function generateSummary() {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<ClinicalSummaryResponse>(
        `/ai/clinical-summary/${selectedPatientId}`
      );
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to generate clinical summary");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">
              AI Clinical Intelligence Assistant
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Doctor-facing patient history synthesis, missing data alerts & citations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(Number(e.target.value))}
            className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name} ({p.abha_id || "No ABHA"})
              </option>
            ))}
          </select>
          <button
            onClick={generateSummary}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Synthesising..." : "Generate Clinical Summary"}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {data.disclaimer}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
                Allergies
              </div>
              <div className="mt-1 text-sm font-semibold text-red-600 dark:text-red-400">
                {data.allergies}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
                Existing Medications
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {data.existing_medications}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <h4 className="font-semibold text-slate-900 dark:text-white mb-2">
              Clinical History Summary
            </h4>
            <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
              {data.summary}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <h4 className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-2 mb-3">
                <AlertCircle className="w-4 h-4 text-amber-500" /> Highlighted Missing Info
              </h4>
              {data.missing_information.length === 0 ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                  All core clinical fields present.
                </p>
              ) : (
                <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  {data.missing_information.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <h4 className="font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-2 mb-3">
                <HelpCircle className="w-4 h-4 text-blue-500" /> Suggested Follow-up Questions
              </h4>
              <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                {data.suggested_follow_up_questions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 rounded-xl text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2">
            <BookOpen className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <div>
              <strong>Sources & Citations:</strong> {data.citations.join(" • ")}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

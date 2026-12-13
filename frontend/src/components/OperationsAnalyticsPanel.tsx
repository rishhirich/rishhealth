"use client";

import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Sparkles, Activity, Terminal } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useTheme } from "./ThemeProvider";

interface Metrics {
  total_patients: number;
  total_appointments: number;
  scheduled_appointments: number;
  completed_appointments: number;
  cancelled_appointments: number;
  completion_rate_pct: number;
  available_doctors: number;
  total_doctors: number;
  pending_referrals: number;
  total_documents: number;
  pending_billing_inr: number;
  estimated_avg_wait_mins: number;
  department_volume: { department: string; appointments: number }[];
  doctor_workload: { doctor: string; appointments: number; available: boolean }[];
}

interface ToolLog {
  id: number;
  agent_name: string;
  tool_name: string;
  input_summary: string;
  output_summary: string;
  status: string;
}

export default function OperationsAnalyticsPanel() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [toolLogs, setToolLogs] = useState<ToolLog[]>([]);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [figures, setFigures] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<Metrics>("/operations/metrics").then(setMetrics).catch(() => {});
    apiFetch<ToolLog[]>("/ai/tool-logs").then(setToolLogs).catch(() => {});
  }, []);

  async function askAnalytics(q: string) {
    if (!q.trim()) return;
    setLoading(true);
    try {
      const res = await apiFetch<{
        answer: string;
        underlying_figures: Record<string, unknown>;
      }>("/ai/analytics", {
        method: "POST",
        body: JSON.stringify({ question: q }),
      });
      setAnswer(res.answer);
      setFigures(res.underlying_figures);
      apiFetch<ToolLog[]>("/ai/tool-logs").then(setToolLogs).catch(() => {});
    } finally {
      setLoading(false);
    }
  }

  if (!metrics) {
    return (
      <div className="text-sm text-slate-500 dark:text-slate-400">
        Loading operations metrics...
      </div>
    );
  }

  const gridStroke = isDark ? "#1e293b" : "#e2e8f0";
  const tickColor = isDark ? "#94a3b8" : "#64748b";
  const tooltipStyle = {
    backgroundColor: isDark ? "#0f172a" : "#ffffff",
    borderColor: isDark ? "#1e293b" : "#e2e8f0",
    color: isDark ? "#f8fafc" : "#0f172a",
    borderRadius: "12px",
    fontSize: "12px",
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">Registered Patients</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {metrics.total_patients}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">Completion Rate</div>
          <div className="text-2xl font-bold text-teal-600 dark:text-teal-400 mt-1">
            {metrics.completion_rate_pct}%
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending Referrals</div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {metrics.pending_referrals}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending Billing (INR)</div>
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
            ₹{metrics.pending_billing_inr}
          </div>
        </div>
      </div>

      {/* Natural Language Analytics Agent */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4">
        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
          <Sparkles className="w-5 h-5 text-teal-600 dark:text-teal-400" />
          Ask RishHealth Hospital Analytics AI
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            "Which department had the highest number of patients?",
            "How many appointments were cancelled?",
            "Which doctors have the highest appointment workload?",
          ].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQuestion(sample);
                askAnalytics(sample);
              }}
              className="text-xs px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-700 dark:hover:text-teal-300 text-slate-600 dark:text-slate-300 transition cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askAnalytics(question);
          }}
          className="flex flex-wrap sm:flex-nowrap gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a natural-language question about hospital operations..."
            className="flex-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 transition cursor-pointer"
          >
            {loading ? "Querying DB..." : "Ask AI"}
          </button>
        </form>
        {answer && (
          <div className="p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-sm text-slate-800 dark:text-slate-100 space-y-2">
            <div>{answer}</div>
            {figures && (
              <pre className="text-[11px] bg-white dark:bg-slate-950 p-3 rounded-lg border border-teal-100 dark:border-slate-800 overflow-x-auto text-slate-600 dark:text-slate-300">
                {JSON.stringify(figures, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400" /> Department-wise
            Appointment Volume
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.department_volume}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="appointments" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800">
          <h4 className="font-semibold text-slate-900 dark:text-white text-sm mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Doctor Appointment
            Workload
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.doctor_workload}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="doctor" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="appointments" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Tool Execution History */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-white text-sm flex items-center gap-2">
          <Terminal className="w-4 h-4 text-slate-500 dark:text-slate-400" /> AI Agent Tool
          Execution History
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
          {toolLogs.slice(0, 10).map((t) => (
            <div key={t.id} className="px-6 py-3 flex flex-wrap justify-between gap-4">
              <div>
                <span className="font-semibold text-teal-700 dark:text-teal-400">
                  {t.agent_name}
                </span>{" "}
                →{" "}
                <span className="font-mono text-slate-800 dark:text-slate-200">{t.tool_name}</span>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">{t.output_summary}</div>
              </div>
              <span className="px-2.5 py-0.5 h-fit rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-medium">
                {t.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

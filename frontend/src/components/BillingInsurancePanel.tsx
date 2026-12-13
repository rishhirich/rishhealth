"use client";

import { useEffect, useState } from "react";
import { IndianRupee, AlertTriangle, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface Invoice {
  id: number;
  patient_name: string;
  description: string;
  amount_inr: number;
  status: string;
  insurance_provider?: string;
  policy_number?: string;
  insurance_verified: boolean;
  insurance_note: string;
  missing_insurance_docs?: string;
}

export default function BillingInsurancePanel({
  role,
  patients,
}: {
  role: string;
  patients: { id: number; full_name: string }[];
}) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [patientId, setPatientId] = useState<number>(patients[0]?.id || 1);
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("700");

  async function loadInvoices() {
    const data = await apiFetch<Invoice[]>("/invoices");
    setInvoices(data);
  }

  useEffect(() => {
    loadInvoices();
  }, []);

  async function createDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!desc.trim()) return;
    await apiFetch("/invoices/draft", {
      method: "POST",
      body: JSON.stringify({
        patient_id: Number(patientId),
        description: desc,
        amount_inr: Number(amount),
      }),
    });
    setDesc("");
    loadInvoices();
  }

  async function markPaid(id: number) {
    await apiFetch(`/invoices/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: "paid" }),
    });
    loadInvoices();
  }

  const canBill = role === "billing_staff" || role === "hospital_admin" || role === "super_admin";

  return (
    <div className="space-y-6">
      {canBill && (
        <form
          onSubmit={createDraft}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4"
        >
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-teal-600 dark:text-teal-400" /> Generate Draft
            Invoice (INR)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={patientId}
              onChange={(e) => setPatientId(Number(e.target.value))}
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Service description..."
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Amount (INR)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 transition cursor-pointer"
          >
            Create Draft Invoice
          </button>
        </form>
      )}

      <div className="space-y-4">
        {invoices.map((inv) => (
          <div
            key={inv.id}
            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3"
          >
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white text-sm">
                  {inv.patient_name} — {inv.description}
                </div>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  ₹{inv.amount_inr}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                    inv.status === "paid"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {inv.status}
                </span>
                {canBill && inv.status !== "paid" && (
                  <button
                    onClick={() => markPaid(inv.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark Paid
                  </button>
                )}
              </div>
            </div>

            {inv.insurance_provider && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {inv.insurance_provider} ({inv.policy_number}) — {inv.insurance_note}
                </div>
                {inv.missing_insurance_docs && (
                  <div>Missing Documents: {inv.missing_insurance_docs}</div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

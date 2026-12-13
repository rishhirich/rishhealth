"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ArrowRightLeft } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface Referral {
  id: number;
  patient_name: string;
  referring_doctor_name: string;
  target_department_name: string;
  target_doctor_name: string;
  reason: string;
  urgency: string;
  status: string;
  doctor_approved: boolean;
}

export default function ReferralsPanel({
  role,
  patients,
  departments,
}: {
  role: string;
  patients: { id: number; full_name: string }[];
  departments: { id: number; name: string }[];
}) {
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [patientId, setPatientId] = useState<number>(patients[0]?.id || 1);
  const [deptId, setDeptId] = useState<number>(departments[1]?.id || departments[0]?.id || 1);
  const [reason, setReason] = useState("");

  async function loadReferrals() {
    const data = await apiFetch<Referral[]>("/referrals");
    setReferrals(data);
  }

  useEffect(() => {
    loadReferrals();
  }, []);

  async function createReferral(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return;
    await apiFetch("/referrals", {
      method: "POST",
      body: JSON.stringify({
        patient_id: Number(patientId),
        target_department_id: Number(deptId),
        reason,
      }),
    });
    setReason("");
    loadReferrals();
  }

  async function approveReferral(id: number) {
    await apiFetch(`/referrals/${id}/approve`, { method: "PATCH" });
    loadReferrals();
  }

  const canManage = role === "doctor" || role === "hospital_admin" || role === "super_admin";

  return (
    <div className="space-y-6">
      {canManage && (
        <form
          onSubmit={createReferral}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4"
        >
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-teal-600 dark:text-teal-400" /> Create
            Specialist Referral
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
            <select
              value={deptId}
              onChange={(e) => setDeptId(Number(e.target.value))}
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  Refer to: {d.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Clinical reason for referral..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 transition cursor-pointer"
          >
            Submit Referral (Requires Doctor Approval)
          </button>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
        {referrals.map((r) => (
          <div key={r.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900 dark:text-white text-sm">
                {r.patient_name} → {r.target_department_name} ({r.target_doctor_name})
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Referred by {r.referring_doctor_name} • Reason: {r.reason}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                  r.doctor_approved
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                }`}
              >
                {r.status}
              </span>
              {canManage && !r.doctor_approved && (
                <button
                  onClick={() => approveReferral(r.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Doctor Approve
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

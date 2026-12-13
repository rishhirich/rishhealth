"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  LogOut,
  Users,
  Stethoscope,
  ShieldAlert,
  Plus,
  CheckCircle2,
  XCircle,
  Bot,
  FileText,
  BrainCircuit,
  BarChart3,
  ArrowRightLeft,
  IndianRupee,
  Menu,
  X,
  Search,
  Bell,
  ShieldCheck,
} from "lucide-react";
import { apiFetch, clearSession, getSession, AuthSession } from "@/lib/api";
import ThemeToggle from "@/components/ThemeToggle";
import BrandLogo from "@/components/BrandLogo";
import AIChatPanel from "@/components/AIChatPanel";
import ClinicalIntelligencePanel from "@/components/ClinicalIntelligencePanel";
import DocumentUploadPanel from "@/components/DocumentUploadPanel";
import OperationsAnalyticsPanel from "@/components/OperationsAnalyticsPanel";
import ReferralsPanel from "@/components/ReferralsPanel";
import BillingInsurancePanel from "@/components/BillingInsurancePanel";

interface Department {
  id: number;
  name: string;
  name_hi?: string;
  consultation_fee_inr: number;
}

interface Doctor {
  id: number;
  department_id: number;
  full_name: string;
  department_name: string;
  specialization: string;
  consultation_fee_inr: number;
  is_available: boolean;
}

interface Patient {
  id: number;
  full_name: string;
  email: string;
  phone?: string;
  abha_id?: string;
  blood_group?: string;
  allergies?: string;
  preferred_language: string;
}

interface Appointment {
  id: number;
  patient_name: string;
  doctor_name: string;
  department_name: string;
  appointment_date: string;
  appointment_time: string;
  status: string;
  reason?: string;
}

interface AuditLog {
  id: number;
  user_email?: string;
  action: string;
  resource_type: string;
  details?: string;
  created_at: string;
}

type TabKey =
  | "appointments"
  | "patients"
  | "doctors"
  | "audit"
  | "ai_receptionist"
  | "ai_patient"
  | "clinical_ai"
  | "documents"
  | "operations"
  | "referrals"
  | "billing";

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [tab, setTab] = useState<TabKey>("appointments");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState("");

  // ABHA Mock Verification state
  const [abhaInput, setAbhaInput] = useState("91-4821-7734-1092");
  const [abhaResult, setAbhaResult] = useState<{
    format_valid: boolean;
    status: string;
    message: string;
  } | null>(null);

  // Booking modal state
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookDoctorId, setBookDoctorId] = useState<number>(1);
  const [bookPatientId, setBookPatientId] = useState<number>(1);
  const [bookDate, setBookDate] = useState("15-12-2026");
  const [bookTime, setBookTime] = useState("10:30 AM");
  const [bookReason, setBookReason] = useState("");

  async function loadData(currentSession: AuthSession) {
    try {
      const [appts, pats, docs, depts] = await Promise.all([
        apiFetch<Appointment[]>("/appointments"),
        apiFetch<Patient[]>("/patients"),
        apiFetch<Doctor[]>("/doctors"),
        apiFetch<Department[]>("/departments"),
      ]);
      setAppointments(appts);
      setPatients(pats);
      setDoctors(docs);
      setDepartments(depts);
      if (docs.length > 0) setBookDoctorId(docs[0].id);
      if (pats.length > 0) setBookPatientId(pats[0].id);

      if (currentSession.role === "super_admin" || currentSession.role === "hospital_admin") {
        const logs = await apiFetch<AuditLog[]>("/audit-logs");
        setAuditLogs(logs);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    }
  }

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.push("/login");
      return;
    }
    setSession(s);
    loadData(s);
  }, [router]);

  async function handleBookAppointment(e: React.FormEvent) {
    e.preventDefault();
    const doc = doctors.find((d) => d.id === Number(bookDoctorId));
    if (!doc) return;

    try {
      await apiFetch("/appointments", {
        method: "POST",
        body: JSON.stringify({
          patient_id: session?.role === "patient" ? undefined : Number(bookPatientId),
          doctor_id: doc.id,
          department_id: doc.department_id,
          appointment_date: bookDate,
          appointment_time: bookTime,
          reason: bookReason || "General consultation",
        }),
      });
      setShowBookModal(false);
      setBookReason("");
      if (session) loadData(session);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Booking failed");
    }
  }

  async function handleStatusChange(id: number, status: string) {
    try {
      await apiFetch(`/appointments/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (session) loadData(session);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function handleVerifyAbha(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{
        format_valid: boolean;
        status: string;
        message: string;
      }>("/abdm/verify-abha", {
        method: "POST",
        body: JSON.stringify({ abha_id: abhaInput }),
      });
      setAbhaResult(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ABHA check failed");
    }
  }

  if (!session) return null;

  const isAdmin = session.role === "super_admin" || session.role === "hospital_admin";
  const q = searchQuery.trim().toLowerCase();

  const filteredAppointments = appointments.filter(
    (a) =>
      !q ||
      a.patient_name.toLowerCase().includes(q) ||
      a.doctor_name.toLowerCase().includes(q) ||
      a.department_name.toLowerCase().includes(q)
  );
  const filteredPatients = patients.filter(
    (p) =>
      !q ||
      p.full_name.toLowerCase().includes(q) ||
      (p.abha_id || "").toLowerCase().includes(q)
  );
  const filteredDoctors = doctors.filter(
    (d) =>
      !q ||
      d.full_name.toLowerCase().includes(q) ||
      d.department_name.toLowerCase().includes(q)
  );

  const navItems: { key: TabKey; label: string; icon: React.ElementType; visible: boolean; section: string }[] = [
    { key: "appointments", label: "Appointments", icon: Calendar, visible: true, section: "Hospital" },
    {
      key: "patients",
      label: session.role === "patient" ? "My Profile (ABHA)" : "Patients",
      icon: Users,
      visible: true,
      section: "Hospital",
    },
    { key: "doctors", label: "Doctors & Fees", icon: Stethoscope, visible: true, section: "Hospital" },
    { key: "documents", label: "Documents (OCR)", icon: FileText, visible: true, section: "AI Assistants" },
    { key: "ai_receptionist", label: "AI Receptionist", icon: Bot, visible: true, section: "AI Assistants" },
    {
      key: "ai_patient",
      label: "AI Patient Assistant",
      icon: Bot,
      visible: session.role === "patient",
      section: "AI Assistants",
    },
    {
      key: "clinical_ai",
      label: "Clinical Intelligence",
      icon: BrainCircuit,
      visible: session.role === "doctor" || isAdmin,
      section: "AI Assistants",
    },
    { key: "referrals", label: "Referrals", icon: ArrowRightLeft, visible: true, section: "Intelligence" },
    { key: "billing", label: "Billing & Insurance", icon: IndianRupee, visible: true, section: "Intelligence" },
    {
      key: "operations",
      label: "Operations & Analytics",
      icon: BarChart3,
      visible: isAdmin || session.role === "doctor",
      section: "Intelligence",
    },
    { key: "audit", label: "DPDP Audit Logs", icon: ShieldAlert, visible: isAdmin, section: "Governance" },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col justify-between h-full p-4">
      <div>
        <div className="flex items-center justify-between px-2 mb-6">
          <BrandLogo size="md" />
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setTab(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    active
                      ? "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 px-2">
        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
          {session.full_name}
        </div>
        <div className="text-[11px] font-medium text-teal-600 dark:text-teal-400 uppercase tracking-wider mt-0.5">
          {session.role.replace("_", " ")}
        </div>
        <button
          onClick={() => {
            clearSession();
            router.push("/login");
          }}
          className="mt-3 w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800">
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 z-10 overflow-y-auto">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative max-w-md w-full hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patients, doctors, or appointments..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-teal-500" />
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-12 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-4 z-40">
                <div className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                  Hospital Activity
                </div>
                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    {appointments.length} appointment(s) synced for Bengaluru campus.
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    DPDP Act audit logging active for all clinical endpoints.
                  </div>
                </div>
              </div>
            )}

            <ThemeToggle />

            <button
              onClick={() => setShowBookModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs sm:text-sm font-semibold hover:bg-teal-700 transition shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Book Appointment</span>
              <span className="sm:hidden">Book</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          <div className="mb-6">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              RishHealth Multispeciality Hospital
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Bengaluru, Karnataka • Enterprise AI Operations & Clinical Intelligence
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Appointments
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {appointments.length}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Active Doctors
              </div>
              <div className="text-2xl font-bold text-teal-600 dark:text-teal-400 mt-1">
                {doctors.length}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Departments
              </div>
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                {departments.length}
              </div>
            </div>
          </div>

          {/* Tab: Appointments */}
          {tab === "appointments" && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-white">
                Appointments
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 text-xs uppercase">
                    <tr>
                      <th className="px-6 py-3">Patient</th>
                      <th className="px-6 py-3">Doctor</th>
                      <th className="px-6 py-3">Department</th>
                      <th className="px-6 py-3">Date & Time (IST)</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredAppointments.map((a) => (
                      <tr
                        key={a.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">
                          {a.patient_name}
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                          {a.doctor_name}
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                          {a.department_name}
                        </td>
                        <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                          {a.appointment_date} • {a.appointment_time}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                              a.status === "completed"
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : a.status === "cancelled"
                                ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                                : "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 flex items-center gap-2">
                          {a.status === "scheduled" && (
                            <>
                              {session.role !== "patient" && (
                                <button
                                  onClick={() => handleStatusChange(a.id, "completed")}
                                  className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 cursor-pointer"
                                  title="Mark Completed"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => handleStatusChange(a.id, "cancelled")}
                                className="text-red-600 dark:text-red-400 hover:text-red-800 cursor-pointer"
                                title="Cancel Appointment"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab: Patients + ABDM/ABHA Verification */}
          {tab === "patients" && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-sm mb-2">
                  <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  ABDM / ABHA ID Format Verification (Mock Integration)
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Validates the 14-digit Indian ABHA format (XX-XXXX-XXXX-XXXX). Does not connect
                  to live government NHA servers.
                </p>
                <form onSubmit={handleVerifyAbha} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={abhaInput}
                    onChange={(e) => setAbhaInput(e.target.value)}
                    placeholder="91-4821-7734-1092"
                    className="border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 transition cursor-pointer"
                  >
                    Verify ABHA Format
                  </button>
                </form>
                {abhaResult && (
                  <div
                    className={`mt-3 p-3 rounded-xl text-xs border ${
                      abhaResult.format_valid
                        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                        : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300"
                    }`}
                  >
                    <strong>Status: {abhaResult.status}</strong> — {abhaResult.message}
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-white">
                  {session.role === "patient" ? "My Patient Record" : "Registered Patients"}
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredPatients.map((p) => (
                    <div key={p.id} className="p-6 flex flex-wrap justify-between gap-4">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {p.full_name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {p.email} • {p.phone}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mt-2">
                          Blood Group: <strong>{p.blood_group || "N/A"}</strong> • Allergies:{" "}
                          <strong>{p.allergies || "None"}</strong>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-medium border border-teal-200 dark:border-teal-800">
                          ABHA: {p.abha_id || "Not Linked"}
                        </span>
                        <div className="text-xs text-slate-400 mt-1">
                          Lang: {p.preferred_language.toUpperCase()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab: Doctors */}
          {tab === "doctors" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDoctors.map((d) => (
                <div
                  key={d.id}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-700 transition"
                >
                  <div className="font-semibold text-slate-900 dark:text-white">{d.full_name}</div>
                  <div className="text-xs text-teal-600 dark:text-teal-400 font-medium mt-0.5">
                    {d.department_name} • {d.specialization}
                  </div>
                  <div className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Consultation Fee: ₹{d.consultation_fee_inr}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tab: Audit Logs */}
          {tab === "audit" && isAdmin && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-white">
                DPDP Act & Security Audit Trail
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-6 py-3 flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {log.action}
                      </span>{" "}
                      on{" "}
                      <span className="text-teal-700 dark:text-teal-400">{log.resource_type}</span>{" "}
                      — <span className="text-slate-600 dark:text-slate-400">{log.details}</span>
                    </div>
                    <div className="text-slate-400">{log.user_email}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "ai_receptionist" && (
            <AIChatPanel
              mode="receptionist"
              title="AI Hospital Receptionist (English & हिन्दी)"
              subtitle="Answers department & INR fee queries, supports Voice AI, and escalates urgent cases"
            />
          )}

          {tab === "ai_patient" && (
            <AIChatPanel
              mode="patient_assistant"
              title="AI Patient Assistant"
              subtitle="Explains your appointments & medical reports in simple language"
            />
          )}

          {tab === "clinical_ai" && (session.role === "doctor" || isAdmin) && (
            <ClinicalIntelligencePanel patients={patients} />
          )}

          {tab === "documents" && <DocumentUploadPanel role={session.role} />}

          {tab === "referrals" && (
            <ReferralsPanel role={session.role} patients={patients} departments={departments} />
          )}

          {tab === "billing" && <BillingInsurancePanel role={session.role} patients={patients} />}

          {tab === "operations" && (isAdmin || session.role === "doctor") && (
            <OperationsAnalyticsPanel />
          )}
        </main>
      </div>

      {/* Book Appointment Modal */}
      {showBookModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">
              Book Appointment
            </h3>
            <form onSubmit={handleBookAppointment} className="space-y-4">
              {session.role !== "patient" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Patient
                  </label>
                  <select
                    value={bookPatientId}
                    onChange={(e) => setBookPatientId(Number(e.target.value))}
                    className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Doctor
                </label>
                <select
                  value={bookDoctorId}
                  onChange={(e) => setBookDoctorId(Number(e.target.value))}
                  className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} ({d.department_name}) - ₹{d.consultation_fee_inr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Date (DD-MM-YYYY)
                  </label>
                  <input
                    type="text"
                    value={bookDate}
                    onChange={(e) => setBookDate(e.target.value)}
                    className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Time
                  </label>
                  <input
                    type="text"
                    value={bookTime}
                    onChange={(e) => setBookTime(e.target.value)}
                    className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Reason
                </label>
                <input
                  type="text"
                  placeholder="e.g. Fever & cough checkup"
                  value={bookReason}
                  onChange={(e) => setBookReason(e.target.value)}
                  className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-teal-600 text-white hover:bg-teal-700 cursor-pointer"
                >
                  Confirm Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

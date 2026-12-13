import Link from "next/link";
import {
  Activity,
  CalendarCheck,
  FileText,
  ShieldCheck,
  Stethoscope,
  Users,
  ArrowRight,
  Building2,
  Sparkles,
  IndianRupee,
  ArrowRightLeft,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import BrandLogo from "@/components/BrandLogo";

export default function LandingPage() {
  const modules = [
    {
      icon: CalendarCheck,
      color: "bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400",
      title: "AI Hospital Receptionist",
      desc: "English & Hindi chat + Voice AI, department routing, transparent INR consultation fees, and instant booking.",
    },
    {
      icon: Stethoscope,
      color: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400",
      title: "Clinical Intelligence Assistant",
      desc: "Synthesises patient history, allergies, and lab reports with source citations for doctor review.",
    },
    {
      icon: FileText,
      color: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400",
      title: "Medical Document OCR",
      desc: "Extracts structured vitals, dates, and biomarkers from PDF, JPG, and PNG reports automatically.",
    },
    {
      icon: ArrowRightLeft,
      color: "bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400",
      title: "Specialist Referrals",
      desc: "Physician-approved referral workflows connecting generalists with available specialists.",
    },
    {
      icon: IndianRupee,
      color: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
      title: "Billing & Insurance Assistant",
      desc: "INR draft invoices, payment tracking, and missing insurance document checklists.",
    },
    {
      icon: Activity,
      color: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
      title: "Hospital Analytics AI",
      desc: "Real-time Recharts operations dashboards and natural-language queries backed by live DB data.",
    },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Navbar */}
      <header className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="md" />
            <span className="hidden sm:inline-block ml-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800">
              India MVP
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#platform" className="hover:text-slate-900 dark:hover:text-white transition">
              Platform
            </a>
            <a href="#compliance" className="hover:text-slate-900 dark:hover:text-white transition">
              ABDM & DPDP
            </a>
            <Link href="/login" className="hover:text-slate-900 dark:hover:text-white transition">
              Demo Roles
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <Link
              href="/login"
              className="hidden sm:inline-block px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition"
            >
              Sign in
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition"
            >
              Launch App
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 -top-24 h-96 bg-gradient-to-b from-teal-50/70 via-blue-50/30 to-transparent dark:from-teal-950/25 dark:via-blue-950/10 dark:to-transparent" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-20 pb-16">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold border border-blue-200/80 dark:border-blue-800 mb-6">
              <Building2 className="w-3.5 h-3.5" />
              Built for Indian Hospitals, Clinics & Diagnostic Centres
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1]">
              The AI Operating System for{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-600 to-blue-600 dark:from-teal-400 dark:to-blue-400">
                Clinical Intelligence
              </span>{" "}
              & Hospital Automation.
            </h1>
            <p className="mt-6 text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              RishHealth unifies bilingual AI receptionist workflows, doctor-facing clinical
              summaries, OCR document extraction, and DPDP-compliant operations into one enterprise
              platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 text-white font-semibold hover:bg-teal-700 transition shadow-sm"
              >
                Explore Live Demo <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#platform"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 transition"
              >
                <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                View Core Modules
              </a>
            </div>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Clinical Decision Support & Administrative Assistance only. Does not independently
              diagnose or prescribe.
            </p>
          </div>
        </div>
      </section>

      {/* Core Capabilities Grid */}
      <section
        id="platform"
        className="bg-slate-50/80 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-800 py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Designed for Modern Indian Healthcare Workflows
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-400">
              Dedicated role-based workspaces for Hospital Admins, Doctors, Receptionists, Billing
              Staff, and Patients.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {modules.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.title}
                  className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md hover:border-teal-300 dark:hover:border-teal-800 transition-all"
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${m.color}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">{m.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {m.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compliance Strip */}
      <section
        id="compliance"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-12"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                ABDM & DPDP Act Architecture
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Built with ABHA ID fields (mock verification), explicit DPDP consent timestamps,
                and Indian date/INR formats.
              </p>
            </div>
          </div>
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">
                Strict Role-Based Access & Audit Trail
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Patients only view their own records. Every clinical summary, document upload, and
                AI tool call is logged immutably.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

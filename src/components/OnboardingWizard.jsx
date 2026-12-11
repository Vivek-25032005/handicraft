import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function OnboardingWizard({ onClose }) {
  const { tenant, role } = useAuth();
  const [completedSteps, setCompletedSteps] = useState([1, 2]);

  const toggleStep = (stepNumber) => {
    setCompletedSteps(prev =>
      prev.includes(stepNumber) ? prev.filter(s => s !== stepNumber) : [...prev, stepNumber]
    );
  };

  const STEPS = [
    {
      number: 1,
      title: "Company Profile & Business Entity",
      desc: "Configure company registered trade name, legal type and primary operating currency.",
      link: "/settings",
      actionText: "Review Profile",
      icon: "🏛️"
    },
    {
      number: 2,
      title: "GSTIN & Export IEC Registration",
      desc: "Set Indian 15-digit GSTIN and Import Export Code (IEC) for tax and customs documentation.",
      link: "/settings",
      actionText: "Verify Tax IDs",
      icon: "📜"
    },
    {
      number: 3,
      title: "Factory & Artisan Hub Registration",
      desc: "Define your manufacturing factories and artisan craft clusters for production dispatch.",
      link: "/settings",
      actionText: "Configure Units",
      icon: "🏭"
    },
    {
      number: 4,
      title: "Warehouse Network Setup",
      desc: "Establish raw materials central warehouse and finished-goods inspection holding areas.",
      link: "/warehouses",
      actionText: "Add Warehouses",
      icon: "🏢"
    },
    {
      number: 5,
      title: "Product Catalog & Raw Materials Master",
      desc: "Register raw materials (wood, brass, dyes, clay) with stock units and finished handicraft SKUs.",
      link: "/raw-materials",
      actionText: "Manage Materials",
      icon: "📦"
    },
    {
      number: 6,
      title: "Staff Members & Role-Based Access (RBAC)",
      desc: "Invite production supervisors, inventory managers, sales executives and accounts officers.",
      link: "/staff",
      actionText: "Invite Team",
      icon: "👥"
    },
    {
      number: 7,
      title: "Define Bill of Materials (BOM)",
      desc: "Establish standard recipe components, scrap tolerances, and artisan wage rates per finished product.",
      link: "/bom",
      actionText: "Create First BOM",
      icon: "📐"
    },
    {
      number: 8,
      title: "Launch First Production Order",
      desc: "Convert sales requirements into shop floor kanban tasks and artisan batch allocations.",
      link: "/production-orders",
      actionText: "Start Manufacturing",
      icon: "🚀"
    }
  ];

  const percentCompleted = Math.round((completedSteps.length / STEPS.length) * 100);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[10px] font-black uppercase">
              Onboarding Checklist
            </span>
            <span className="text-xs text-slate-400 font-mono font-bold">{percentCompleted}% Complete</span>
          </div>
          <h2 className="text-lg font-black text-slate-100 tracking-tight mt-1">
            Manufacturing Readiness Roadmap
          </h2>
          <p className="text-xs text-slate-400">Complete these 8 stages to fully operationalize your handicraft ERP workflow.</p>
        </div>

        {onClose && (
          <button onClick={onClose} className="text-slate-400 hover:text-white font-bold self-start sm:self-auto">
            ✕
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
        <div
          className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 rounded-full transition-all duration-300"
          style={{ width: `${percentCompleted}%` }}
        />
      </div>

      {/* Step Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {STEPS.map(step => {
          const isDone = completedSteps.includes(step.number);
          return (
            <div
              key={step.number}
              className={`p-3.5 rounded-2xl border transition flex items-start gap-3 ${
                isDone
                  ? "bg-slate-950/40 border-emerald-500/30 text-slate-300"
                  : "bg-slate-950 border-slate-800 text-slate-200"
              }`}
            >
              <button
                onClick={() => toggleStep(step.number)}
                className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 transition ${
                  isDone
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                }`}
              >
                {isDone ? "✓" : step.number}
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className={`text-xs font-bold truncate ${isDone ? "line-through text-slate-500" : "text-slate-100"}`}>
                    {step.title}
                  </h3>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{step.desc}</p>
                <Link
                  to={step.link}
                  className="inline-block mt-2 text-[10px] font-black uppercase text-amber-400 hover:text-amber-300 tracking-wider"
                >
                  {step.actionText} →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

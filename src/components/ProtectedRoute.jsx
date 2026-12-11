import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDefaultLandingPageForRole, isPageAllowedForRole } from "../utils/roles";

export default function ProtectedRoute({ children }) {
  const { currentUser, userProfile, tenantId, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center font-sans">
        <div className="w-12 h-12 border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin" />
        <span className="text-xs font-bold text-slate-400 mt-4 uppercase tracking-widest">
          Verifying SaaS Credentials...
        </span>
      </div>
    );
  }

  // 1. Unauthenticated -> Redirect to Login
  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 2. Authenticated but no tenant association -> Redirect to Company Registration
  if (!tenantId) {
    return <Navigate to="/register" replace />;
  }

  const path = location.pathname;

  // 3. Root path redirect
  if (path === "/" || path === "") {
    return <Navigate to={getDefaultLandingPageForRole(role)} replace />;
  }

  // 4. Role-based Access Control (RBAC) permission check
  if (!isPageAllowedForRole(role, path)) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-center text-white font-sans">
        <div className="w-20 h-20 rounded-3xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-4xl mb-4 shadow-xl">
          🚫
        </div>
        <h1 className="text-2xl font-black text-rose-400">403 — Access Restricted</h1>
        <p className="text-sm text-slate-400 max-w-md mt-2 leading-relaxed">
          Your role (<span className="text-white font-bold">{role}</span>) does not have permission to access <code className="text-orange-400 bg-slate-800 px-2 py-0.5 rounded">{path}</code>.
        </p>
        <button
          onClick={() => window.location.href = getDefaultLandingPageForRole(role)}
          className="mt-6 px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shadow-lg shadow-orange-500/20"
        >
          Return to Allowed Workspace
        </button>
      </div>
    );
  }

  return children;
}
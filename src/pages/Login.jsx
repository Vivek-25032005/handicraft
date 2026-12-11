import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDefaultLandingPageForRole } from "../utils/roles";
import ThemeToggle from "../components/ThemeToggle";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, resetPassword, currentUser, tenantId, role, loading: authLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Forgot Password modal state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMsg, setResetMsg] = useState("");
  const [resetError, setResetError] = useState("");

  const from = location.state?.from?.pathname;

  // Redirect already-authenticated users with an active tenant away from /login
  useEffect(() => {
    if (!authLoading && currentUser && tenantId) {
      navigate(from || getDefaultLandingPageForRole(role), { replace: true });
    }
  }, [authLoading, currentUser, tenantId, role, from, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both your email and password.");
      return;
    }
    setLoading(true);

    try {
      const res = await login(trimmedEmail, password);
      const userRole = res.userProfile?.role || "Owner";
      navigate(from || getDefaultLandingPageForRole(userRole), { replace: true });
    } catch (err) {
      console.error("Login error:", err);
      let msg = "Invalid credentials. Please verify your email and password.";
      if (err.code === "auth/user-not-found" || err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
        msg = "Invalid email or password. Please try again.";
      } else if (err.code === "auth/invalid-email") {
        msg = "Please enter a valid email address.";
      } else if (err.code === "auth/user-disabled") {
        msg = "This account has been disabled. Please contact your administrator.";
      } else if (err.code === "auth/too-many-requests") {
        msg = "Too many failed attempts. Please try again later or reset your password.";
      } else if (err.code === "auth/network-request-failed") {
        msg = "Network error. Please check your internet connection and try again.";
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError("");
    const trimmedResetEmail = resetEmail.trim();
    if (!trimmedResetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedResetEmail)) {
      setResetError("Please provide a valid email address.");
      return;
    }
    setResetLoading(true);
    setResetMsg("");
    try {
      await resetPassword(trimmedResetEmail);
      setResetMsg("Password reset link has been dispatched to your email address.");
      setTimeout(() => {
        setShowForgotModal(false);
        setResetMsg("");
        setResetError("");
      }, 3500);
    } catch (err) {
      console.error("Reset password error:", err);
      if (err.code === "auth/invalid-email") {
        setResetError("Please enter a valid email address.");
      } else if (err.code === "auth/network-request-failed") {
        setResetError("Network error. Please check your connection and try again.");
      } else {
        setResetError(err.message || "Failed to send reset link.");
      }
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-4 sm:p-6 font-sans select-none transition-colors duration-200">
      <div className="w-full max-w-4xl flex flex-col md:flex-row rounded-3xl overflow-hidden shadow-2xl bg-[var(--bg-surface)] min-h-[520px] border border-[var(--border-color)] transition-colors duration-200">
        
        {/* ── Left Branding Panel ── */}
        <div className="preserve-dark hidden md:flex md:w-[42%] bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 flex-col items-center justify-between p-10 text-center text-white relative overflow-hidden select-none">
          <div className="absolute w-44 h-44 rounded-full bg-orange-500/10 -top-12 -right-12 blur-2xl pointer-events-none" />
          <div className="absolute w-32 h-32 rounded-full bg-blue-500/10 -bottom-10 -left-10 blur-xl pointer-events-none" />

          <div className="w-full text-left">
            <span className="px-3 py-1 rounded-full bg-orange-500/20 text-orange-400 text-[10px] font-extrabold uppercase tracking-widest border border-orange-500/30">
              SaaS ERP Platform
            </span>
          </div>

          <div className="flex flex-col items-center">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-4xl mb-4 shadow-xl shadow-orange-500/20 border border-amber-300/30">
              🏺
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white">Artisan Cloud</h2>
            <p className="text-xs text-slate-300 font-semibold leading-relaxed mt-2 max-w-[200px]">
              Multi-Tenant ERP for Handicraft Manufacturers & Exporters
            </p>
          </div>

          <div className="w-full space-y-2.5 text-left border-t border-slate-800/80 pt-6">
            {[
              "Multi-tenant company workspace",
              "Role-based access (Owner, Admin, Manager)",
              "Raw materials & BOM inventory",
              "Domestic GST & Export Invoicing"
            ].map((f) => (
              <div key={f} className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shadow-[0_0_6px_#fb923c]" />
                {f}
              </div>
            ))}
          </div>
        </div>

        {/* ── Right Form Panel ── */}
        <div className="w-full md:w-[58%] flex flex-col justify-center p-8 sm:p-12 bg-[var(--bg-surface)] text-[var(--text-primary)] relative transition-colors duration-200">
          <div className="flex items-center justify-between mb-6">
            <div className="text-left">
              <span className="text-[11px] font-extrabold text-orange-500 uppercase tracking-widest">
                Secure Sign In
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight mt-1">
                Sign in to Artisan Cloud
              </h1>
              <p className="text-xs text-[var(--text-secondary)] font-medium mt-1">
                Access your manufacturing, inventory & export portal
              </p>
            </div>
            <div className="self-start">
              <ThemeToggle />
            </div>
          </div>

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 text-xs font-bold text-rose-700 dark:text-rose-300 mb-4 flex items-center gap-2 text-left">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={16} height={16} className="flex-shrink-0">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="text-left">
              <label className="block text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest mb-1.5">
                Work Email Address
              </label>
              <input
                id="login-email"
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 rounded-xl text-sm font-semibold text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition-all"
                required
                autoComplete="email"
              />
            </div>

            <div className="text-left">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetError("");
                    setResetMsg("");
                    setShowForgotModal(true);
                  }}
                  className="text-[11px] font-bold text-orange-500 hover:text-orange-600 hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your account password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-4 pr-12 py-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 rounded-xl text-sm font-semibold text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition-all"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1.5 cursor-pointer"
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.584 10.587a2 2 0 002.828 2.826M9.363 5.365A9.466 9.466 0 0112 5c4.478 0 8.268 2.943 9.543 7a9.97 9.97 0 01-1.563 3.029m-2.14 2.14A9.455 9.455 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 012.238-3.797" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              id="login-submit-btn"
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white text-sm font-extrabold rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all active:scale-95 disabled:opacity-50 cursor-pointer select-none"
            >
              {loading ? "Verifying Credentials..." : "Sign In to Workspace"}
            </button>
          </form>

          {/* Registration Link */}
          <div className="mt-8 pt-6 border-t border-[var(--border-color)] text-center text-xs text-[var(--text-secondary)] font-semibold">
            <span>New manufacturing enterprise? </span>
            <Link
              to="/register"
              className="font-extrabold text-orange-600 hover:text-orange-700 hover:underline"
            >
              Register Company
            </Link>
          </div>
        </div>

      </div>

      {/* ── Forgot Password Modal ── */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[var(--border-color)] text-left">
            <h3 className="text-lg font-black text-[var(--text-primary)]">Reset Your Password</h3>
            <p className="text-xs text-[var(--text-secondary)] font-medium mt-1 mb-4">
              Enter your work email address and we will dispatch a secure password reset link.
            </p>

            {resetError && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-400 mb-4">
                ⚠️ {resetError}
              </div>
            )}

            {resetMsg ? (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-4">
                ✓ {resetMsg}
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="name@company.com"
                    required
                    className="w-full px-4 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-sm font-semibold outline-none focus:border-orange-500 text-[var(--text-primary)]"
                  />
                </div>
                <div className="flex gap-2 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(false);
                      setResetError("");
                      setResetMsg("");
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shadow-md shadow-orange-500/20"
                  >
                    {resetLoading ? "Sending..." : "Send Reset Link"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
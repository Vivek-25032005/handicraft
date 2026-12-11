import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDefaultLandingPageForRole } from "../utils/roles";
import ThemeToggle from "../components/ThemeToggle";

export default function Register() {
  const navigate = useNavigate();
  const { registerCompany, currentUser, tenantId, role, loading: authLoading } = useAuth();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    companyName: "",
    businessType: "Wooden Handicrafts & Furniture",
    country: "India",
    currency: "INR",
    phone: "",
    gstin: "",
    iec: ""
  });

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Redirect already-authenticated users who already have a tenant workspace
  useEffect(() => {
    if (!authLoading && currentUser && tenantId) {
      navigate(getDefaultLandingPageForRole(role), { replace: true });
    }
  }, [authLoading, currentUser, tenantId, role, navigate]);

  const handleNext = (e) => {
    e.preventDefault();
    setError("");

    if (step === 1) {
      if (!formData.fullName.trim() || !formData.email.trim() || !formData.password) {
        setError("Please complete all personal account fields.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        setError("Please enter a valid work email address.");
        return;
      }
      if (formData.password.length < 6) {
        setError("Password must be at least 6 characters long.");
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      setStep(2);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.companyName.trim()) {
      setError("Please provide your official company / enterprise name.");
      return;
    }

    setLoading(true);
    try {
      await registerCompany({
        companyName: formData.companyName,
        fullName: formData.fullName,
        email: formData.email,
        password: formData.password,
        phone: formData.phone,
        businessType: formData.businessType,
        country: formData.country,
        currency: formData.currency,
        gstin: formData.gstin,
        iec: formData.iec
      });

      navigate("/dashboard", { replace: true });
    } catch (err) {
      console.error("Company registration failed:", err);
      let msg = "Failed to register company. Please try again.";
      if (err.code === "auth/email-already-in-use") {
        msg = "This email address is already associated with another account. Please sign in instead.";
      } else if (err.code === "auth/weak-password") {
        msg = "Password is too weak. Please choose a stronger password (at least 6 characters).";
      } else if (err.code === "auth/invalid-email") {
        msg = "Please enter a valid email address.";
      } else if (err.code === "auth/network-request-failed") {
        msg = "Network error. Please check your internet connection and try again.";
      } else if (err.code === "permission-denied") {
        msg = "Workspace provisioning was blocked by security rules. Please try again or contact support.";
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-4 sm:p-6 font-sans select-none transition-colors duration-200">
      <div className="w-full max-w-3xl bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-3xl overflow-hidden shadow-2xl border border-[var(--border-color)] flex flex-col p-8 sm:p-12 transition-colors duration-200">
        
        {/* Header with Step Indicator & Theme Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[var(--border-color)] gap-4">
          <div>
            <span className="text-[11px] font-extrabold text-orange-600 uppercase tracking-widest">
              Enterprise Onboarding
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight mt-1">
              Register Your Company
            </h1>
            <p className="text-xs text-[var(--text-secondary)] font-medium mt-1">
              Establish a dedicated multi-tenant manufacturing workspace
            </p>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <div className="flex items-center gap-2">
              <div className={`px-3 py-1 rounded-full text-xs font-black transition-all ${step === 1 ? "bg-orange-500 text-white shadow-md shadow-orange-500/30" : "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"}`}>
                Step 1: Account
              </div>
              <span className="text-[var(--text-muted)] font-bold">→</span>
              <div className={`px-3 py-1 rounded-full text-xs font-black transition-all ${step === 2 ? "bg-orange-500 text-white shadow-md shadow-orange-500/30" : "bg-[var(--bg-secondary)] text-[var(--text-secondary)]"}`}>
                Step 2: Profile
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Step 1: Owner Account Credentials */}
        {step === 1 && (
          <form onSubmit={handleNext} className="mt-6 space-y-4 text-left">
            <div>
              <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                Owner / Managing Director Name *
              </label>
              <input
                type="text"
                value={formData.fullName}
                onChange={(e) => handleChange("fullName", e.target.value)}
                placeholder="e.g. Rajesh Sharma"
                autoComplete="name"
                required
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:bg-white outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                Official Work Email *
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => handleChange("email", e.target.value)}
                placeholder="director@artisanwoodworks.com"
                autoComplete="email"
                required
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:bg-white outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                  Password *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={formData.password}
                    onChange={(e) => handleChange("password", e.target.value)}
                    placeholder="Min. 6 characters"
                    autoComplete="new-password"
                    required
                    className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:bg-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1 cursor-pointer"
                  >
                    {showPassword ? "👁️" : "👁️‍🗨️"}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                  Confirm Password *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={formData.confirmPassword}
                    onChange={(e) => handleChange("confirmPassword", e.target.value)}
                    placeholder="Repeat password"
                    autoComplete="new-password"
                    required
                    className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:bg-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((s) => !s)}
                    aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1 cursor-pointer"
                  >
                    {showConfirmPassword ? "👁️" : "👁️‍🗨️"}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-between">
              <Link to="/login" className="text-xs font-bold text-slate-500 hover:text-orange-600">
                Already registered? Sign In
              </Link>

              <button
                type="submit"
                className="px-6 py-3 bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-orange-500/20 active:scale-95 transition-all cursor-pointer"
              >
                Proceed to Company Profile →
              </button>
            </div>
          </form>
        )}

        {/* Step 2: Company & Enterprise Details */}
        {step === 2 && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
            <div>
              <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                Official Company / Enterprise Name *
              </label>
              <input
                type="text"
                value={formData.companyName}
                onChange={(e) => handleChange("companyName", e.target.value)}
                placeholder="e.g. Royal Heritage Handicrafts Pvt Ltd"
                autoComplete="organization"
                required
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:bg-white outline-none"
              />
              <span className="text-[10px] text-slate-400 font-medium mt-1 block">
                A unique, isolated tenant workspace will be generated automatically.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                  Manufacturing Sector / Business Type
                </label>
                <select
                  value={formData.businessType}
                  onChange={(e) => handleChange("businessType", e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:border-orange-500 focus:bg-white outline-none"
                >
                  <option value="Wooden Handicrafts & Furniture">Wooden Handicrafts & Furniture</option>
                  <option value="Brass & Metal Crafts">Brass & Metal Crafts</option>
                  <option value="Marble & Stone Crafts">Marble & Stone Crafts</option>
                  <option value="Handmade Textiles & Rugs">Handmade Textiles & Rugs</option>
                  <option value="Pottery & Ceramic Decor">Pottery & Ceramic Decor</option>
                  <option value="Multi-Material Export House">Multi-Material Export House</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                  Operating Base Currency
                </label>
                <select
                  value={formData.currency}
                  onChange={(e) => handleChange("currency", e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:border-orange-500 focus:bg-white outline-none"
                >
                  <option value="INR">Indian Rupee (INR ₹)</option>
                  <option value="USD">US Dollar (USD $)</option>
                  <option value="EUR">Euro (EUR €)</option>
                  <option value="GBP">British Pound (GBP £)</option>
                  <option value="AED">UAE Dirham (AED)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                  Contact Phone
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  placeholder="+91 9876543210"
                  autoComplete="tel"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:bg-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                  GSTIN (Optional)
                </label>
                <input
                  type="text"
                  value={formData.gstin}
                  onChange={(e) => handleChange("gstin", e.target.value.toUpperCase())}
                  placeholder="27ABCDE1234F1Z5"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:bg-white outline-none uppercase"
                />
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-slate-600 uppercase tracking-widest mb-1.5">
                  IEC Code (Export)
                </label>
                <input
                  type="text"
                  value={formData.iec}
                  onChange={(e) => handleChange("iec", e.target.value.toUpperCase())}
                  placeholder="0512345678"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:bg-white outline-none uppercase"
                />
              </div>
            </div>

            <div className="pt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
              >
                ← Back to Account
              </button>

              <button
                type="submit"
                disabled={loading}
                className="px-8 py-3 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-orange-500/25 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Creating Tenant Workspace..." : "Complete Registration & Launch"}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../services/firebase";
import { getDefaultLandingPage } from "../utils/permissions";

export default function Login() {
    const navigate = useNavigate();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        
        try {
            if (username.trim() === "admin" && password === "admin@7878") {
                localStorage.setItem("role", "Admin");
                localStorage.setItem("token", "mock_jwt_token_admin_9999");
                localStorage.setItem("staffName", "Administrator");
                navigate(getDefaultLandingPage("Admin"));
            } else {
                // Staff login by phone number
                const staffQuery = query(collection(db, "staff"), where("phone", "==", username.trim()));
                const querySnapshot = await getDocs(staffQuery);

                if (!querySnapshot.empty) {
                    const staffDoc = querySnapshot.docs[0];
                    const staffData = staffDoc.data();

                    if (staffData.status !== "Active") {
                        setError("Account is inactive. Please contact the administrator.");
                        setLoading(false);
                        return;
                    }

                    const storedPassword = staffData.password || staffData.passwordHash || "";
                    if (password === storedPassword) {
                        localStorage.setItem("role", staffData.role);
                        localStorage.setItem("token", `mock_jwt_token_staff_${staffDoc.id}`);
                        localStorage.setItem("staffName", staffData.name);
                        localStorage.setItem("staffPhone", staffData.phone);
                        navigate(getDefaultLandingPage(staffData.role));
                    } else {
                        setError("Invalid credentials.");
                        setLoading(false);
                    }
                } else {
                    setError("Invalid credentials.");
                    setLoading(false);
                }
            }
        } catch (err) {
            console.error("Login error:", err);
            setError("An error occurred during sign in. Please try again.");
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center p-4 font-sans select-none">
            <div className="w-full max-w-4xl flex flex-col md:flex-row rounded-3xl overflow-hidden shadow-2xl shadow-orange-500/5 bg-white min-h-[520px] border border-slate-100/50">

                {/* ── Left Brand Panel (Hidden on mobile) */}
                <div className="hidden md:flex md:w-[42%] bg-gradient-to-b from-indigo-950 via-amber-950 to-orange-600 flex-col items-center justify-center p-12 text-center text-white relative overflow-hidden select-none">
                    <div className="absolute w-44 h-44 rounded-full bg-orange-500/10 -top-12 -right-12 blur-2xl" />
                    <div className="absolute w-32 h-32 rounded-full bg-white/5 -bottom-10 -left-10 blur-xl" />
                    
                    <div className="w-24 h-24 rounded-full bg-white/5 border-2 border-white/10 flex items-center justify-center text-4xl mb-6 shadow-xl animate-pulse">
                        🍽️
                    </div>
                    <div className="text-4xl font-black tracking-widest mb-2 text-white">RMS</div>
                    <div className="text-xs opacity-75 font-semibold leading-relaxed max-w-[180px]">
                        Restaurant Management System
                    </div>
                    
                    <div className="mt-8 text-left w-full space-y-3">
                        {['POS Billing & Orders', 'Kitchen Display (KOT)', 'Staff & Role Management', 'Menu & Table Control', 'Reports & Analytics'].map(f => (
                            <div key={f} className="flex items-center gap-3 text-xs font-bold opacity-90">
                                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shadow-[0_0_8px_#f97316]" />
                                {f}
                            </div>
                        ))}
                    </div>
                </div>

                {/* ── Right Form Panel */}
                <div className="w-full md:w-[58%] flex flex-col justify-center p-8 sm:p-12 bg-white">
                    {/* Mobile top logo (Shown only on mobile) */}
                    <div className="block md:hidden text-center mb-6">
                        <div className="text-4xl">🍽️</div>
                        <div className="text-2xl font-black text-slate-800 mt-1">RMS</div>
                        <div className="text-xs text-orange-500 font-bold uppercase tracking-wider">
                            Restaurant Management System
                        </div>
                    </div>

                    <div className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight mb-1 text-left">
                        Welcome Back!
                    </div>
                    <div className="text-xs sm:text-sm text-slate-400 font-semibold mb-8 text-left">
                        Sign in to your restaurant dashboard
                    </div>

                    {error && (
                        <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs font-bold text-red-600 mb-4 flex items-center gap-2 text-left">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={16} height={16} className="flex-shrink-0">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                            </svg>
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-4">
                        <div className="text-left">
                            <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                                Username / Email
                            </label>
                            <input
                                id="login-username"
                                type="text"
                                placeholder="Enter username or phone number"
                                value={username}
                                onChange={e => setUsername(e.target.value)}
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 focus:bg-white rounded-xl text-sm font-semibold text-slate-800 placeholder-slate-400 outline-none transition-all duration-200"
                                required
                                autoComplete="username"
                            />
                        </div>

                        <div className="text-left">
                            <label className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5">
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    id="login-password"
                                    type={showPassword ? "text" : "password"}
                                    placeholder="Enter password"
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10 focus:bg-white rounded-xl text-sm font-semibold text-slate-800 placeholder-slate-400 outline-none transition-all duration-200"
                                    required
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(s => !s)}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-orange-500 transition-colors p-1"
                                >
                                    {showPassword ? (
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} width={20} height={20}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                                        </svg>
                                    ) : (
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} width={20} height={20}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-xs font-bold text-slate-500 my-4">
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                                <input type="checkbox" className="accent-orange-500 w-4 h-4 rounded cursor-pointer" />
                                Remember me
                            </label>
                            <a href="#" className="text-orange-500 hover:underline">Forgot Password?</a>
                        </div>

                        <button
                            id="login-btn"
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white text-sm font-extrabold rounded-xl shadow-lg shadow-orange-500/20 hover:shadow-orange-500/35 transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed select-none cursor-pointer"
                        >
                            {loading ? '⏳ Signing in...' : '🔑 Sign In'}
                        </button>
                    </form>

                    <div className="text-center text-[10px] text-slate-300 font-medium mt-8">
                        © 2025 RMS — Restaurant Management System
                    </div>
                </div>

            </div>
        </div>
    );
}
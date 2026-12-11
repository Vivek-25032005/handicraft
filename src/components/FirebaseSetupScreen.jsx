import React, { useState } from 'react';

export default function FirebaseSetupScreen({ status }) {
    const [copied, setCopied] = useState(false);

    const envTemplate = `# =============================================================================
# Handicraft Manufacturing SaaS — Firebase Configuration (.env.local)
# =============================================================================
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project-id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_web_app_id
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
`;

    const handleCopy = () => {
        navigator.clipboard.writeText(envTemplate);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100 flex items-center justify-center p-4 sm:p-6 font-sans">
            <div className="w-full max-w-3xl bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-10 shadow-2xl shadow-indigo-950/50 backdrop-blur-xl relative overflow-hidden">
                
                {/* Background decorative ambient glows */}
                <div className="absolute w-72 h-72 rounded-full bg-orange-500/10 -top-24 -right-24 blur-3xl pointer-events-none" />
                <div className="absolute w-72 h-72 rounded-full bg-indigo-500/10 -bottom-24 -left-24 blur-3xl pointer-events-none" />

                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-bold uppercase tracking-wider mb-2">
                            <span>🛡️ Phase 1 Safe Mode</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                            Handicraft Manufacturing SaaS
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-400 font-medium mt-1">
                            Environment Setup & Isolation Barrier Active
                        </p>
                    </div>

                    <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        Old Project Disconnected
                    </div>
                </div>

                {/* Status Notice Card */}
                <div className="my-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs sm:text-sm font-medium flex items-start gap-3">
                    <span className="text-lg">⚠️</span>
                    <div className="space-y-1">
                        <p className="font-bold text-amber-200">
                            {status?.isForbiddenProject
                                ? "Forbidden Legacy Project Detected"
                                : "Awaiting New Firebase Project Configuration"}
                        </p>
                        <p className="text-amber-300/80 leading-relaxed text-xs">
                            {status?.reason ||
                                "To protect the live restaurant software (Swastik Restro Billing), the application will not connect to the legacy Firebase project. Please configure your new dedicated Firebase project below."}
                        </p>
                    </div>
                </div>

                {/* Missing Environment Variables Breakdown */}
                {status?.missing && status.missing.length > 0 && (
                    <div className="mb-6 p-4 rounded-2xl bg-rose-950/30 border border-rose-500/20 text-xs">
                        <span className="font-bold text-rose-300 uppercase tracking-wider block mb-2">
                            Missing Required Keys in .env / .env.local:
                        </span>
                        <div className="flex flex-wrap gap-2">
                            {status.missing.map((key) => (
                                <span
                                    key={key}
                                    className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-200 font-mono text-[11px] font-semibold"
                                >
                                    {key}
                                </span>
                            ))}
                        </div>
                    </div>
                )}

                {/* Step-by-Step Instructions */}
                <div className="space-y-4 my-6">
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300">
                        Setup Steps for New Firebase Project:
                    </h2>
                    
                    <ol className="space-y-3 text-xs sm:text-sm text-slate-300 font-medium list-decimal list-inside pl-1">
                        <li>
                            Go to{" "}
                            <a
                                href="https://console.firebase.google.com/"
                                target="_blank"
                                rel="noreferrer"
                                className="text-orange-400 underline hover:text-orange-300 font-semibold"
                            >
                                Firebase Console
                            </a>{" "}
                            and create a new project (e.g. <code className="text-orange-300 bg-slate-800 px-1.5 py-0.5 rounded">handicraft-mfg-saas</code>).
                        </li>
                        <li>
                            Enable <strong>Cloud Firestore</strong> and <strong>Firebase Authentication</strong> (Email/Password).
                        </li>
                        <li>
                            Register a Web App in Project Settings, and copy the config parameters.
                        </li>
                        <li>
                            Create a <code className="text-emerald-300 bg-slate-800 px-1.5 py-0.5 rounded">.env.local</code> file in the project root and paste the values below.
                        </li>
                    </ol>
                </div>

                {/* Copyable Environment Template Box */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                        <span>Environment Template (.env.local)</span>
                        <button
                            type="button"
                            onClick={handleCopy}
                            className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold transition-all shadow-md shadow-orange-500/20 active:scale-95 cursor-pointer text-xs flex items-center gap-1.5"
                        >
                            {copied ? "✓ Copied to Clipboard" : "📋 Copy Template"}
                        </button>
                    </div>

                    <pre className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-slate-300 text-[11px] sm:text-xs font-mono overflow-x-auto select-all leading-relaxed">
                        {envTemplate}
                    </pre>
                </div>

                {/* Footer notes */}
                <div className="mt-8 pt-4 border-t border-slate-800 text-center text-[11px] text-slate-500 font-medium">
                    Once <code className="text-slate-400">.env.local</code> is saved, Vite will hot-reload and activate Phase 2 (Authentication & Multi-Tenant Onboarding).
                </div>

            </div>
        </div>
    );
}

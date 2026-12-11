import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// ─────────────────────────────────────────────────────────────────────────────
// Handicraft Manufacturing SaaS — Dedicated Firebase Configuration
// Project: handicraft-mfg-saas
// ─────────────────────────────────────────────────────────────────────────────

const env = import.meta.env || {};

// Dedicated Firebase project configuration for Handicraft SaaS
const defaultSaaSConfig = {
  apiKey: "AIzaSyBRsIX8jA7zbsOC8J61UAMZjhUwMFtTQBk",
  authDomain: "handicraft-mfg-saas.firebaseapp.com",
  projectId: "handicraft-mfg-saas",
  storageBucket: "handicraft-mfg-saas.firebasestorage.app",
  messagingSenderId: "941686515849",
  appId: "1:941686515849:web:d403e97f5a2b397c1a3e58"
};

const FORBIDDEN_LEGACY_PROJECT_IDS = [
  "swastikrestrobill",
  "swastikrestrobill.firebaseapp.com"
];

export const checkFirebaseConfig = () => {
  const apiKey = env.VITE_FIREBASE_API_KEY || defaultSaaSConfig.apiKey;
  const projectId = env.VITE_FIREBASE_PROJECT_ID || defaultSaaSConfig.projectId;
  const authDomain = env.VITE_FIREBASE_AUTH_DOMAIN || defaultSaaSConfig.authDomain;
  const appId = env.VITE_FIREBASE_APP_ID || defaultSaaSConfig.appId;

  // Block any accidental use of the old restaurant project
  if (
    projectId &&
    FORBIDDEN_LEGACY_PROJECT_IDS.includes(projectId.trim().toLowerCase())
  ) {
    return {
      isConfigured: false,
      isForbiddenProject: true,
      reason: `SECURITY ALERT: Connection to legacy restaurant project ('${projectId}') is strictly forbidden in Handicraft-SaaS.`
    };
  }

  const activeConfig = {
    apiKey,
    authDomain,
    projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || defaultSaaSConfig.storageBucket,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || defaultSaaSConfig.messagingSenderId,
    appId,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || ""
  };

  return {
    isConfigured: true,
    isForbiddenProject: false,
    config: activeConfig
  };
};

export const configStatus = checkFirebaseConfig();
export const isFirebaseConfigured = configStatus.isConfigured;

// Initialize Firebase App
export const app = getApps().length === 0 
  ? initializeApp(configStatus.config) 
  : getApp();

import { getStorage, connectStorageEmulator } from "firebase/storage";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";
import { connectFirestoreEmulator } from "firebase/firestore";
import { connectAuthEmulator } from "firebase/auth";

// Initialize Cloud Firestore, Authentication, Storage, and Functions
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

export const isLocalDemoMode = env.VITE_USE_FIREBASE_EMULATOR === "true";

// Connect to local emulators when explicitly flagged in test or dev environment
if (isLocalDemoMode) {
  const host = env.VITE_FIREBASE_EMULATOR_HOST || "127.0.0.1";
  try {
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
    connectFunctionsEmulator(functions, host, 5001);
    connectStorageEmulator(storage, host, 9199);
    console.log(
      "%c[LOCAL DEMO MODE ACTIVE] Traffic routed exclusively to local Firebase Emulators (9099, 8080, 5001, 9199). Zero cloud usage.",
      "background: #ea580c; color: white; font-weight: bold; padding: 4px 8px; border-radius: 4px;"
    );
  } catch (err) {
    if (!err.message?.includes("already") && !err.message?.includes("default")) {
      console.error("[CRITICAL SAFETY ERROR] Failed to connect to local emulators:", err);
      throw new Error(`[SAFETY LOCK] Emulator mode is enabled but emulator connection failed: ${err.message}. Accidental live cloud connection blocked.`, { cause: err });
    }
  }
}

console.log(`[Firebase] Configured for project: ${configStatus.config.projectId} (Local Demo Mode: ${isLocalDemoMode ? "ON" : "OFF"})`);


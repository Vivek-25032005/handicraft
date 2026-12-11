import React, { useState } from "react";
import { isLocalDemoMode } from "../services/firebase";

export default function LocalDemoIndicator() {
  const [collapsed, setCollapsed] = useState(false);

  if (!isLocalDemoMode) {
    return null;
  }

  if (collapsed) {
    return (
      <div
        id="local-demo-badge"
        onClick={() => setCollapsed(false)}
        style={{
          position: "fixed",
          bottom: "16px",
          right: "16px",
          zIndex: 99999,
          background: "linear-gradient(135deg, #0f172a, #1e293b)",
          color: "#f8fafc",
          padding: "6px 12px",
          borderRadius: "9999px",
          border: "1px solid #f97316",
          boxShadow: "0 4px 12px rgba(249, 115, 22, 0.3)",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          cursor: "pointer",
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "0.5px"
        }}
        title="Click to expand Local Demo Mode details"
      >
        <span
          style={{
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            backgroundColor: "#22c55e",
            boxShadow: "0 0 8px #22c55e",
            display: "inline-block"
          }}
        />
        <span>LOCAL DEMO MODE</span>
      </div>
    );
  }

  return (
    <div
      id="local-demo-banner"
      style={{
        width: "100%",
        background: "linear-gradient(90deg, #1e293b 0%, #0f172a 100%)",
        borderBottom: "2px solid #f97316",
        color: "#f8fafc",
        padding: "6px 16px",
        fontSize: "12px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.25)",
        zIndex: 99998,
        position: "relative"
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span
            style={{
              width: "9px",
              height: "9px",
              borderRadius: "50%",
              backgroundColor: "#22c55e",
              boxShadow: "0 0 10px #22c55e",
              display: "inline-block"
            }}
          />
          <span
            style={{
              background: "#f97316",
              color: "#ffffff",
              padding: "2px 8px",
              borderRadius: "4px",
              fontWeight: 800,
              fontSize: "10.5px",
              letterSpacing: "0.5px"
            }}
          >
            LOCAL DEMO MODE
          </span>
        </div>

        <span style={{ color: "#cbd5e1" }}>
          Running offline on Firebase Emulators:{" "}
          <strong style={{ color: "#38bdf8" }}>Auth: 9099</strong> |{" "}
          <strong style={{ color: "#38bdf8" }}>Firestore: 8080</strong> |{" "}
          <strong style={{ color: "#38bdf8" }}>Functions: 5001</strong> |{" "}
          <strong style={{ color: "#38bdf8" }}>Storage: 9199</strong>
        </span>

        <span
          style={{
            background: "rgba(34, 197, 94, 0.15)",
            border: "1px solid rgba(34, 197, 94, 0.4)",
            color: "#4ade80",
            padding: "1px 6px",
            borderRadius: "4px",
            fontSize: "10.5px",
            fontWeight: 600
          }}
        >
          Zero Cloud / Free Spark Tier
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <a
          href="http://127.0.0.1:4000"
          target="_blank"
          rel="noreferrer"
          style={{
            color: "#fdba74",
            textDecoration: "underline",
            fontSize: "11px",
            fontWeight: 600
          }}
        >
          Open Emulator UI (:4000)
        </a>
        <button
          onClick={() => setCollapsed(true)}
          style={{
            background: "transparent",
            border: "none",
            color: "#94a3b8",
            cursor: "pointer",
            padding: "2px 6px",
            fontSize: "13px",
            borderRadius: "4px",
            lineHeight: 1
          }}
          title="Minimize banner"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

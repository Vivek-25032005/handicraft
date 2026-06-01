import { useEffect, useState } from "react";
import { BrowserRouter } from "react-router-dom";
import AppRoutes from "./routes/AppRoutes";
import { migrateDataToFirestore } from "./services/dbMigrator";

function App() {
  const [seeding, setSeeding] = useState(true);

  useEffect(() => {
    async function initDb() {
      await migrateDataToFirestore();
      setSeeding(false);
    }
    initDb();
  }, []);

  if (seeding) {
    return (
      <div style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        backgroundColor: "#0f172a",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "'Inter', sans-serif"
      }}>
        <div style={{
          width: "48px",
          height: "48px",
          border: "4px solid rgba(249, 115, 22, 0.1)",
          borderTopColor: "#f97316",
          borderRadius: "50%",
          animation: "spin 1s linear infinite"
        }}></div>
        <span style={{
          fontSize: "11px",
          fontWeight: "800",
          color: "#94a3b8",
          marginTop: "18px",
          letterSpacing: "0.15em",
          textTransform: "uppercase"
        }}>Syncing Live Database...</span>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
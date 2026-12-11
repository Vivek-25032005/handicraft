import React from "react";
import { BrowserRouter } from "react-router-dom";
import AppRoutes from "./routes/AppRoutes";
import { isFirebaseConfigured, configStatus } from "./services/firebase";
import FirebaseSetupScreen from "./components/FirebaseSetupScreen";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import LocalDemoIndicator from "./components/LocalDemoIndicator";

function App() {
  // If the new SaaS Firebase project is not configured, show the safe setup screen
  if (!isFirebaseConfigured) {
    return (
      <ThemeProvider>
        <FirebaseSetupScreen status={configStatus} />
      </ThemeProvider>
    );
  }

  // Once configured, mount the ThemeProvider, AuthProvider and router
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <LocalDemoIndicator />
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
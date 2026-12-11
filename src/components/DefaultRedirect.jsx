import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDefaultLandingPageForRole } from "../utils/roles";

export default function DefaultRedirect() {
  const { role } = useAuth();
  return <Navigate to={getDefaultLandingPageForRole(role)} replace />;
}

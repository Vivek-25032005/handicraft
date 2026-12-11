import { createContext, useContext, useState, useEffect, useRef } from "react";
import { authService } from "../services/authService";
import { isPageAllowedForRole } from "../utils/roles";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [tenant, setTenant] = useState(null);
  const [loading, setLoading] = useState(true);
  const authActionInFlightRef = useRef(false);

  // Sync auth state listener
  useEffect(() => {
    const unsubscribe = authService.onAuthStateChange(async (user) => {
      // Avoid race conditions while login() or registerCompany() is actively provisioning/loading state
      if (authActionInFlightRef.current) {
        return;
      }
      if (user) {
        setCurrentUser(user);
        try {
          const tokenResult = await user.getIdTokenResult(true);
          let profile = await authService.getUserProfile(user.uid);
          if (!profile) {
            profile = {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName || user.email,
              tenantId: tokenResult.claims?.tenantId || null,
              role: tokenResult.claims?.isSuperAdmin ? "SuperAdmin" : (tokenResult.claims?.role || null),
              isSuperAdmin: !!tokenResult.claims?.isSuperAdmin,
              status: "active"
            };
          }
          setUserProfile(profile);

          const effectiveTenantId = profile.tenantId || tokenResult.claims?.tenantId;
          if (effectiveTenantId) {
            try {
              const tenantData = await authService.getTenantDetails(effectiveTenantId);
              setTenant(tenantData || { id: effectiveTenantId, companyName: profile.companyName || "Workspace" });
            } catch (tErr) {
              console.warn("[AuthContext] Warning fetching tenant details:", tErr);
              setTenant({ id: effectiveTenantId, companyName: profile.companyName || "Workspace" });
            }
          } else {
            setTenant(null);
          }
        } catch (err) {
          console.error("[AuthContext] Failed to load user profile:", err);
          setUserProfile(null);
          setTenant(null);
        }
      } else {
        setCurrentUser(null);
        setUserProfile(null);
        setTenant(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (email, password) => {
    authActionInFlightRef.current = true;
    setLoading(true);
    try {
      const res = await authService.loginUser(email, password);
      setCurrentUser(res.user);
      setUserProfile(res.userProfile);
      setTenant(res.tenant);
      return res;
    } finally {
      authActionInFlightRef.current = false;
      setLoading(false);
    }
  };

  const registerCompany = async (companyData) => {
    authActionInFlightRef.current = true;
    setLoading(true);
    try {
      const res = await authService.registerCompany(companyData);
      setCurrentUser(res.user);
      setUserProfile(res.userProfile);
      setTenant(res.tenant);
      return res;
    } finally {
      authActionInFlightRef.current = false;
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await authService.logoutUser();
      setCurrentUser(null);
      setUserProfile(null);
      setTenant(null);
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (email) => {
    return authService.resetPassword(email);
  };

  const role = userProfile?.isSuperAdmin ? "SuperAdmin" : (userProfile?.role || null);
  const tenantId = userProfile?.tenantId || tenant?.id || null;

  const hasRole = (allowedRoles) => {
    if (!role) return false;
    if (Array.isArray(allowedRoles)) {
      return allowedRoles.includes(role);
    }
    return role === allowedRoles;
  };

  const hasPermission = (path) => {
    return isPageAllowedForRole(role, path);
  };

  const value = {
    currentUser,
    userProfile,
    tenant,
    tenantId,
    role,
    loading,
    login,
    registerCompany,
    logout,
    resetPassword,
    hasRole,
    hasPermission
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export default AuthContext;

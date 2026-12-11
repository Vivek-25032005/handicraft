import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  deleteDoc,
  updateDoc,
  writeBatch
} from "firebase/firestore";
import { auth, db } from "./firebase";

// Helper to generate a clean, unique tenant ID slug
const generateTenantId = (name) => {
  const clean = (name || "company")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w-]+/g, "")
    .substring(0, 24);
  const suffix = Math.random().toString(36).substring(2, 6);
  return `${clean}-${suffix}`;
};

export const authService = {
  /**
   * Registers a new manufacturing company and sets up the Owner account.
   */
  registerCompany: async ({
    companyName,
    fullName,
    email,
    password,
    phone = "",
    businessType = "Handicrafts & Decor",
    country = "India",
    currency = "INR",
    gstin = "",
    iec = ""
  }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = fullName.trim();
    const trimmedCompany = companyName.trim();
    const trimmedPhone = phone.trim();

    let user = auth.currentUser;
    let createdNewAuthUser = false;

    // 1. Create user in Firebase Authentication (or reuse current un-onboarded user if matching)
    if (!user || user.email?.toLowerCase() !== normalizedEmail) {
      const cred = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
      user = cred.user;
      createdNewAuthUser = true;
    }

    let createdTenantId = null;
    let createdUserDoc = false;

    try {
      // Update display name
      await updateProfile(user, {
        displayName: trimmedName
      });

      const tenantId = generateTenantId(trimmedCompany);
      const now = new Date().toISOString();

      // 2. Create Tenant document first (required by Firestore security rules before /users/{uid})
      const tenantDoc = {
        id: tenantId,
        companyName: trimmedCompany,
        businessType,
        country,
        currency,
        gstin: gstin.trim(),
        iec: iec.trim(),
        ownerUid: user.uid,
        ownerEmail: normalizedEmail,
        plan: "Trial",
        subscriptionStatus: "trial",
        createdAt: now,
        updatedAt: now
      };
      await setDoc(doc(db, "tenants", tenantId), tenantDoc);
      createdTenantId = tenantId;

      // 3. Create User profile document
      const userDoc = {
        uid: user.uid,
        email: normalizedEmail,
        displayName: trimmedName,
        phone: trimmedPhone,
        tenantId,
        role: "Owner",
        status: "active",
        createdAt: now,
        updatedAt: now
      };
      await setDoc(doc(db, "users", user.uid), userDoc);
      createdUserDoc = true;

      // 4. Create Staff Member entry after /users/{uid} exists (required by Firestore security rules)
      const staffDoc = {
        uid: user.uid,
        email: normalizedEmail,
        name: trimmedName,
        phone: trimmedPhone,
        role: "Owner",
        department: "Executive Management",
        status: "active",
        addedAt: now
      };
      await setDoc(doc(db, "tenants", tenantId, "staff", user.uid), staffDoc);

      return {
        user,
        tenant: tenantDoc,
        userProfile: userDoc
      };
    } catch (err) {
      // Roll back partial Firestore/Auth provisioning so user can retry cleanly
      if (createdUserDoc && user) {
        await deleteDoc(doc(db, "users", user.uid)).catch(() => {});
      }
      if (createdTenantId) {
        await deleteDoc(doc(db, "tenants", createdTenantId)).catch(() => {});
      }
      if (createdNewAuthUser && user) {
        try {
          await user.delete();
        } catch (cleanupErr) {
          console.warn("[authService] Failed to roll back Auth user:", cleanupErr.message);
        }
      }
      throw err;
    }
  },

  /**
   * Signs in a user with email and password.
   */
  loginUser: async (email, password) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    const user = cred.user;

    // Refresh token to ensure any newly assigned custom claims (tenantId, role) are active
    const tokenResult = await user.getIdTokenResult(true);

    // Fetch user profile to get tenantId and role
    let userProfile = null;
    try {
      const profileSnap = await getDoc(doc(db, "users", user.uid));
      if (profileSnap.exists()) {
        userProfile = profileSnap.data();
      }
    } catch (profErr) {
      console.warn("[authService] Warning reading user profile:", profErr.message);
    }

    // Fallback to token claims if profile doc does not exist yet
    if (!userProfile) {
      userProfile = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email,
        tenantId: tokenResult.claims?.tenantId || null,
        role: tokenResult.claims?.isSuperAdmin ? "SuperAdmin" : (tokenResult.claims?.role || null),
        isSuperAdmin: !!tokenResult.claims?.isSuperAdmin,
        status: "active"
      };
    }

    if (userProfile.status === "disabled") {
      await signOut(auth);
      throw new Error("Your account has been deactivated. Please contact your company administrator.");
    }

    // Fetch tenant details safely
    let tenant = null;
    const effectiveTenantId = userProfile.tenantId || tokenResult.claims?.tenantId;
    if (effectiveTenantId) {
      try {
        const tenantSnap = await getDoc(doc(db, "tenants", effectiveTenantId));
        if (tenantSnap.exists()) {
          tenant = tenantSnap.data();
        }
      } catch (tenantErr) {
        console.warn("[authService] Warning reading tenant details:", tenantErr.message);
        tenant = { id: effectiveTenantId, companyName: userProfile.companyName || "Workspace" };
      }
    }

    return {
      user,
      userProfile,
      tenant
    };
  },

  /**
   * Signs out the current user.
   */
  logoutUser: async () => {
    await signOut(auth);
    localStorage.removeItem("role");
    localStorage.removeItem("token");
    localStorage.removeItem("staffName");
    localStorage.removeItem("staffPhone");
  },

  /**
   * Sends a password reset email.
   */
  resetPassword: async (email) => {
    return sendPasswordResetEmail(auth, email.trim().toLowerCase());
  },

  /**
   * Retrieves user profile from /users/{uid}.
   */
  getUserProfile: async (uid) => {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? snap.data() : null;
  },

  /**
   * Retrieves company tenant details from /tenants/{tenantId}.
   */
  getTenantDetails: async (tenantId) => {
    const snap = await getDoc(doc(db, "tenants", tenantId));
    return snap.exists() ? snap.data() : null;
  },

  /**
   * Retrieves all staff members of a given tenant.
   */
  getTenantStaff: async (tenantId) => {
    const snap = await getDocs(collection(db, "tenants", tenantId, "staff"));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  /**
   * Adds or invites a new staff member to a tenant.
   */
  addStaffMember: async (tenantId, staffData) => {
    const staffId = staffData.uid || `staff_${Date.now()}`;
    const payload = {
      uid: staffId,
      name: staffData.name.trim(),
      email: staffData.email.trim().toLowerCase(),
      phone: staffData.phone ? staffData.phone.trim() : "",
      role: staffData.role || "Manager",
      department: staffData.department || "Operations",
      shift: staffData.shift || "General",
      salaryMonthly: parseFloat(staffData.salaryMonthly) || 0,
      status: "active",
      addedAt: new Date().toISOString()
    };

    await setDoc(doc(db, "tenants", tenantId, "staff", staffId), payload);
    return { id: staffId, ...payload };
  },

  /**
   * Updates an existing staff member's role or status.
   */
  updateStaffMember: async (tenantId, staffId, fields) => {
    await updateDoc(doc(db, "tenants", tenantId, "staff", staffId), fields);
    const snap = await getDoc(doc(db, "tenants", tenantId, "staff", staffId));
    return { id: snap.id, ...snap.data() };
  },

  /**
   * Removes a staff member from the tenant roster.
   */
  removeStaffMember: async (tenantId, staffId) => {
    await deleteDoc(doc(db, "tenants", tenantId, "staff", staffId));
    return true;
  },

  /**
   * Listens to auth state changes.
   */
  onAuthStateChange: (callback) => {
    return onAuthStateChanged(auth, callback);
  }
};

export default authService;

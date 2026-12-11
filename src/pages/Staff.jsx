import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { authService } from "../services/authService";
import { ROLES, ROLE_CONFIG } from "../utils/roles";

const ROLE_OPTIONS = [
  ROLES.ADMIN,
  ROLES.MANAGER,
  ROLES.PRODUCTION,
  ROLES.INVENTORY,
  ROLES.SALES,
  ROLES.ACCOUNTS
];

const DEPARTMENTS = [
  "Executive Management",
  "Plant Operations",
  "Shop-Floor Woodcraft",
  "Metal & Brass Works",
  "Finishing & Polishing",
  "Warehouse & Raw Materials",
  "Export Sales & Logistics",
  "Accounts & Compliance"
];

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  role: ROLES.MANAGER,
  department: DEPARTMENTS[0],
  shift: "General Day (9 AM - 6 PM)",
  salaryMonthly: ""
};

export default function StaffManagement() {
  const { tenantId, role: currentRole, userProfile } = useAuth();
  const isAuthorizedToManage = currentRole === "Owner" || currentRole === "Admin";

  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState("All");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadStaff = async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const data = await authService.getTenantStaff(tenantId);
      setStaffList(data || []);
    } catch (err) {
      console.error("Failed to load tenant staff:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, [tenantId]);

  const handleAddStaff = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!formData.name.trim() || !formData.email.trim()) {
      setErrorMsg("Staff member name and email are required.");
      return;
    }

    setSaving(true);
    try {
      await authService.addStaffMember(tenantId, formData);
      setSuccessMsg(`Team member ${formData.name} added successfully.`);
      setShowModal(false);
      setFormData(emptyForm);
      loadStaff();
    } catch (err) {
      console.error("Failed to add staff member:", err);
      setErrorMsg(err.message || "Failed to add team member.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveStaff = async (staffMember) => {
    if (staffMember.role === "Owner") {
      alert("Company Owner account cannot be removed.");
      return;
    }

    if (!window.confirm(`Are you sure you want to remove ${staffMember.name}?`)) {
      return;
    }

    try {
      await authService.removeStaffMember(tenantId, staffMember.id);
      loadStaff();
    } catch (err) {
      console.error("Failed to remove staff:", err);
      alert("Failed to remove staff member.");
    }
  };

  // Filtered staff list
  const filteredStaff = staffList.filter((s) => {
    const matchesSearch =
      (s.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.phone || "").includes(searchQuery);
    const matchesRole = filterRole === "All" || s.role === filterRole;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] space-y-6 p-4 sm:p-6 lg:p-8 text-left font-sans transition-colors duration-200">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-extrabold text-orange-600 dark:text-orange-400 uppercase tracking-widest">
            Company Teams Directory
          </span>
          <h1 className="text-2xl font-black text-[var(--text-primary)] tracking-tight mt-0.5">
            Teams
          </h1>
          <p className="text-xs text-[var(--text-secondary)] font-medium">
            Manage factory supervisors, artisans, department heads, and roles
          </p>
        </div>

        {isAuthorizedToManage && (
          <button
            onClick={() => setShowModal(true)}
            className="px-5 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-orange-500/20 active:scale-95 transition-all cursor-pointer flex items-center gap-2 self-start sm:self-auto"
          >
            <span>+</span>
            <span>Invite Team Member</span>
          </button>
        )}
      </div>

      {successMsg && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-xl flex items-center justify-between">
          <span>✓ {successMsg}</span>
          <button onClick={() => setSuccessMsg("")} className="text-emerald-600 dark:text-emerald-400 font-black cursor-pointer">×</button>
        </div>
      )}

      {/* Role Counts Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {Object.entries(ROLES).map(([key, roleName]) => {
          const count = staffList.filter((s) => s.role === roleName).length;
          const conf = ROLE_CONFIG[roleName] || {};
          const isSelected = filterRole === roleName;
          return (
            <div
              key={roleName}
              onClick={() => setFilterRole(isSelected ? "All" : roleName)}
              className={`p-3 rounded-2xl border transition-all cursor-pointer select-none ${
                isSelected
                  ? "ring-2 ring-orange-500 bg-[var(--bg-surface)] border-orange-500 shadow-md"
                  : "bg-[var(--bg-surface)] border-[var(--border-color)] hover:border-orange-400/50"
              }`}
            >
              <div className="text-lg">{conf.emoji || "👤"}</div>
              <div className="text-base font-black text-[var(--text-primary)] mt-1">{count}</div>
              <div className="text-[10px] font-bold text-[var(--text-secondary)] truncate uppercase tracking-wider">
                {roleName}
              </div>
            </div>
          );
        })}
      </div>

      {/* Top Filter and Search Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[var(--bg-surface)] p-3.5 rounded-2xl border border-[var(--border-color)] shadow-sm">
        <div className="relative w-full sm:max-w-md">
          <input
            type="text"
            placeholder="Search by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs font-semibold text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] text-xs">🔍</span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest whitespace-nowrap">
            Filter:
          </span>
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="px-3 py-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs font-bold text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
          >
            <option value="All">All Roles ({staffList.length})</option>
            {Object.values(ROLES).map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Staff Cards Grid */}
      {loading ? (
        <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-color)] p-12 text-center text-[var(--text-secondary)] font-bold animate-pulse">
          Loading team members...
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-color)] p-12 text-center text-[var(--text-secondary)] font-semibold">
          No team members found matching your criteria.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredStaff.map((member) => {
            const conf = ROLE_CONFIG[member.role] || ROLE_CONFIG.Manager;
            const isOwner = member.role === "Owner";
            const initials = (member.name || member.email || "U").charAt(0).toUpperCase();

            return (
              <div
                key={member.id || member.uid}
                className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-color)] p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border flex items-center gap-1.5 bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20"
                    >
                      <span>{conf.emoji}</span>
                      <span>{member.role}</span>
                    </span>

                    {member.status === "active" ? (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Active
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-[var(--text-secondary)] bg-[var(--bg-secondary)] px-2 py-0.5 rounded-full border border-[var(--border-color)]">Inactive</span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 text-white font-black text-sm flex items-center justify-center flex-shrink-0 shadow-sm">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[var(--text-primary)] truncate">
                        {member.name}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] font-medium truncate">
                        {member.email}
                      </p>
                    </div>
                  </div>

                  {member.phone && (
                    <p className="text-xs text-[var(--text-secondary)] font-medium flex items-center gap-1.5 mt-2">
                      <span>📞</span>
                      <span>{member.phone}</span>
                    </p>
                  )}

                  <div className="mt-3 pt-3 border-t border-[var(--border-color)] space-y-1.5 text-[11px] text-[var(--text-secondary)] font-medium">
                    <div className="flex justify-between items-center">
                      <span>Department:</span>
                      <span className="text-[var(--text-primary)] font-bold truncate max-w-[150px]">{member.department || "General Operations"}</span>
                    </div>
                    {member.shift && (
                      <div className="flex justify-between items-center">
                        <span>Shift:</span>
                        <span className="text-[var(--text-primary)] font-bold">{member.shift}</span>
                      </div>
                    )}
                    {member.salaryMonthly > 0 && (
                      <div className="flex justify-between items-center">
                        <span>Monthly:</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">₹ {Number(member.salaryMonthly).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {isAuthorizedToManage && !isOwner && (
                  <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex justify-end">
                    <button
                      onClick={() => handleRemoveStaff(member)}
                      className="px-3 py-1 rounded-lg text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      Remove Member
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Invite Staff Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[var(--border-color)] text-left">
            <h2 className="text-xl font-black text-[var(--text-primary)] tracking-tight">
              Invite Team Member
            </h2>
            <p className="text-xs text-[var(--text-secondary)] font-medium mt-1 mb-5">
              Assign a role and department within your company workspace
            </p>

            {errorMsg && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-xl mb-4">
                ⚠️ {errorMsg}
              </div>
            )}

            <form onSubmit={handleAddStaff} className="space-y-4">
              <div>
                <label className="block text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Vikram Verma"
                  required
                  className="w-full px-4 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs font-semibold text-[var(--text-primary)] placeholder-[var(--text-secondary)] outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="vikram@company.com"
                  required
                  className="w-full px-4 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs font-semibold text-[var(--text-primary)] placeholder-[var(--text-secondary)] outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                    Role *
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs font-bold text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 9876543210"
                    className="w-full px-4 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs font-semibold text-[var(--text-primary)] placeholder-[var(--text-secondary)] outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                  Department
                </label>
                <select
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full px-3 py-2.5 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-xs font-bold text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-[var(--border-color)]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-orange-500/20"
                >
                  {saving ? "Adding..." : "Add to Roster"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

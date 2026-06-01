import React, { useState, useEffect } from 'react';
import { staffService } from '../services/api';

const ROLES = ['Admin', 'Manager', 'Cashier', 'Waiter', 'Chef', 'Kitchen Staff'];
const SHIFTS = ['Morning (6AM-2PM)', 'Afternoon (2PM-10PM)', 'Night (10PM-6AM)', 'Full Day'];

const ROLE_CONFIG = {
    Admin:          { color: '#7c3aed', bg: 'rgba(124,58,237,0.12)', emoji: '👑' },
    Manager:        { color: '#0ea5e9', bg: 'rgba(14,165,233,0.12)', emoji: '🧑‍💼' },
    Cashier:        { color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', emoji: '💳' },
    Waiter:         { color: '#10b981', bg: 'rgba(16,185,129,0.12)', emoji: '🍽️' },
    Chef:           { color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  emoji: '👨‍🍳' },
    'Kitchen Staff':{ color: '#f97316', bg: 'rgba(249,115,22,0.12)', emoji: '🔥' },
};

const DASHBOARD_ROLES = ['Chefs', 'Waiters', 'Cashiers', 'Managers'];

const emptyForm = {
    name: '', phone: '', email: '', password: '',
    role: 'Waiter', shift: SHIFTS[0], salary: '', address: '',
    joiningDate: new Date().toISOString().split('T')[0], status: 'Active'
};

export default function Staff() {
    const [staff, setStaff]             = useState([]);
    const [loading, setLoading]         = useState(true);
    const [showModal, setShowModal]     = useState(false);
    const [editTarget, setEditTarget]   = useState(null);
    const [form, setForm]               = useState(emptyForm);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterRole, setFilterRole]   = useState('All');
    const [filterStatus, setFilterStatus] = useState('All');
    const [deleteConfirm, setDeleteConfirm] = useState(null);
    const [saving, setSaving]           = useState(false);

    const fetchStaff = async () => {
        setLoading(true);
        try {
            const data = await staffService.getStaff();
            setStaff(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchStaff(); }, []);

    /* -------- derived stats -------- */
    const stats = {
        total:   staff.length,
        active:  staff.filter(s => s.status === 'Active').length,
        chefs:   staff.filter(s => s.role === 'Chef').length,
        waiters: staff.filter(s => s.role === 'Waiter').length,
        cashiers:staff.filter(s => s.role === 'Cashier').length,
        managers:staff.filter(s => s.role === 'Manager').length,
    };

    /* -------- filter -------- */
    const filtered = staff.filter(s => {
        const matchSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            s.phone.includes(searchQuery);
        const matchRole   = filterRole   === 'All' || s.role   === filterRole;
        const matchStatus = filterStatus === 'All' || s.status === filterStatus;
        return matchSearch && matchRole && matchStatus;
    });

    /* -------- handlers -------- */
    const openAdd = () => {
        setEditTarget(null);
        setForm(emptyForm);
        setShowModal(true);
    };

    const openEdit = (member) => {
        setEditTarget(member);
        setForm({ ...member });
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        setEditTarget(null);
    };

    const handleSave = async () => {
        if (!form.name.trim() || !form.phone.trim() || !form.role) return;
        setSaving(true);
        try {
            if (editTarget) {
                await staffService.updateStaff(editTarget.id, form);
            } else {
                await staffService.addStaff(form);
            }
            await fetchStaff();
            closeModal();
        } catch (err) {
            console.error(err);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        try {
            await staffService.deleteStaff(id);
            await fetchStaff();
        } catch (err) {
            console.error(err);
        } finally {
            setDeleteConfirm(null);
        }
    };

    const handleToggleStatus = async (member) => {
        const newStatus = member.status === 'Active' ? 'Inactive' : 'Active';
        try {
            await staffService.updateStaff(member.id, { ...member, status: newStatus });
            await fetchStaff();
        } catch (err) {
            console.error(err);
        }
    };

    const cardData = [
        { label: 'Total Staff',   value: stats.total,    color: '#6366f1', bg: 'rgba(99,102,241,0.08)',  icon: '👥' },
        { label: 'Active Today',  value: stats.active,   color: '#10b981', bg: 'rgba(16,185,129,0.08)', icon: '🟢' },
        { label: '👨‍🍳 Chefs',      value: stats.chefs,    color: '#ef4444', bg: 'rgba(239,68,68,0.08)',  icon: '' },
        { label: '🍽️ Waiters',     value: stats.waiters,  color: '#f59e0b', bg: 'rgba(245,158,11,0.08)', icon: '' },
        { label: '💳 Cashiers',   value: stats.cashiers, color: '#0ea5e9', bg: 'rgba(14,165,233,0.08)', icon: '' },
        { label: '🧑‍💼 Managers',   value: stats.managers, color: '#7c3aed', bg: 'rgba(124,58,237,0.08)', icon: '' },
    ];

    return (
        <div className="flex flex-col h-full bg-[#f4f7fe] p-4 sm:p-6 lg:p-8" style={{ fontFamily: "'Inter', sans-serif" }}>

            {/* ── Header ── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28, flexWrap: 'wrap', gap: 12 }}>
                <div>
                    <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                        Staff Directory
                    </h1>
                    <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: 13, fontWeight: 600 }}>
                        Manage employees, shifts, access control, and profiles
                    </p>
                </div>
                <button
                    id="add-staff-btn"
                    onClick={openAdd}
                    style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        background: 'linear-gradient(135deg,#f97316,#ea580c)',
                        color: '#fff', border: 'none', borderRadius: 12,
                        padding: '12px 22px', fontWeight: 800, fontSize: 13,
                        cursor: 'pointer', boxShadow: '0 4px 18px rgba(249,115,22,0.25)',
                        transition: 'transform .15s, box-shadow .15s',
                        textTransform: 'uppercase', letterSpacing: '0.5px'
                    }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(249,115,22,0.35)'; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 18px rgba(249,115,22,0.25)'; }}
                >
                    <span style={{ fontSize: 18 }}>+</span> Add Staff Member
                </button>
            </div>

            {/* ── Dashboard Cards ── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 16, marginBottom: 28 }}>
                {cardData.map((c, i) => (
                    <div key={i} style={{
                        background: '#fff', borderRadius: 18, padding: '20px 20px',
                        boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
                        borderLeft: `4px solid ${c.color}`,
                        transition: 'transform .2s',
                        cursor: 'default',
                        border: '1px solid rgba(226, 232, 240, 0.5)',
                        borderLeftWidth: '4px'
                    }}
                        onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-3px)'}
                        onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                        <div style={{ fontSize: 26, marginBottom: 8 }}>{c.label.split(' ')[0]}</div>
                        <div style={{ fontSize: 32, fontWeight: 800, color: c.color, lineHeight: 1 }}>{c.value}</div>
                        <div style={{ fontSize: 13, color: '#64748b', marginTop: 4, fontWeight: 700 }}>
                            {c.label.replace(/^[^\w\s]*\s*/u, '')}
                        </div>
                    </div>
                ))}
            </div>

            {/* ── Filters ── */}
            <div style={{
                background: '#fff', borderRadius: 16, padding: '16px 20px',
                boxShadow: '0 2px 12px rgba(0,0,0,0.04)', border: '1px solid rgba(226,232,240,0.5)', marginBottom: 24,
                display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center'
            }}>
                <input
                    id="staff-search"
                    type="text"
                    placeholder="🔍  Search by name or phone..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    style={{
                        flex: '1 1 220px', padding: '10px 14px', borderRadius: 10,
                        border: '1.5px solid #e2e8f0', fontSize: 14, outline: 'none',
                        transition: 'border-color .2s', background: '#f8fafc'
                    }}
                    onFocus={e => e.target.style.borderColor = '#f97316'}
                    onBlur={e => e.target.style.borderColor = '#e2e8f0'}
                />
                <select
                    id="filter-role"
                    value={filterRole}
                    onChange={e => setFilterRole(e.target.value)}
                    style={{ padding: '10px 14px', borderRadius: 10, border: '1.5px solid #e2e8f0', fontSize: 14, background: '#f8fafc', cursor: 'pointer', fontWeight: 600 }}
                >
                    <option value="All">All Roles</option>
                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <select
                    id="filter-status"
                    value={filterStatus}
                    onChange={e => setFilterStatus(e.target.value)}
                    style={{ padding: '10px 14px', borderRadius: 10, border: '1.5px solid #e2e8f0', fontSize: 14, background: '#f8fafc', cursor: 'pointer', fontWeight: 600 }}
                >
                    <option value="All">All Status</option>
                    <option value="Active">🟢 Active</option>
                    <option value="Inactive">🔴 Inactive</option>
                </select>
                <span style={{ fontSize: 13, color: '#64748b', marginLeft: 'auto', fontWeight: 600 }}>
                    Showing <b style={{ color: '#0f172a' }}>{filtered.length}</b> of {staff.length} staff
                </span>
            </div>

            {/* ── Staff Visual Grid ── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20, marginBottom: 28 }}>
                {loading ? (
                    <div className="rms-card-premium" style={{ gridColumn: '1 / -1', padding: 60, textAlign: 'center', color: '#94a3b8' }}>
                        <div style={{ fontSize: 40, marginBottom: 12 }}>⏳</div>
                        Loading staff data...
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="rms-card-premium" style={{ gridColumn: '1 / -1', padding: 60, textAlign: 'center', color: '#94a3b8' }}>
                        <div style={{ fontSize: 50, marginBottom: 12 }}>👥</div>
                        <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>No staff found</div>
                        <div style={{ fontSize: 13, marginTop: 6 }}>Add your first employee using the button above.</div>
                    </div>
                ) : (
                    filtered.map((member) => {
                        const rc = ROLE_CONFIG[member.role] || ROLE_CONFIG.Waiter;
                        return (
                            <div
                                key={member.id}
                                className="rms-card-premium"
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                    padding: '24px',
                                    position: 'relative',
                                    overflow: 'hidden',
                                    borderRadius: '24px',
                                    background: '#ffffff',
                                    border: '1px solid rgba(226, 232, 240, 0.8)',
                                    boxShadow: '0 10px 30px -10px rgba(15, 23, 42, 0.06)'
                                }}
                            >
                                {/* Top colored ribbon accent */}
                                <div style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    height: '6px',
                                    background: rc.color
                                }} />

                                <div>
                                    {/* Avatar & Header */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
                                        <div style={{
                                            width: 48, height: 48, borderRadius: '50%',
                                            background: `linear-gradient(135deg, ${rc.color}, ${rc.color}aa)`,
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontSize: 22, color: '#fff', fontWeight: 800,
                                            boxShadow: '0 4px 10px rgba(0,0,0,0.1)',
                                            flexShrink: 0
                                        }}>
                                            {rc.emoji || member.name.charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{member.name}</h4>
                                            <span style={{
                                                padding: '2px 10px', borderRadius: 20, fontSize: 10, fontWeight: 700,
                                                color: rc.color, background: rc.bg, display: 'inline-block', marginTop: 4,
                                                textTransform: 'uppercase', letterSpacing: '0.4px'
                                            }}>
                                                {member.role}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Info Block */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: '#475569', marginBottom: 20, borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 600, color: '#94a3b8' }}>Phone:</span>
                                            <span style={{ fontWeight: 700, fontFamily: 'monospace', color: '#0f172a' }}>{member.phone}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 600, color: '#94a3b8' }}>Shift:</span>
                                            <span style={{ fontWeight: 700, color: '#0f172a' }}>{member.shift || '—'}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 600, color: '#94a3b8' }}>Salary:</span>
                                            <span style={{ fontWeight: 800, color: '#0f172a' }}>{member.salary ? `₹${Number(member.salary).toLocaleString('en-IN')}` : '—'}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 600, color: '#94a3b8' }}>Email:</span>
                                            <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '170px', color: '#0f172a' }} title={member.email}>{member.email || '—'}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 600, color: '#94a3b8' }}>Joined:</span>
                                            <span style={{ fontWeight: 700, color: '#0f172a' }}>{member.joiningDate ? new Date(member.joiningDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Actions Block */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #f1f5f9', paddingTop: 14, gap: 10 }}>
                                    <button
                                        onClick={() => handleToggleStatus(member)}
                                        style={{
                                            padding: '6px 14px', borderRadius: 20, border: 'none',
                                            fontWeight: 700, fontSize: 11, cursor: 'pointer',
                                            background: member.status === 'Active' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                                            color: member.status === 'Active' ? '#059669' : '#dc2626',
                                            transition: 'all .2s'
                                        }}
                                    >
                                        {member.status === 'Active' ? '🟢 Active' : '🔴 Inactive'}
                                    </button>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <button
                                            onClick={() => openEdit(member)}
                                            style={{
                                                padding: '6px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0',
                                                background: '#fff', color: '#f97316', fontWeight: 700,
                                                fontSize: 11, cursor: 'pointer', transition: 'all .2s'
                                            }}
                                            onMouseEnter={e => { e.currentTarget.style.background = '#fff7ed'; e.currentTarget.style.borderColor = '#f97316'; }}
                                            onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
                                        >✏️ Edit</button>
                                        <button
                                            onClick={() => setDeleteConfirm(member)}
                                            style={{
                                                padding: '6px 12px', borderRadius: 8, border: '1.5px solid #fee2e2',
                                                background: '#fff', color: '#dc2626', fontWeight: 700,
                                                fontSize: 11, cursor: 'pointer', transition: 'all .2s'
                                            }}
                                            onMouseEnter={e => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#dc2626'; }}
                                            onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#fee2e2'; }}
                                        >🗑️ Delete</button>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* ── Add/Edit Modal ── */}
            {showModal && (
                <div style={{
                    position: 'fixed', inset: 0, zIndex: 1000,
                    background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
                }}>
                    <div style={{
                        background: '#fff', borderRadius: 24, width: '100%', maxWidth: 580,
                        boxShadow: '0 25px 80px rgba(0,0,0,0.2)', overflow: 'hidden',
                        animation: 'modalIn .25s ease-out', border: '1px solid rgba(0,0,0,0.05)'
                    }}>
                        {/* Modal Header */}
                        <div style={{
                            padding: '22px 28px', background: 'linear-gradient(135deg,#f97316,#ea580c)',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                        }}>
                            <div>
                                <h2 style={{ color: '#fff', margin: 0, fontSize: 18, fontWeight: 800 }}>
                                    {editTarget ? '✏️ Edit Staff Member' : '➕ Add New Staff'}
                                </h2>
                                <p style={{ color: 'rgba(255,255,255,0.78)', margin: '2px 0 0', fontSize: 13, fontWeight: 500 }}>
                                    {editTarget ? `Updating profile details for ${editTarget.name}` : 'Fill in the details below'}
                                </p>
                            </div>
                            <button onClick={closeModal} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>×</button>
                        </div>

                        {/* Modal Body */}
                        <div className="staff-modal-grid" style={{ padding: '24px 28px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 20px', maxHeight: '65vh', overflowY: 'auto' }}>
                            {[
                                { label: 'Full Name *', key: 'name',    type: 'text',     placeholder: 'e.g. Ravi Kumar',         col: 2 },
                                { label: 'Phone *',     key: 'phone',   type: 'tel',      placeholder: '10-digit phone',           col: 1 },
                                { label: 'Email',       key: 'email',   type: 'email',    placeholder: 'email@example.com',        col: 1 },
                                { label: 'Password',    key: 'password',type: 'password', placeholder: 'Login password',           col: 1 },
                                { label: 'Salary (₹)',  key: 'salary',  type: 'number',   placeholder: 'Monthly salary',           col: 1 },
                                { label: 'Joining Date',key: 'joiningDate',type:'date',   placeholder: '',                         col: 1 },
                                { label: 'Address',     key: 'address', type: 'text',     placeholder: 'Home address',             col: 1 },
                            ].map(field => (
                                <div key={field.key} className={field.col === 2 ? 'staff-modal-col-2' : ''}>
                                    <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.4px' }}>
                                        {field.label}
                                    </label>
                                    <input
                                        id={`staff-${field.key}`}
                                        type={field.type}
                                        placeholder={field.placeholder}
                                        value={form[field.key]}
                                        onChange={e => setForm(prev => ({ ...prev, [field.key]: e.target.value }))}
                                        style={{
                                            width: '100%', padding: '11px 14px', borderRadius: 12,
                                            border: '1.5px solid #e2e8f0', fontSize: 13,
                                            outline: 'none', boxSizing: 'border-box', transition: 'all .2s',
                                            fontWeight: 600
                                        }}
                                        onFocus={e => e.target.style.borderColor = '#f97316'}
                                        onBlur={e => e.target.style.borderColor = '#e2e8f0'}
                                    />
                                </div>
                            ))}

                            {/* Role */}
                            <div>
                                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.4px' }}>Role *</label>
                                <select
                                    id="staff-role"
                                    value={form.role}
                                    onChange={e => setForm(prev => ({ ...prev, role: e.target.value }))}
                                    style={{ width: '100%', padding: '11px 14px', borderRadius: 12, border: '1.5px solid #e2e8f0', fontSize: 13, outline: 'none', background: '#fff', fontWeight: 600, height: '42px', cursor: 'pointer' }}
                                >
                                    {ROLES.map(r => <option key={r} value={r}>{ROLE_CONFIG[r]?.emoji} {r}</option>)}
                                </select>
                            </div>

                            {/* Shift */}
                            <div>
                                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.4px' }}>Shift</label>
                                <select
                                    id="staff-shift"
                                    value={form.shift}
                                    onChange={e => setForm(prev => ({ ...prev, shift: e.target.value }))}
                                    style={{ width: '100%', padding: '11px 14px', borderRadius: 12, border: '1.5px solid #e2e8f0', fontSize: 13, outline: 'none', background: '#fff', fontWeight: 600, height: '42px', cursor: 'pointer' }}
                                >
                                    {SHIFTS.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>

                            {/* Role Permissions Preview */}
                            {form.role && (
                                <div className="staff-modal-col-2" style={{ background: ROLE_CONFIG[form.role]?.bg || '#f8fafc', borderRadius: 14, padding: '14px 18px', border: `1.5px solid ${ROLE_CONFIG[form.role]?.color || '#e2e8f0'}33` }}>
                                    <div style={{ fontWeight: 800, color: ROLE_CONFIG[form.role]?.color || '#0f172a', fontSize: 13, marginBottom: 8 }}>
                                        {ROLE_CONFIG[form.role]?.emoji} {form.role} — Permissions
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                        {getRolePermissions(form.role).can.map(p => (
                                            <span key={p} style={{ fontSize: 11, padding: '3px 10px', borderRadius: 20, background: 'rgba(16,185,129,0.1)', color: '#059669', fontWeight: 700 }}>✅ {p}</span>
                                        ))}
                                        {getRolePermissions(form.role).cannot.map(p => (
                                            <span key={p} style={{ fontSize: 11, padding: '3px 10px', borderRadius: 20, background: 'rgba(239,68,68,0.08)', color: '#dc2626', fontWeight: 700 }}>❌ {p}</span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div style={{ padding: '16px 28px', borderTop: '1px solid #f1f5f9', display: 'flex', gap: 12, justifyContent: 'flex-end', background: '#f8fafc' }}>
                            <button onClick={closeModal} style={{ padding: '11px 24px', borderRadius: 12, border: '1.5px solid #e2e8f0', background: '#fff', color: '#475569', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                                Cancel
                            </button>
                            <button
                                id="save-staff-btn"
                                onClick={handleSave}
                                disabled={saving}
                                style={{
                                    padding: '11px 28px', borderRadius: 12, border: 'none',
                                    background: saving ? '#94a3b8' : 'linear-gradient(135deg,#f97316,#ea580c)',
                                    color: '#fff', fontWeight: 800, fontSize: 13, cursor: saving ? 'not-allowed' : 'pointer',
                                    boxShadow: '0 4px 14px rgba(249,115,22,0.25)'
                                }}
                            >
                                {saving ? '⏳ Saving...' : editTarget ? '💾 Update Staff' : '✅ Add Member'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Delete Confirm Modal ── */}
            {deleteConfirm && (
                <div style={{
                    position: 'fixed', inset: 0, zIndex: 1001,
                    background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                    <div style={{ background: '#fff', borderRadius: 18, padding: 32, maxWidth: 380, width: '90%', textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}>
                        <div style={{ fontSize: 50, marginBottom: 12 }}>🗑️</div>
                        <h3 style={{ margin: '0 0 8px', color: '#0f172a', fontSize: 18, fontWeight: 800 }}>Remove Staff?</h3>
                        <p style={{ color: '#64748b', fontSize: 14, margin: '0 0 24px' }}>
                            Are you sure you want to remove <strong>{deleteConfirm.name}</strong>? This action cannot be undone.
                        </p>
                        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                            <button onClick={() => setDeleteConfirm(null)} style={{ padding: '10px 24px', borderRadius: 10, border: '1.5px solid #e2e8f0', background: '#fff', color: '#475569', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                            <button onClick={() => handleDelete(deleteConfirm.id)} style={{ padding: '10px 24px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#ef4444,#dc2626)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Yes, Remove</button>
                        </div>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes modalIn {
                    from { opacity: 0; transform: scale(.95) translateY(10px); }
                    to   { opacity: 1; transform: scale(1) translateY(0); }
                }
                .staff-modal-col-2 {
                    grid-column: span 2;
                }
                @media (max-width: 580px) {
                    .staff-modal-grid { grid-template-columns: 1fr !important; }
                    .staff-modal-col-2 { grid-column: span 1 !important; }
                }
            `}</style>
        </div>
    );
}

/* ── Role Permission Definitions ── */
function getRolePermissions(role) {
    const map = {
        Admin:  {
            can:    ['Full Access', 'Manage Staff', 'View Reports', 'Billing', 'Menu Management'],
            cannot: []
        },
        Manager: {
            can:    ['Manage Staff', 'View Reports', 'Billing', 'Menu Management', 'Table Management'],
            cannot: ['System Settings']
        },
        Cashier: {
            can:    ['Billing', 'Payments', 'View Orders'],
            cannot: ['Kitchen Management', 'Reports', 'Staff Management']
        },
        Waiter: {
            can:    ['Take Orders', 'Manage Tables', 'View Menu'],
            cannot: ['Reports', 'Staff Management', 'Billing']
        },
        Chef: {
            can:    ['View KOT Orders', 'Update Food Status'],
            cannot: ['Billing', 'Staff Management', 'Reports']
        },
        'Kitchen Staff': {
            can:    ['View KOT Orders', 'Update Food Status'],
            cannot: ['Billing', 'Orders', 'Reports', 'Staff Management']
        }
    };
    return map[role] || { can: [], cannot: [] };
}

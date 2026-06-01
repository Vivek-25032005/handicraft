import React, { useState, useEffect } from 'react';
import { studentsService } from '../services/api';

export default function StudentVerification() {
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    
    // Form States for Registration
    const [cardNumber, setCardNumber] = useState('');
    const [cardName, setCardName] = useState('');
    const [age, setAge] = useState('');
    const [phone, setPhone] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    // Fetch verified students list
    const fetchStudents = async () => {
        try {
            const data = await studentsService.getStudents();
            setStudents(data || []);
        } catch (err) {
            console.error("Failed to fetch students", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStudents();
    }, []);

    // Handle new student registration
    const handleRegister = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');

        if (!cardNumber.trim() || !cardName.trim() || !age.trim() || !phone.trim()) {
            setErrorMsg('All fields are required!');
            return;
        }

        const phoneTrim = phone.trim();
        const cardTrim = cardNumber.trim().toUpperCase();

        // Check if already exists in local list
        const exists = students.some(
            (s) => s.cardNumber.toUpperCase() === cardTrim || s.phone === phoneTrim
        );

        if (exists) {
            setErrorMsg('Student with this Card Number or Phone is already verified!');
            return;
        }

        const newStudent = {
            cardName: cardName.trim(),
            cardNumber: cardTrim,
            age: parseInt(age, 10),
            phone: phoneTrim,
            verifiedAt: new Date().toISOString()
        };

        try {
            await studentsService.addStudent(newStudent);
            setSuccessMsg(`🎓 Student "${cardName}" verified & added successfully!`);
            setCardNumber('');
            setCardName('');
            setAge('');
            setPhone('');
            fetchStudents();
        } catch (err) {
            setErrorMsg('Failed to save student details. Please try again.');
            console.error(err);
        }
    };

    // Handle student deletion
    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to remove this verified student?')) return;
        try {
            await studentsService.deleteStudent(id);
            fetchStudents();
        } catch (err) {
            console.error("Failed to delete student", err);
        }
    };

    // Filter students by query
    const filteredStudents = students.filter((s) => {
        const query = searchQuery.toLowerCase();
        return (
            s.cardName.toLowerCase().includes(query) ||
            s.cardNumber.toLowerCase().includes(query) ||
            s.phone.includes(query)
        );
    });

    return (
        <div className="p-6 space-y-6 max-w-6xl mx-auto text-slate-800 animate-fade-in select-none">
            {/* Header section with Purple/Gold theme */}
            <div className="flex flex-col md:flex-row md:items-center justify-between bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 p-6 rounded-3xl border border-purple-900/30 shadow-xl text-white select-none">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width={24} height={24}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2v-7" />
                        </svg>
                    </div>
                    <div className="text-left">
                        <h1 className="text-xl font-black tracking-wide">Student Verification Hub</h1>
                        <p className="text-xs text-purple-300 font-semibold mt-0.5">Manage and verify student status for exclusive flat 20% discount offer</p>
                    </div>
                </div>
                <div className="mt-4 md:mt-0 flex gap-2">
                    <div className="px-4 py-2 bg-purple-900/40 border border-purple-800/30 rounded-2xl text-center">
                        <span className="text-[10px] text-purple-300 uppercase tracking-widest font-black block">Total Verified</span>
                        <span className="text-lg font-black text-white">{students.length} Students</span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* ── LEFT PANEL: Verification & Add Form ── */}
                <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                    <div className="text-left select-none pb-2 border-b border-gray-50">
                        <h2 className="text-sm font-black text-slate-800">🎓 Verify New Student Card</h2>
                        <p className="text-[10.5px] text-slate-400 font-bold mt-0.5">Enter details to grant student status</p>
                    </div>

                    <form onSubmit={handleRegister} className="space-y-4">
                        <div className="flex flex-col space-y-1.5 text-left">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Student Card / ID Number</label>
                            <input
                                type="text"
                                placeholder="E.g., STU102030"
                                value={cardNumber}
                                onChange={(e) => setCardNumber(e.target.value)}
                                className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 shadow-sm"
                            />
                        </div>

                        <div className="flex flex-col space-y-1.5 text-left">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Full Student Name</label>
                            <input
                                type="text"
                                placeholder="E.g., Aarav Mehta"
                                value={cardName}
                                onChange={(e) => setCardName(e.target.value)}
                                className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 shadow-sm"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="flex flex-col space-y-1.5 text-left">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Age</label>
                                <input
                                    type="number"
                                    placeholder="Age"
                                    value={age}
                                    onChange={(e) => setAge(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 shadow-sm"
                                />
                            </div>
                            <div className="flex flex-col space-y-1.5 text-left">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Mobile Number</label>
                                <input
                                    type="text"
                                    placeholder="Mobile No"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 shadow-sm"
                                />
                            </div>
                        </div>

                        {errorMsg && (
                            <p className="text-[10.5px] font-bold text-red-500 bg-red-50 border border-red-100 p-2 rounded-xl text-left">
                                ⚠ {errorMsg}
                            </p>
                        )}

                        {successMsg && (
                            <p className="text-[10.5px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 p-2 rounded-xl text-left">
                                ✔ {successMsg}
                            </p>
                        )}

                        <button
                            type="submit"
                            className="w-full bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white text-[10px] font-black py-3 rounded-xl shadow-md shadow-purple-500/10 uppercase tracking-wider active:scale-[0.98] transition-all cursor-pointer"
                        >
                            Verify & Add Student
                        </button>
                    </form>
                </div>

                {/* ── RIGHT PANEL: Verified Students List ── */}
                <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none pb-2 border-b border-gray-50">
                        <div className="text-left">
                            <h2 className="text-sm font-black text-slate-800">📋 Verified Students Database</h2>
                            <p className="text-[10.5px] text-slate-400 font-bold mt-0.5">Quick search and management</p>
                        </div>
                        <input
                            type="text"
                            placeholder="Search by Card, Mobile, Name..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="px-3 py-1.5 w-full sm:w-56 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 focus:outline-none focus:border-purple-500 placeholder:text-gray-300 shadow-inner"
                        />
                    </div>

                    {loading ? (
                        <div className="p-8 text-center text-xs font-bold text-slate-400 animate-pulse">Loading Verified Students...</div>
                    ) : filteredStudents.length === 0 ? (
                        <div className="p-8 text-center text-xs font-bold text-slate-400 border border-dashed border-gray-100 rounded-2xl bg-slate-50/50 select-none">
                            No verified students found.
                        </div>
                    ) : (
                        <div className="overflow-x-auto select-none rounded-2xl border border-gray-50">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-gray-100">
                                        <th className="p-3">Card / ID</th>
                                        <th className="p-3">Name</th>
                                        <th className="p-3">Phone</th>
                                        <th className="p-3">Age</th>
                                        <th className="p-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 text-slate-700 font-bold">
                                    {filteredStudents.map((student) => (
                                        <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="p-3">
                                                <span className="bg-purple-50 border border-purple-100 text-purple-700 font-black px-2.5 py-1 rounded-lg">
                                                    {student.cardNumber}
                                                </span>
                                            </td>
                                            <td className="p-3 text-slate-900 font-black">{student.cardName}</td>
                                            <td className="p-3 text-slate-500 font-semibold">{student.phone}</td>
                                            <td className="p-3 text-slate-500 font-semibold">{student.age} yrs</td>
                                            <td className="p-3 text-right">
                                                <button
                                                    onClick={() => handleDelete(student.id)}
                                                    className="p-1.5 rounded-lg text-red-500 hover:text-white hover:bg-red-500 border border-transparent hover:border-red-600 active:scale-95 transition-all cursor-pointer"
                                                    title="Remove verification"
                                                >
                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} width={14} height={14}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

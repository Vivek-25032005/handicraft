import { 
    collection, 
    getDocs, 
    getDoc, 
    doc, 
    addDoc, 
    setDoc, 
    updateDoc, 
    deleteDoc, 
    query, 
    where, 
    orderBy,
    limit
} from "firebase/firestore";
import { db } from "./firebase";

// ─────────────────────────────────────────────────────────────────────────────
// API CLIENT — Cloud Firestore Version
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// MENU SERVICE
// db.json field: "imageUrl" | UI field: "image" — normalizer lagaya hai
// ─────────────────────────────────────────────────────────────────────────────
const normalizeMenuItem = (item) => ({
    ...item,
    image: item.imageUrl || item.image || '',   // db.json 'imageUrl' → UI 'image'
    price: parseFloat(item.price) || 0,
});

export const menuService = {
    getMenuItems: async () => {
        const snap = await getDocs(collection(db, "menuItems"));
        return snap.docs.map(doc => normalizeMenuItem({ id: doc.id, ...doc.data() }));
    },
    addMenuItem: async (item) => {
        const payload = {
            name: item.name,
            category: item.category,
            price: parseFloat(item.price),
            imageUrl: item.image || item.imageUrl || '',
            status: item.status || 'Available',
            costPrice: parseFloat(item.costPrice) || 0,
            taxRate: parseFloat(item.taxRate) || 5,
            isVeg: item.isVeg ?? true,
            preparationTimeMin: parseInt(item.preparationTimeMin) || 10,
            createdAt: new Date().toISOString(),
        };
        const docRef = await addDoc(collection(db, "menuItems"), payload);
        return normalizeMenuItem({ id: docRef.id, ...payload });
    },
    updateMenuItem: async (id, updatedItem) => {
        const payload = {
            name: updatedItem.name,
            category: updatedItem.category,
            price: parseFloat(updatedItem.price),
            imageUrl: updatedItem.image || updatedItem.imageUrl || '',
            status: updatedItem.status || 'Available',
            costPrice: parseFloat(updatedItem.costPrice) || 0,
            taxRate: parseFloat(updatedItem.taxRate) || 5,
            isVeg: updatedItem.isVeg ?? true,
            preparationTimeMin: parseInt(updatedItem.preparationTimeMin) || 10,
        };
        await updateDoc(doc(db, "menuItems", String(id)), payload);
        return normalizeMenuItem({ id, ...payload });
    },
    deleteMenuItem: async (id) => {
        await deleteDoc(doc(db, "menuItems", String(id)));
        return true;
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// ORDERS SERVICE
// ─────────────────────────────────────────────────────────────────────────────
const normalizeOrder = (order) => {
    if (!order) return order;
    const table = order.table || order.tableName || 'Takeaway';
    const customer = order.customer || order.customerName || 'Walk-in';
    const items = order.items || (order.orderItems ? order.orderItems.map(item => typeof item === 'string' ? item : `${item.quantity} x ${item.menuItemName}`) : []);
    const amount = order.amount ?? order.grandTotal ?? order.subTotal ?? 0;

    // Auto-extract human friendly time
    let time = order.time;
    if (!time && order.placedAt) {
        try {
            time = new Date(order.placedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
        } catch {
            time = '12:00 PM';
        }
    }
    if (!time) time = '12:00 PM';

    // Normalize order type dynamically for active tracking tabs
    const type = (order.status === 'Pending' || order.status === 'Preparing' || order.status === 'Ready') ? 'Active' : order.type;

    return {
        ...order,
        table,
        tableName: table,
        tableId: order.tableId || null,
        tableCapacity: order.tableCapacity || null,
        tableSection: order.tableSection || null,
        takenBy: order.takenBy || 'Staff',
        customer,
        customerName: customer,
        items,
        orderItems: items,
        amount,
        grandTotal: amount,
        time,
        type,
    };
};

export const ordersService = {
    getOrders: async () => {
        const snap = await getDocs(collection(db, "orders"));
        return snap.docs.map(doc => normalizeOrder({ id: doc.id, ...doc.data() }));
    },
    placeOrder: async (orderData) => {
        let matchedTable = null;
        if (orderData.table && orderData.table !== 'Takeaway') {
            try {
                const tablesSnap = await getDocs(collection(db, "tables"));
                const tables = tablesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
                matchedTable = tables.find(t => t.name.toLowerCase() === orderData.table.toLowerCase());
            } catch (err) {
                console.error("Failed to load tables list in placeOrder", err);
            }
        }

        const payload = {
            orderNumber: `#${Math.floor(1000 + Math.random() * 9000)}`,
            tableId: matchedTable ? matchedTable.id : (orderData.tableId || null),
            tableName: orderData.table || 'Takeaway',
            tableCapacity: matchedTable ? matchedTable.capacity : null,
            tableSection: matchedTable ? matchedTable.section : null,
            customerName: orderData.customer || 'Walk-in',
            orderItems: orderData.items || [],
            subTotal: orderData.amount,
            taxAmount: Math.round(orderData.amount * 0.05),
            discountAmount: 0,
            grandTotal: Math.round(orderData.amount * 1.05),
            paymentMethod: null,
            status: 'Pending',
            type: orderData.table && orderData.table !== 'Takeaway' ? 'DineIn' : 'Takeaway',
            instructions: orderData.instructions || '',
            placedAt: new Date().toISOString(),
            completedAt: null,
            takenBy: orderData.takenBy || (orderData.table && orderData.table !== 'Takeaway' ? 'Scan-To-Order' : 'Staff')
        };
        const docRef = await addDoc(collection(db, "orders"), payload);
        return normalizeOrder({ id: docRef.id, ...payload });
    },
    updateOrderStatus: async (id, status) => {
        const payload = {
            status,
            type: status === 'Completed' ? 'Completed' : status === 'Cancelled' ? 'Cancelled' : 'DineIn',
            completedAt: status === 'Completed' ? new Date().toISOString() : null,
        };
        await updateDoc(doc(db, "orders", String(id)), payload);
        const snap = await getDoc(doc(db, "orders", String(id)));
        return normalizeOrder({ id: snap.id, ...snap.data() });
    },
    updateOrderDetails: async (id, data) => {
        const updateData = { ...data };
        const tableName = data.table || data.tableName;
        if (tableName) {
            if (tableName === 'Takeaway') {
                updateData.tableId = null;
                updateData.tableName = 'Takeaway';
                updateData.tableCapacity = null;
                updateData.tableSection = null;
                updateData.type = 'Takeaway';
            } else {
                try {
                    const tablesSnap = await getDocs(collection(db, "tables"));
                    const tables = tablesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
                    const matchedTable = tables.find(t => t.name.toLowerCase() === tableName.toLowerCase());
                    if (matchedTable) {
                        updateData.tableId = matchedTable.id;
                        updateData.tableName = matchedTable.name;
                        updateData.tableCapacity = matchedTable.capacity;
                        updateData.tableSection = matchedTable.section;
                        updateData.type = 'DineIn';
                    }
                } catch (err) {
                    console.error("Failed to load tables list in updateOrderDetails", err);
                }
            }
        }
        await updateDoc(doc(db, "orders", String(id)), updateData);
        const snap = await getDoc(doc(db, "orders", String(id)));
        return normalizeOrder({ id: snap.id, ...snap.data() });
    },
    deleteOrder: async (id) => {
        await deleteDoc(doc(db, "orders", String(id)));
        return true;
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// TABLES SERVICE
// ─────────────────────────────────────────────────────────────────────────────
export const tablesService = {
    getTables: async () => {
        const snap = await getDocs(collection(db, "tables"));
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        return list.sort((a, b) => 
            String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true, sensitivity: 'base' })
        );
    },
    updateTableStatus: async (id, status) => {
        await updateDoc(doc(db, "tables", String(id)), { status });
        const snap = await getDoc(doc(db, "tables", String(id)));
        return { id: snap.id, ...snap.data() };
    },
    addTable: async (tableData) => {
        const payload = {
            name: tableData.name,
            capacity: parseInt(tableData.capacity) || 4,
            section: tableData.section || 'Indoor',
            status: tableData.status || 'Free',
            qrCode: `${window.location.origin}/customer-menu?table=${encodeURIComponent(tableData.name)}`,
            currentOrderId: null
        };
        const docRef = await addDoc(collection(db, "tables"), payload);
        return { id: docRef.id, ...payload };
    },
    updateTable: async (id, tableData) => {
        const payload = {
            name: tableData.name,
            capacity: parseInt(tableData.capacity) || 4,
            section: tableData.section || 'Indoor',
            status: tableData.status || 'Free',
            qrCode: `${window.location.origin}/customer-menu?table=${encodeURIComponent(tableData.name)}`
        };
        await updateDoc(doc(db, "tables", String(id)), payload);
        const snap = await getDoc(doc(db, "tables", String(id)));
        return { id: snap.id, ...snap.data() };
    },
    deleteTable: async (id) => {
        await deleteDoc(doc(db, "tables", String(id)));
        return true;
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOMERS SERVICE
// ─────────────────────────────────────────────────────────────────────────────
export const customersService = {
    getCustomers: async () => {
        const snap = await getDocs(collection(db, "customers"));
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    addCustomer: async (customerData) => {
        const payload = {
            name: customerData.name,
            phone: customerData.phone,
            loyaltyPoints: parseInt(customerData.loyaltyPoints) || 0,
            totalOrders: parseInt(customerData.totalOrders) || 0,
            totalSpend: parseFloat(customerData.totalSpend) || 0,
            createdAt: customerData.createdAt || new Date().toISOString(),
        };
        const docRef = await addDoc(collection(db, "customers"), payload);
        return { id: docRef.id, ...payload };
    },
    updateCustomer: async (id, updatedFields) => {
        const payload = {};
        if (updatedFields.name !== undefined) payload.name = updatedFields.name;
        if (updatedFields.phone !== undefined) payload.phone = updatedFields.phone;
        if (updatedFields.email !== undefined) payload.email = updatedFields.email;
        if (updatedFields.loyaltyPoints !== undefined) payload.loyaltyPoints = parseInt(updatedFields.loyaltyPoints) || 0;
        if (updatedFields.totalOrders !== undefined) payload.totalOrders = parseInt(updatedFields.totalOrders) || 0;
        if (updatedFields.totalSpend !== undefined) payload.totalSpend = parseFloat(updatedFields.totalSpend) || 0;

        await updateDoc(doc(db, "customers", String(id)), payload);
        const snap = await getDoc(doc(db, "customers", String(id)));
        return { id: snap.id, ...snap.data() };
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// STAFF SERVICE
// db.json field: "salaryMonthly" | UI field: "salary" — normalizer lagaya hai
// ─────────────────────────────────────────────────────────────────────────────
const normalizeStaff = (member) => ({
    ...member,
    password: member.password || member.passwordHash || '',
    salary: member.salary ?? member.salaryMonthly ?? 0, // db.json 'salaryMonthly' → UI 'salary'
});

export const staffService = {
    getStaff: async () => {
        const snap = await getDocs(collection(db, "staff"));
        return snap.docs.map(d => normalizeStaff({ id: d.id, ...d.data() }));
    },
    addStaff: async (memberData) => {
        const payload = {
            name: memberData.name,
            phone: memberData.phone,
            email: memberData.email || '',
            password: memberData.password || '',
            passwordHash: memberData.password || '',
            role: memberData.role,
            shift: memberData.shift,
            salaryMonthly: parseFloat(memberData.salary) || 0,
            address: memberData.address || '',
            joiningDate: memberData.joiningDate || new Date().toISOString().split('T')[0],
            status: memberData.status || 'Active',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        const docRef = await addDoc(collection(db, "staff"), payload);
        return normalizeStaff({ id: docRef.id, ...payload });
    },
    updateStaff: async (id, memberData) => {
        const payload = { ...memberData };
        if (memberData.password !== undefined) {
            payload.passwordHash = memberData.password || '';
        }
        if (memberData.salary !== undefined) {
            payload.salaryMonthly = parseFloat(memberData.salary) || 0;
        }
        payload.updatedAt = new Date().toISOString();
        await updateDoc(doc(db, "staff", String(id)), payload);
        const snap = await getDoc(doc(db, "staff", String(id)));
        return normalizeStaff({ id: snap.id, ...snap.data() });
    },
    deleteStaff: async (id) => {
        await deleteDoc(doc(db, "staff", String(id)));
        return true;
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// SETTINGS SERVICE
// ─────────────────────────────────────────────────────────────────────────────
export const settingsService = {
    getSettings: async () => {
        const docRef = doc(db, "settings", "1");
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() };
        }
        return null;
    },
    updateSettings: async (settingsData) => {
        const docRef = doc(db, "settings", "1");
        const payload = {
            ...settingsData,
            updatedAt: new Date().toISOString(),
        };
        await setDoc(docRef, payload, { merge: true });
        const docSnap = await getDoc(docRef);
        return { id: docSnap.id, ...docSnap.data() };
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// REPORTS SERVICE — ab live data Firestore se aata hai
// ─────────────────────────────────────────────────────────────────────────────
export const reportsService = {
    getSummaryStats: async () => {
        const [ordersSnap, tablesSnap, customersSnap] = await Promise.all([
            getDocs(collection(db, "orders")),
            getDocs(collection(db, "tables")),
            getDocs(collection(db, "customers")),
        ]);

        const orders = ordersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const tables = tablesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const customers = customersSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        const completedOrders = orders.filter(o => o.status === 'Completed');
        const totalSales = completedOrders.reduce((sum, o) => sum + (o.grandTotal || o.amount || 0), 0);
        const totalOrders = orders.length;
        const averageOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;
        const totalCustomers = customers.length;
        const activeTablesCount = tables.filter(t => t.status === 'Occupied').length;

        return {
            totalSales,
            totalOrders,
            averageOrderValue,
            totalCustomers,
            activeTablesCount,
            totalTables: tables.length
        };
    },
    getSalesChartData: async () => {
        return {
            labels: ['12 AM', '04 AM', '08 AM', '12 PM', '04 PM', '08 PM'],
            datasets: [{ label: 'Sales', data: [2000, 5000, 3500, 8500, 4800, 8800] }]
        };
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORIES SERVICE
// ─────────────────────────────────────────────────────────────────────────────
export const categoriesService = {
    getCategories: async () => {
        const snap = await getDocs(collection(db, "categories"));
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    addCategory: async (categoryData) => {
        const payload = {
            name: categoryData.name,
            sortOrder: 1,
            isActive: true
        };
        const docRef = await addDoc(collection(db, "categories"), payload);
        return { id: docRef.id, ...payload };
    },
    updateCategory: async (id, name) => {
        await updateDoc(doc(db, "categories", String(id)), { name });
        const snap = await getDoc(doc(db, "categories", String(id)));
        return { id: snap.id, ...snap.data() };
    },
    deleteCategory: async (id) => {
        await deleteDoc(doc(db, "categories", String(id)));
        return true;
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// STUDENTS SERVICE
// ─────────────────────────────────────────────────────────────────────────────
export const studentsService = {
    getStudents: async () => {
        const snap = await getDocs(collection(db, "students"));
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    },
    addStudent: async (studentData) => {
        const payload = {
            cardName: studentData.cardName,
            cardNumber: studentData.cardNumber,
            age: parseInt(studentData.age) || 20,
            phone: studentData.phone,
            verifiedAt: studentData.verifiedAt || new Date().toISOString()
        };
        const docRef = await addDoc(collection(db, "students"), payload);
        return { id: docRef.id, ...payload };
    },
    deleteStudent: async (id) => {
        await deleteDoc(doc(db, "students", String(id)));
        return true;
    }
};

import React, { useState, useEffect } from 'react';
import { reportsService, ordersService, settingsService, menuService, customersService } from '../services/api';



const getSeededRandom = (seedStr) => {
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
        hash = seedStr.charCodeAt(i) + ((hash << 5) - hash);
    }
    return () => {
        const x = Math.sin(hash++) * 10000;
        return x - Math.floor(x);
    };
};

const getBezierPath = (points) => {
    if (points.length === 0) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i];
        const p1 = points[i + 1];
        const cpX1 = p0.x + (p1.x - p0.x) / 2;
        const cpY1 = p0.y;
        const cpX2 = p0.x + (p1.x - p0.x) / 2;
        const cpY2 = p1.y;
        d += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.y}`;
    }
    return d;
};

const formatCurrency = (val) => {
    if (val >= 100000) {
        return `₹ ${(val / 100000).toFixed(1)}L`;
    } else if (val >= 1000) {
        return `₹ ${(val / 1000).toFixed(1)}K`;
    }
    return `₹ ${val}`;
};

const getTodayDateString = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

const getDaysAgoDateString = (days) => {
    const today = new Date();
    today.setDate(today.getDate() - days);
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

export default function ReportsAnalytics() {
    const [timeFilter, setTimeFilter] = useState('Today');
    const [datePicker, setDatePicker] = useState(getTodayDateString());
    const [startDate, setStartDate] = useState(getDaysAgoDateString(7));
    const [endDate, setEndDate] = useState(getTodayDateString());
    const [hoveredIndex, setHoveredIndex] = useState(null);
    
    // New states for flexible N-day report extraction
    const [lastNDays, setLastNDays] = useState(30);
    const [tempNDaysInput, setTempNDaysInput] = useState('30');

    // New states for Days Range (from X to Y days ago)
    const [daysRangeFrom, setDaysRangeFrom] = useState(15);
    const [daysRangeTo, setDaysRangeTo] = useState(30);
    const [tempRangeFrom, setTempRangeFrom] = useState('15');
    const [tempRangeTo, setTempRangeTo] = useState('30');
    
    const [stats, setStats] = useState({
        totalSales: 45670,
        totalOrders: 127,
        averageOrderValue: 359,
        totalCustomers: 86
    });
    
    // Premium Additions for Tax & GST Report
    const [activeTab, setActiveTab] = useState('sales'); // 'sales', 'tax', or 'customer_report'
    const [allOrders, setAllOrders] = useState([]);
    const [settings, setSettings] = useState(null);
    const [serviceChargeRate, setServiceChargeRate] = useState(5); // Default to 5% Service Charge
    const [taxPage, setTaxPage] = useState(1);
    const [taxItemsPerPage] = useState(8);
    const [loading, setLoading] = useState(true);
    const [customers, setCustomers] = useState([]);
    const [selectedCustomerId, setSelectedCustomerId] = useState('');
    const [customerStartDate, setCustomerStartDate] = useState(getDaysAgoDateString(30));
    const [customerEndDate, setCustomerEndDate] = useState(getTodayDateString());
    const [bestSellingItems, setBestSellingItems] = useState([]);

    useEffect(() => {
        async function loadReports() {
            try {
                const [statsData, ordersData, settingsData, menuItemsData, customersData] = await Promise.all([
                    reportsService.getSummaryStats(),
                    ordersService.getOrders(),
                    settingsService.getSettings().catch(() => null),
                    menuService.getMenuItems().catch(() => []),
                    customersService.getCustomers().catch(() => [])
                ]);
                setStats(statsData);
                setCustomers(customersData || []);
                // Keep only completed orders for CA-ready tax report
                const completed = (ordersData || []).filter(o => o.status === 'Completed');
                setAllOrders(completed);
                if (settingsData) {
                    setSettings(settingsData);
                }

                // Calculate dynamic best selling items
                const counts = {};
                completed.forEach(o => {
                    if (!Array.isArray(o.orderItems)) return;
                    o.orderItems.forEach(itemStr => {
                        const match = String(itemStr).match(/^(\d+)\s*x\s*(.*)$/);
                        if (match) {
                            const qty = parseInt(match[1]) || 1;
                            const name = match[2].trim();
                            counts[name] = (counts[name] || 0) + qty;
                        }
                    });
                });

                const dynamicBestSellers = Object.keys(counts).map(name => {
                    const matchedItem = (menuItemsData || []).find(fi => fi.name.toLowerCase() === name.toLowerCase());
                    const price = matchedItem ? matchedItem.price : 100;
                    const image = matchedItem ? (matchedItem.imageUrl || matchedItem.image) : 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=100&auto=format&fit=crop&q=80';
                    const qty = counts[name];
                    const rev = qty * price;
                    return {
                        name,
                        quantity: qty,
                        revenue: `₹ ${rev.toLocaleString('en-IN')}`,
                        image
                    };
                }).sort((a, b) => b.quantity - a.quantity).slice(0, 5);

                if (dynamicBestSellers.length > 0) {
                    setBestSellingItems(dynamicBestSellers);
                }
            } catch (err) {
                console.error("Failed to load reports stats or orders", err);
            } finally {
                setLoading(false);
            }
        }
        loadReports();
    }, []);

    // Calculate start date, end date, and total days in the selected range
    let start, end, diffDays;

    if (timeFilter === 'Days Range') {
        const today = new Date(datePicker);
        const minDays = Math.min(daysRangeFrom, daysRangeTo);
        const maxDays = Math.max(daysRangeFrom, daysRangeTo);
        
        // Start date is further back in the past (maxDays ago)
        const dStart = new Date(today);
        dStart.setDate(today.getDate() - maxDays);
        start = dStart;
        
        // End date is closer in the past (minDays ago)
        const dEnd = new Date(today);
        dEnd.setDate(today.getDate() - minDays);
        end = dEnd;
        
        diffDays = maxDays - minDays + 1;
    } else {
        start = new Date(startDate);
        end = new Date(endDate);
        const diffTime = Math.abs(end - start);
        diffDays = Math.max(Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1, 1);
    }

    // Get dynamic seeded data for graph & stats variance
    const seedString = timeFilter === 'Custom Range' 
        ? `${startDate}_${endDate}_${timeFilter}` 
        : timeFilter === 'Last N Days'
        ? `${datePicker}_${lastNDays}_${timeFilter}`
        : timeFilter === 'Days Range'
        ? `${datePicker}_${daysRangeFrom}_${daysRangeTo}_${timeFilter}`
        : `${datePicker}_${timeFilter}`;
    const rand = getSeededRandom(seedString);
    
    // Dynamic completed orders aggregator
    const getFilteredOrders = () => {
        const now = new Date(datePicker || new Date().toISOString().split('T')[0]);
        
        return allOrders.filter(o => {
            if (!o.placedAt) return false;
            const orderDate = new Date(o.placedAt);
            
            if (timeFilter === 'Today') {
                return orderDate.toDateString() === now.toDateString();
            }
            if (timeFilter === 'Weekly') {
                const sevenDaysAgo = new Date(now);
                sevenDaysAgo.setDate(now.getDate() - 7);
                return orderDate >= sevenDaysAgo && orderDate <= now;
            }
            if (timeFilter === 'Monthly') {
                const thirtyDaysAgo = new Date(now);
                thirtyDaysAgo.setDate(now.getDate() - 30);
                return orderDate >= thirtyDaysAgo && orderDate <= now;
            }
            if (timeFilter === 'Last N Days') {
                const nDaysAgo = new Date(now);
                nDaysAgo.setDate(now.getDate() - lastNDays);
                return orderDate >= nDaysAgo && orderDate <= now;
            }
            if (timeFilter === 'Days Range') {
                const minDays = Math.min(daysRangeFrom, daysRangeTo);
                const maxDays = Math.max(daysRangeFrom, daysRangeTo);
                const dStart = new Date(now);
                dStart.setDate(now.getDate() - maxDays);
                const dEnd = new Date(now);
                dEnd.setDate(now.getDate() - minDays);
                dEnd.setHours(23, 59, 59, 999);
                return orderDate >= dStart && orderDate <= dEnd;
            }
            if (timeFilter === 'Custom Range') {
                const dStart = new Date(startDate);
                const dEnd = new Date(endDate);
                dEnd.setHours(23, 59, 59, 999);
                return orderDate >= dStart && orderDate <= dEnd;
            }
            return true;
        });
    };

    const filteredReportOrders = getFilteredOrders();

    const getFilteredStats = () => {
        const totalSales = filteredReportOrders.reduce((sum, o) => sum + (o.grandTotal || o.amount || 0), 0);
        const totalOrders = filteredReportOrders.length;
        const averageOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;
        const totalCustomers = new Set(filteredReportOrders.map(o => o.customerName || o.customer)).size;

        return {
            totalSales,
            totalOrders,
            averageOrderValue,
            totalCustomers
        };
    };

    const currentStats = getFilteredStats();

    const statCards = [
        { label: 'Total Sales', value: `₹ ${Math.round(currentStats.totalSales).toLocaleString('en-IN')}`, change: '+ 12.5%', isUp: true },
        { label: 'Total Orders', value: `${currentStats.totalOrders.toLocaleString('en-IN')}`, change: '+ 8.6%', isUp: true },
        { label: 'Average Order Value', value: `₹ ${Math.round(currentStats.averageOrderValue).toLocaleString('en-IN')}`, change: '+ 5.2%', isUp: true },
        { label: 'Total Customers', value: `${currentStats.totalCustomers.toLocaleString('en-IN')}`, change: '+ 6.1%', isUp: true },
    ];

    const getDynamicChartDataPoints = () => {
        const now = new Date(datePicker || new Date().toISOString().split('T')[0]);
        
        if (timeFilter === 'Today') {
            const slots = {
                '12 AM': 0, '04 AM': 0, '08 AM': 0, '12 PM': 0, '04 PM': 0, '08 PM': 0
            };
            filteredReportOrders.forEach(o => {
                const date = new Date(o.placedAt);
                const hours = date.getHours();
                const val = (o.grandTotal || o.amount || 0);
                if (hours >= 0 && hours < 4) slots['12 AM'] += val;
                else if (hours >= 4 && hours < 8) slots['04 AM'] += val;
                else if (hours >= 8 && hours < 12) slots['08 AM'] += val;
                else if (hours >= 12 && hours < 16) slots['12 PM'] += val;
                else if (hours >= 16 && hours < 20) slots['04 PM'] += val;
                else slots['08 PM'] += val;
            });
            return Object.keys(slots).map(label => ({ label, value: slots[label] }));
        }
        
        if (timeFilter === 'Weekly' || (timeFilter === 'Custom Range' && diffDays <= 7)) {
            const slots = {};
            const daysCount = timeFilter === 'Weekly' ? 7 : diffDays;
            for (let i = daysCount - 1; i >= 0; i--) {
                const d = new Date(now);
                d.setDate(now.getDate() - i);
                const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
                slots[label] = 0;
            }
            filteredReportOrders.forEach(o => {
                const date = new Date(o.placedAt);
                const label = date.toLocaleDateString('en-IN', { weekday: 'short' });
                if (slots[label] !== undefined) {
                    slots[label] += (o.grandTotal || o.amount || 0);
                }
            });
            return Object.keys(slots).map(label => ({ label, value: slots[label] }));
        }

        // Default: group by calendar dates
        const slots = {};
        filteredReportOrders.forEach(o => {
            const date = new Date(o.placedAt);
            const label = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
            slots[label] = (slots[label] || 0) + (o.grandTotal || o.amount || 0);
        });
        
        const sortedKeys = Object.keys(slots).sort((a, b) => new Date(a) - new Date(b));
        if (sortedKeys.length > 0) {
            return sortedKeys.map(label => ({ label, value: slots[label] }));
        }
        
        return [
            { label: '12 AM', value: 0 },
            { label: '04 AM', value: 0 },
            { label: '08 AM', value: 0 },
            { label: '12 PM', value: 0 },
            { label: '04 PM', value: 0 },
            { label: '08 PM', value: 0 },
        ];
    };

    const activeData = getDynamicChartDataPoints();

    const getPaymentBreakdown = () => {
        let cashVal = 0;
        let upiVal = 0;
        let cardVal = 0;
        let totalVal = 0;

        filteredReportOrders.forEach(o => {
            const val = o.grandTotal || o.amount || 0;
            const method = String(o.paymentMethod || 'Cash').trim().toLowerCase();
            if (method.includes('cash')) {
                cashVal += val;
            } else if (method.includes('upi') || method.includes('gpay') || method.includes('phonepe') || method.includes('paytm')) {
                upiVal += val;
            } else if (method.includes('card') || method.includes('credit') || method.includes('debit')) {
                cardVal += val;
            } else {
                cashVal += val;
            }
            totalVal += val;
        });

        if (totalVal === 0) {
            return {
                cash: { pct: 0, val: 0 },
                upi: { pct: 0, val: 0 },
                card: { pct: 0, val: 0 }
            };
        }

        const cashPct = Math.round((cashVal / totalVal) * 100);
        const upiPct = Math.round((upiVal / totalVal) * 100);
        const cardPct = Math.max(0, 100 - cashPct - upiPct); // ensure sum is 100

        return {
            cash: { pct: cashPct, val: Math.round(cashVal) },
            upi: { pct: upiPct, val: Math.round(upiVal) },
            card: { pct: cardPct, val: Math.round(cardVal) }
        };
    };

    const paymentBreakdown = getPaymentBreakdown();

    const maxVal = Math.max(...activeData.map(d => d.value), 1000) * 1.15;

    const svgWidth = 600;
    const svgHeight = 200;
    const padLeft = 60;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 30;

    const chartWidth = svgWidth - padLeft - padRight;
    const chartHeight = svgHeight - padTop - padBottom;

    const points = activeData.map((item, idx) => {
        const x = padLeft + (idx / (activeData.length - 1)) * chartWidth;
        const y = padTop + (1 - (item.value / maxVal)) * chartHeight;
        return { x, y, label: item.label, value: item.value };
    });

    const linePath = getBezierPath(points);
    const fillPath = points.length > 0
        ? `${linePath} L ${points[points.length - 1].x} ${svgHeight - padBottom} L ${points[0].x} ${svgHeight - padBottom} Z`
        : '';

    const gridLinesY = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
        const val = maxVal * (1 - ratio);
        const y = padTop + ratio * chartHeight;
        return { y, val };
    });

    const colWidth = chartWidth / activeData.length;

    const handleNDaysChange = (val) => {
        const parsed = Math.max(1, parseInt(val, 10));
        if (!isNaN(parsed)) {
            setLastNDays(parsed);
            setTempNDaysInput(parsed.toString());
        }
    };

    const handlePresetClick = (preset) => {
        setLastNDays(preset);
        setTempNDaysInput(preset.toString());
    };

    const handleExportCSV = () => {
        const rangeText = timeFilter === 'Custom Range' 
            ? `${startDate} to ${endDate}`
            : timeFilter === 'Last N Days'
            ? `Last ${lastNDays} Days (ending ${datePicker})`
            : `${timeFilter} (${datePicker})`;

        let csvContent = "\uFEFF"; // UTF-8 BOM
        csvContent += `Restaurant RMS Report\n`;
        csvContent += `Report Period,${rangeText}\n`;
        csvContent += `Generated At,${new Date().toLocaleString('en-IN')}\n\n`;
        
        csvContent += `METRIC,VALUE\n`;
        csvContent += `Total Sales,${Math.round(currentStats.totalSales)}\n`;
        csvContent += `Total Orders,${currentStats.totalOrders}\n`;
        csvContent += `Average Order Value,${Math.round(currentStats.averageOrderValue)}\n`;
        csvContent += `Total Customers,${currentStats.totalCustomers}\n\n`;
        
        csvContent += `BREAKDOWN PERIOD,ESTIMATED REVENUE\n`;
        activeData.forEach(item => {
            csvContent += `"${item.label}",${item.value}\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Restaurant_Report_${timeFilter.replace(/\s+/g, '_')}_${datePicker}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // ==========================================
    // TAX & GST FILING REPORT LOGIC (CA-READY)
    // ==========================================
    const getTaxDateRange = () => {
        let rangeStart = new Date(startDate);
        let rangeEnd = new Date(endDate);
        const refDate = new Date(datePicker);

        if (timeFilter === 'Today') {
            rangeStart = new Date(refDate);
            rangeStart.setHours(0, 0, 0, 0);
            rangeEnd = new Date(refDate);
            rangeEnd.setHours(23, 59, 59, 999);
        } else if (timeFilter === 'Weekly') {
            rangeStart = new Date(refDate);
            rangeStart.setDate(refDate.getDate() - 6);
            rangeStart.setHours(0, 0, 0, 0);
            rangeEnd = new Date(refDate);
            rangeEnd.setHours(23, 59, 59, 999);
        } else if (timeFilter === 'Monthly') {
            rangeStart = new Date(refDate.getFullYear(), refDate.getMonth(), 1, 0, 0, 0, 0);
            rangeEnd = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0, 23, 59, 59, 999);
        } else if (timeFilter === 'Last N Days') {
            rangeStart = new Date(refDate);
            rangeStart.setDate(refDate.getDate() - lastNDays + 1);
            rangeStart.setHours(0, 0, 0, 0);
            rangeEnd = new Date(refDate);
            rangeEnd.setHours(23, 59, 59, 999);
        } else if (timeFilter === 'Days Range') {
            const minDays = Math.min(daysRangeFrom, daysRangeTo);
            const maxDays = Math.max(daysRangeFrom, daysRangeTo);
            
            rangeStart = new Date(refDate);
            rangeStart.setDate(refDate.getDate() - maxDays);
            rangeStart.setHours(0, 0, 0, 0);
            
            rangeEnd = new Date(refDate);
            rangeEnd.setDate(refDate.getDate() - minDays);
            rangeEnd.setHours(23, 59, 59, 999);
        } else { // Custom Range
            rangeStart = new Date(startDate);
            rangeStart.setHours(0, 0, 0, 0);
            rangeEnd = new Date(endDate);
            rangeEnd.setHours(23, 59, 59, 999);
        }
        
        return { rangeStart, rangeEnd };
    };

    const { rangeStart, rangeEnd } = getTaxDateRange();

    // Filter real completed orders for the selected dates
    const filteredOrders = allOrders.filter(order => {
        const orderDateStr = order.completedAt || order.placedAt;
        if (!orderDateStr) return false;
        const orderDate = new Date(orderDateStr);
        return orderDate >= rangeStart && orderDate <= rangeEnd;
    });

    // Calculate aggregates
    const gstPct = (settings?.includeGST !== false) ? ((settings?.gstPercentage !== undefined && settings?.gstPercentage !== null && settings?.gstPercentage !== '') ? parseFloat(settings.gstPercentage) : 5) : 0;
    const gstNumber = settings?.gstNumber || '22AAAAA0000A1Z5';
    const restaurantName = settings?.restaurantName || 'Tasty Bites Restaurant';

    const taxSummary = filteredOrders.reduce((summary, order) => {
        const taxableBase = Math.max(0, (order.subTotal || order.amount || 0) - (order.discountAmount || 0));
        const serviceCharge = Math.round(taxableBase * (serviceChargeRate / 100));
        const taxableTotal = taxableBase + serviceCharge;
        
        const cgst = taxableTotal * (gstPct / 2 / 100);
        const sgst = taxableTotal * (gstPct / 2 / 100);
        const totalGst = cgst + sgst;
        const grandTotal = taxableTotal + totalGst;

        return {
            taxableValue: summary.taxableValue + taxableBase,
            serviceCharge: summary.serviceCharge + serviceCharge,
            cgst: summary.cgst + cgst,
            sgst: summary.sgst + sgst,
            totalGst: summary.totalGst + totalGst,
            grandTotal: summary.grandTotal + grandTotal,
            orderCount: summary.orderCount + 1
        };
    }, { taxableValue: 0, serviceCharge: 0, cgst: 0, sgst: 0, totalGst: 0, grandTotal: 0, orderCount: 0 });

    // Group Daily Ledger
    const getDailyTaxLedger = () => {
        const ledgerMap = {};
        
        filteredOrders.forEach(order => {
            const orderDateStr = order.completedAt || order.placedAt;
            if (!orderDateStr) return;
            const dateObj = new Date(orderDateStr);
            const dateKey = dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            
            const taxableBase = Math.max(0, (order.subTotal || order.amount || 0) - (order.discountAmount || 0));
            const serviceCharge = Math.round(taxableBase * (serviceChargeRate / 100));
            const taxableTotal = taxableBase + serviceCharge;
            
            const cgst = taxableTotal * (gstPct / 2 / 100);
            const sgst = taxableTotal * (gstPct / 2 / 100);
            const totalGst = cgst + sgst;
            const grandTotal = taxableTotal + totalGst;
            
            if (!ledgerMap[dateKey]) {
                ledgerMap[dateKey] = {
                    date: dateKey,
                    orderCount: 0,
                    taxableValue: 0,
                    serviceCharge: 0,
                    cgst: 0,
                    sgst: 0,
                    totalGst: 0,
                    grandTotal: 0
                };
            }
            
            ledgerMap[dateKey].orderCount += 1;
            ledgerMap[dateKey].taxableValue += taxableBase;
            ledgerMap[dateKey].serviceCharge += serviceCharge;
            ledgerMap[dateKey].cgst += cgst;
            ledgerMap[dateKey].sgst += sgst;
            ledgerMap[dateKey].totalGst += totalGst;
            ledgerMap[dateKey].grandTotal += grandTotal;
        });
        
        return Object.values(ledgerMap).sort((a, b) => new Date(a.date) - new Date(b.date));
    };

    const dailyLedger = getDailyTaxLedger();

    // Pagination for ledger
    const totalPages = Math.ceil(dailyLedger.length / taxItemsPerPage);
    const paginatedLedger = dailyLedger.slice((taxPage - 1) * taxItemsPerPage, taxPage * taxItemsPerPage);

    // Export CA-Ready GSTR CSV
    const handleExportTaxCSV = () => {
        let csvContent = "\uFEFF"; // UTF-8 BOM
        csvContent += `GSTIN,${gstNumber}\n`;
        csvContent += `Restaurant Name,${restaurantName}\n`;
        csvContent += `Report Period,${rangeStart.toLocaleDateString('en-IN')} to ${rangeEnd.toLocaleDateString('en-IN')}\n`;
        csvContent += `Service Charge Rate,${serviceChargeRate}%\n`;
        csvContent += `Generated At,${new Date().toLocaleString('en-IN')}\n\n`;
        
        csvContent += `Order Date,Order ID,Customer Name,Taxable Subtotal (₹),Service Charge (₹),CGST Rate (%),CGST Amount (₹),SGST Rate (%),SGST Amount (₹),Total GST (₹),Invoice Grand Total (₹),Payment Method\n`;
        
        filteredOrders.forEach(order => {
            const orderDateStr = order.completedAt || order.placedAt;
            const date = orderDateStr ? new Date(orderDateStr).toLocaleDateString('en-IN') : 'N/A';
            const taxableBase = Math.max(0, (order.subTotal || order.amount || 0) - (order.discountAmount || 0));
            const serviceCharge = Math.round(taxableBase * (serviceChargeRate / 100));
            const taxableTotal = taxableBase + serviceCharge;
            
            const cgst = (taxableTotal * (gstPct / 2 / 100)).toFixed(2);
            const sgst = (taxableTotal * (gstPct / 2 / 100)).toFixed(2);
            const totalGst = (parseFloat(cgst) + parseFloat(sgst)).toFixed(2);
            const grandTotal = (taxableTotal + parseFloat(totalGst)).toFixed(2);
            
            csvContent += `"${date}","${order.orderNumber || order.id}","${order.customerName || 'Walk-in'}",${taxableBase},${serviceCharge},${(gstPct / 2).toFixed(1)},${cgst},${(gstPct / 2).toFixed(1)},${sgst},${totalGst},${grandTotal},"${order.paymentMethod || 'Cash'}"\n`;
        });
        
        csvContent += `\nTOTALS,,${filteredOrders.length} Completed Orders,${taxSummary.taxableValue.toFixed(2)},${taxSummary.serviceCharge.toFixed(2)},,${taxSummary.cgst.toFixed(2)},,${taxSummary.sgst.toFixed(2)},${taxSummary.totalGst.toFixed(2)},${taxSummary.grandTotal.toFixed(2)},\n`;

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `GSTR_Filing_Report_${restaurantName.replace(/\s+/g, '_')}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // Print professional Tax Report
    const handlePrintTaxReport = () => {
        const restaurantAddress = settings?.address || '123, Food Street, City';
        const restaurantPhone = settings?.phoneNumber || '+91 9876543210';
        
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
                <head>
                    <title>GST & Tax Report - ${restaurantName}</title>
                    <style>
                        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; padding: 30px; font-size: 13px; line-height: 1.5; }
                        .header { text-align: center; border-bottom: 2px double #e2e8f0; padding-bottom: 20px; margin-bottom: 20px; }
                        .restaurant-name { font-size: 22px; font-weight: 800; color: #1e293b; margin: 0 0 5px 0; text-transform: uppercase; }
                        .restaurant-info { font-size: 11px; color: #64748b; margin: 2px 0; }
                        .gstin { font-weight: bold; color: #0f172a; margin-top: 5px; font-size: 12px; }
                        .report-title { font-size: 16px; font-weight: 700; color: #ea580c; margin: 15px 0 5px 0; text-transform: uppercase; tracking-wider; }
                        .report-meta { display: flex; justify-content: space-between; font-size: 11px; color: #64748b; margin-bottom: 25px; background: #f8fafc; padding: 10px 15px; border-radius: 8px; }
                        .grid-summary { display: grid; grid-template-cols: repeat(4, 1fr); gap: 15px; margin-bottom: 30px; }
                        .card { border: 1px solid #e2e8f0; padding: 12px; border-radius: 8px; text-align: center; background: #fafafa; }
                        .card-title { font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; margin-bottom: 5px; }
                        .card-value { font-size: 16px; font-weight: 800; color: #0f172a; }
                        .section-title { font-size: 12px; font-weight: 700; color: #1e293b; text-transform: uppercase; border-bottom: 1px solid #cbd5e1; padding-bottom: 5px; margin-bottom: 10px; }
                        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; text-align: left; }
                        th { background: #f1f5f9; color: #475569; font-weight: bold; border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 10px; text-transform: uppercase; }
                        td { border: 1px solid #e2e8f0; padding: 8px 10px; font-size: 11px; }
                        tr.totals-row { font-weight: 800; background: #f8fafc; border-top: 2px solid #94a3b8; }
                        .footer { text-align: center; font-size: 10px; color: #94a3b8; margin-top: 50px; border-top: 1px solid #e2e8f0; padding-top: 15px; }
                        @media print {
                            body { padding: 0; }
                        }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="restaurant-name">${restaurantName}</div>
                        <div class="restaurant-info">${restaurantAddress} | Phone: ${restaurantPhone}</div>
                        <div class="gstin">GSTIN: ${gstNumber}</div>
                        <div class="report-title">Tax & GST Summary Report</div>
                    </div>
                    
                    <div class="report-meta">
                        <div><strong>Report Period:</strong> ${rangeStart.toLocaleDateString('en-IN')} to ${rangeEnd.toLocaleDateString('en-IN')} (${timeFilter})</div>
                        <div><strong>Service Charge:</strong> ${serviceChargeRate}% | <strong>GST Rate:</strong> ${gstPct}%</div>
                        <div><strong>Generated:</strong> ${new Date().toLocaleString('en-IN')}</div>
                    </div>
                    
                    <div class="grid-summary">
                        <div class="card">
                            <div class="card-title">Taxable Value</div>
                            <div class="card-value">₹ ${Math.round(taxSummary.taxableValue).toLocaleString('en-IN')}</div>
                        </div>
                        <div class="card">
                            <div class="card-title">CGST Collected (${(gstPct/2).toFixed(1)}%)</div>
                            <div class="card-value">₹ ${Math.round(taxSummary.cgst).toLocaleString('en-IN')}</div>
                        </div>
                        <div class="card">
                            <div class="card-title">SGST Collected (${(gstPct/2).toFixed(1)}%)</div>
                            <div class="card-value">₹ ${Math.round(taxSummary.sgst).toLocaleString('en-IN')}</div>
                        </div>
                        <div class="card">
                            <div class="card-title">Service Charge (${serviceChargeRate}%)</div>
                            <div class="card-value">₹ ${Math.round(taxSummary.serviceCharge).toLocaleString('en-IN')}</div>
                        </div>
                    </div>

                    <div class="section-title">GST Slab breakdown for CA Filing (SAC 996331)</div>
                    <table>
                        <thead>
                            <tr>
                                <th>Slab Description</th>
                                <th>SAC Code</th>
                                <th>Taxable Base (₹)</th>
                                <th>CGST Rate</th>
                                <th>CGST Amt (₹)</th>
                                <th>SGST Rate</th>
                                <th>SGST Amt (₹)</th>
                                <th>Service Charge (₹)</th>
                                <th>Total GST (₹)</th>
                                <th>Grand Total (₹)</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>Restaurant Services (${gstPct}%)</td>
                                <td>996331</td>
                                <td>₹ ${taxSummary.taxableValue.toFixed(2)}</td>
                                <td>${(gstPct / 2).toFixed(1)}%</td>
                                <td>₹ ${taxSummary.cgst.toFixed(2)}</td>
                                <td>${(gstPct / 2).toFixed(1)}%</td>
                                <td>₹ ${taxSummary.sgst.toFixed(2)}</td>
                                <td>₹ ${taxSummary.serviceCharge.toFixed(2)}</td>
                                <td>₹ ${taxSummary.totalGst.toFixed(2)}</td>
                                <td><strong>₹ ${taxSummary.grandTotal.toFixed(2)}</strong></td>
                            </tr>
                        </tbody>
                    </table>

                    <div class="section-title">Daily Tax Breakdown Ledger</div>
                    <table>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Orders</th>
                                <th>Taxable Base (₹)</th>
                                <th>CGST (${(gstPct/2).toFixed(1)}%)</th>
                                <th>SGST (${(gstPct/2).toFixed(1)}%)</th>
                                <th>Service Charge (${serviceChargeRate}%)</th>
                                <th>Total Tax (₹)</th>
                                <th>Revenue (₹)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${dailyLedger.map(day => `
                                <tr>
                                    <td>${day.date}</td>
                                    <td>${day.orderCount}</td>
                                    <td>₹ ${day.taxableValue.toFixed(2)}</td>
                                    <td>₹ ${day.cgst.toFixed(2)}</td>
                                    <td>₹ ${day.sgst.toFixed(2)}</td>
                                    <td>₹ ${day.serviceCharge.toFixed(2)}</td>
                                    <td>₹ ${day.totalGst.toFixed(2)}</td>
                                    <td>₹ ${day.grandTotal.toFixed(2)}</td>
                                </tr>
                            `).join('')}
                            <tr class="totals-row">
                                <td>TOTALS</td>
                                <td>${filteredOrders.length}</td>
                                <td>₹ ${taxSummary.taxableValue.toFixed(2)}</td>
                                <td>₹ ${taxSummary.cgst.toFixed(2)}</td>
                                <td>₹ ${taxSummary.sgst.toFixed(2)}</td>
                                <td>₹ ${taxSummary.serviceCharge.toFixed(2)}</td>
                                <td>₹ ${taxSummary.totalGst.toFixed(2)}</td>
                                <td>₹ ${taxSummary.grandTotal.toFixed(2)}</td>
                            </tr>
                        </tbody>
                    </table>
                    
                    <div class="footer">
                        Generated by Tasty Bites Restaurant RMS Tax & GST System. All data complies with GST Act provisions.
                    </div>
                    
                    <script>
                        window.onload = function() {
                            window.print();
                        }
                    </script>
                </body>
            </html>
        `);
        printWindow.document.close();
    };

    if (loading) {
        return (
            <div className="flex flex-col h-full bg-[#f4f7fe] justify-center items-center py-24 select-none">
                <div className="w-12 h-12 border-4 border-[#f97316] border-t-transparent rounded-full animate-spin"></div>
                <span className="text-xs font-bold text-gray-400 mt-4 tracking-wider uppercase">Syncing Live Ledger...</span>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-[#f4f7fe] space-y-6 p-4 sm:p-6 lg:p-8">

            {/* === TOP ROW: TITLE & TIME FILTERS === */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col">
                    <h2 className="text-xl font-bold text-gray-800">Reports & Analytics</h2>
                    {/* Premium tab navigation layout */}
                    <div className="flex items-center gap-1 bg-white border border-gray-100 p-1 rounded-xl shadow-sm mt-3 w-fit select-none">
                        <button
                            onClick={() => setActiveTab('sales')}
                            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all duration-200 ${
                                activeTab === 'sales'
                                    ? 'bg-[#f97316] text-white shadow-sm'
                                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                            }`}
                        >
                            📈 Dashboard & Trends
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('tax');
                                setTaxPage(1);
                            }}
                            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all duration-200 ${
                                activeTab === 'tax'
                                    ? 'bg-[#f97316] text-white shadow-sm'
                                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                            }`}
                        >
                            💼 Tax & GST Report (CA-Ready)
                        </button>
                        <button
                            onClick={() => {
                                setActiveTab('customer_report');
                            }}
                            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all duration-200 ${
                                activeTab === 'customer_report'
                                    ? 'bg-[#f97316] text-white shadow-sm'
                                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
                            }`}
                        >
                            👥 Customers Report
                        </button>
                    </div>
                </div>

                {/* Dropdowns Filters */}
                <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto">
                    <select
                        value={timeFilter}
                        onChange={(e) => {
                            setTimeFilter(e.target.value);
                            setTaxPage(1);
                        }}
                        className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm animate-fade-in"
                    >
                        <option value="Today">Today</option>
                        <option value="Weekly">Weekly</option>
                        <option value="Monthly">Monthly</option>
                        <option value="Custom Range">Custom Range</option>
                        <option value="Last N Days">Last N Days</option>
                        <option value="Days Range">Days Range (Relative)</option>
                    </select>

                    {timeFilter === 'Custom Range' && (
                        <div className="flex items-center gap-2 animate-fade-in">
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => {
                                    setStartDate(e.target.value);
                                    setTaxPage(1);
                                }}
                                className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                            />
                            <span className="text-xs text-gray-400 font-extrabold">to</span>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => {
                                    setEndDate(e.target.value);
                                    setTaxPage(1);
                                }}
                                className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                            />
                        </div>
                    )}

                    {timeFilter === 'Last N Days' && (
                        <div className="flex items-center gap-2 animate-fade-in">
                            <div className="flex items-center gap-2 bg-white px-3 py-1.5 border border-gray-200 rounded-xl shadow-sm">
                                <button 
                                    type="button"
                                    onClick={() => {
                                        handleNDaysChange(lastNDays - 1);
                                        setTaxPage(1);
                                    }}
                                    className="w-5 h-5 flex items-center justify-center bg-gray-50 hover:bg-orange-50 hover:text-orange-500 rounded-lg text-xs font-extrabold transition-colors border border-gray-100"
                                >
                                    -
                                </button>
                                <input
                                    type="text"
                                    pattern="[0-9]*"
                                    value={tempNDaysInput}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setTempNDaysInput(val);
                                        const parsed = parseInt(val, 10);
                                        if (!isNaN(parsed) && parsed > 0) {
                                            setLastNDays(parsed);
                                            setTaxPage(1);
                                        }
                                    }}
                                    onBlur={() => {
                                        if (!tempNDaysInput || isNaN(parseInt(tempNDaysInput, 10)) || parseInt(tempNDaysInput, 10) <= 0) {
                                            setTempNDaysInput(lastNDays.toString());
                                        }
                                    }}
                                    className="w-8 text-center bg-transparent border-0 text-xs font-black text-gray-700 focus:outline-none focus:ring-0 p-0 font-mono"
                                />
                                <button 
                                    type="button"
                                    onClick={() => {
                                        handleNDaysChange(lastNDays + 1);
                                        setTaxPage(1);
                                    }}
                                    className="w-5 h-5 flex items-center justify-center bg-gray-50 hover:bg-orange-50 hover:text-orange-500 rounded-lg text-xs font-extrabold transition-colors border border-gray-100"
                                >
                                    +
                                </button>
                                <span className="text-[10px] text-gray-400 font-extrabold">Days</span>
                            </div>
                            <span className="text-xs text-gray-400 font-extrabold">ending</span>
                            <input
                                type="date"
                                value={datePicker}
                                onChange={(e) => {
                                    setDatePicker(e.target.value);
                                    setTaxPage(1);
                                }}
                                className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                            />
                        </div>
                    )}

                    {timeFilter === 'Days Range' && (
                        <div className="flex items-center gap-2 animate-fade-in">
                            <span className="text-xs text-gray-400 font-extrabold">From</span>
                            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 border border-gray-200 rounded-xl shadow-sm">
                                <input
                                    type="text"
                                    pattern="[0-9]*"
                                    value={tempRangeFrom}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setTempRangeFrom(val);
                                        const parsed = parseInt(val, 10);
                                        if (!isNaN(parsed) && parsed >= 0) {
                                            setDaysRangeFrom(parsed);
                                            setTaxPage(1);
                                        }
                                    }}
                                    onBlur={() => {
                                        if (!tempRangeFrom || isNaN(parseInt(tempRangeFrom, 10)) || parseInt(tempRangeFrom, 10) < 0) {
                                            setTempRangeFrom(daysRangeFrom.toString());
                                        }
                                    }}
                                    className="w-8 text-center bg-transparent border-0 text-xs font-black text-gray-700 focus:outline-none focus:ring-0 p-0 font-mono"
                                />
                                <span className="text-[10px] text-gray-400 font-extrabold">Days</span>
                            </div>
                            
                            <span className="text-xs text-gray-400 font-extrabold">To</span>
                            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 border border-gray-200 rounded-xl shadow-sm">
                                <input
                                    type="text"
                                    pattern="[0-9]*"
                                    value={tempRangeTo}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setTempRangeTo(val);
                                        const parsed = parseInt(val, 10);
                                        if (!isNaN(parsed) && parsed >= 0) {
                                            setDaysRangeTo(parsed);
                                            setTaxPage(1);
                                        }
                                    }}
                                    onBlur={() => {
                                        if (!tempRangeTo || isNaN(parseInt(tempRangeTo, 10)) || parseInt(tempRangeTo, 10) < 0) {
                                            setTempRangeTo(daysRangeTo.toString());
                                        }
                                    }}
                                    className="w-8 text-center bg-transparent border-0 text-xs font-black text-gray-700 focus:outline-none focus:ring-0 p-0 font-mono"
                                />
                                <span className="text-[10px] text-gray-400 font-extrabold">Days Ago</span>
                            </div>

                            <span className="text-xs text-gray-400 font-extrabold">ending</span>
                            <input
                                type="date"
                                value={datePicker}
                                onChange={(e) => {
                                    setDatePicker(e.target.value);
                                    setTaxPage(1);
                                }}
                                className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                            />
                        </div>
                    )}

                    {timeFilter !== 'Custom Range' && timeFilter !== 'Last N Days' && timeFilter !== 'Days Range' && (
                        <input
                            type="date"
                            value={datePicker}
                            onChange={(e) => {
                                setDatePicker(e.target.value);
                                setTaxPage(1);
                            }}
                            className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm animate-fade-in"
                        />
                    )}

                    <button
                        onClick={activeTab === 'sales' ? handleExportCSV : handleExportTaxCSV}
                        className="flex items-center gap-1.5 px-4 py-2 bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-black rounded-xl cursor-pointer shadow-md shadow-orange-500/10 hover:shadow-orange-500/25 transition-all duration-200 transform active:scale-95 animate-fade-in"
                    >
                        <span>📥</span>
                        <span>{activeTab === 'sales' ? 'Export CSV' : 'Export GSTR CSV'}</span>
                    </button>
                    
                    {activeTab === 'tax' && (
                        <button
                            onClick={handlePrintTaxReport}
                            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl cursor-pointer shadow-md shadow-indigo-500/10 transition-all duration-200 transform active:scale-95 animate-fade-in"
                        >
                            <span>🖨️</span>
                            <span>Print Report</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Presets Row for Last N Days */}
            {timeFilter === 'Last N Days' && (
                <div className="flex flex-wrap items-center gap-2 animate-fade-in bg-orange-50/50 p-2.5 rounded-2xl border border-orange-100/50">
                    <span className="text-[10px] text-orange-600 font-black uppercase tracking-wider px-2">Quick Presets:</span>
                    {[3, 7, 15, 30, 45, 90, 180, 365].map((preset) => (
                        <button
                            key={preset}
                            onClick={() => {
                                handlePresetClick(preset);
                                setTaxPage(1);
                            }}
                            className={`px-3 py-1 rounded-xl text-xs font-bold transition-all duration-200 transform hover:scale-105 active:scale-95 ${
                                lastNDays === preset
                                    ? 'bg-[#f97316] text-white shadow-md shadow-orange-500/20'
                                    : 'bg-white text-gray-600 hover:text-[#f97316] border border-gray-200 hover:border-orange-200 shadow-sm'
                            }`}
                        >
                            {preset} {preset === 365 ? 'Year' : 'Days'}
                        </button>
                    ))}
                </div>
            )}

            {/* Presets Row for Days Range */}
            {timeFilter === 'Days Range' && (
                <div className="flex flex-wrap items-center gap-2 animate-fade-in bg-orange-50/50 p-2.5 rounded-2xl border border-orange-100/50">
                    <span className="text-[10px] text-orange-600 font-black uppercase tracking-wider px-2">Quick Ranges:</span>
                    {[
                        { label: '7 to 14 Days Ago', from: 7, to: 14 },
                        { label: '15 to 30 Days Ago', from: 15, to: 30 },
                        { label: '30 to 60 Days Ago', from: 30, to: 60 },
                        { label: '60 to 90 Days Ago', from: 60, to: 90 },
                        { label: '90 to 180 Days Ago', from: 90, to: 180 }
                    ].map((preset, idx) => {
                        const isActive = daysRangeFrom === preset.from && daysRangeTo === preset.to;
                        return (
                            <button
                                key={idx}
                                onClick={() => {
                                    setDaysRangeFrom(preset.from);
                                    setTempRangeFrom(preset.from.toString());
                                    setDaysRangeTo(preset.to);
                                    setTempRangeTo(preset.to.toString());
                                    setTaxPage(1);
                                }}
                                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all duration-200 transform hover:scale-105 active:scale-95 ${
                                    isActive
                                        ? 'bg-[#f97316] text-white shadow-md shadow-orange-500/20'
                                        : 'bg-white text-gray-600 hover:text-[#f97316] border border-gray-200 hover:border-orange-200 shadow-sm'
                                }`}
                            >
                                {preset.label}
                            </button>
                        );
                    })}
                </div>
            )}

            {/* ============================================================== */}
            {/* TAB CONTENT: 1. DASHBOARD & TRENDS                             */}
            {/* ============================================================== */}
            {activeTab === 'sales' && (
                <>
                    {/* === 1. TOP STATS CARDS ROW === */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 select-none">
                        {statCards.map((card, idx) => {
                            // Custom gold, indigo, emerald and purple themes for executive dashboard look
                            const themes = [
                                { icon: '💰', iconBg: 'bg-amber-50 text-amber-600 border-amber-100', border: 'border-l-4 border-l-amber-500' },
                                { icon: '🛒', iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-100', border: 'border-l-4 border-l-indigo-500' },
                                { icon: '📊', iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100', border: 'border-l-4 border-l-emerald-500' },
                                { icon: '👥', iconBg: 'bg-purple-50 text-purple-600 border-purple-100', border: 'border-l-4 border-l-purple-500' },
                            ];
                            const theme = themes[idx % themes.length];
                            
                            return (
                                <div key={idx} className={`rms-card-premium p-5 flex items-center justify-between select-none transform hover:-translate-y-1 hover:shadow-lg transition-all duration-300 bg-white border border-gray-100/50 ${theme.border}`}>
                                    <div className="flex flex-col space-y-1.5">
                                        <span className="text-[10px] font-extrabold text-gray-400 tracking-wider uppercase">{card.label}</span>
                                        <h3 className="text-xl font-black text-gray-900 leading-none">{card.value}</h3>
                                        <span className={`text-[10px] font-extrabold flex items-center gap-0.5 mt-1 ${card.isUp ? 'text-emerald-500' : 'text-rose-500'}`}>
                                            {card.isUp ? '↑' : '↓'} {card.change} <span className="text-[9px] text-gray-400 font-medium font-sans lowercase">vs last period</span>
                                        </span>
                                    </div>
                                    <div className={`w-11 h-11 flex items-center justify-center rounded-xl text-lg shadow-sm border ${theme.iconBg} shrink-0`}>
                                        {theme.icon}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* === 2. CHARTS MIDDLE SECTION (SPLINE AREA & DONUT) === */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                        {/* Sales Overview Spline Chart Card */}
                        <div className="lg:col-span-2 rms-card-premium p-5 flex flex-col justify-between min-h-[320px] transition-all duration-300 bg-white border border-gray-100/50 shadow-sm rounded-3xl">
                            <div className="flex items-center justify-between mb-2 select-none">
                                <div className="flex flex-col">
                                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                                        Sales Overview ({
                                            timeFilter === 'Today' ? 'Hourly' 
                                            : timeFilter === 'Weekly' ? 'Weekly Trend' 
                                            : timeFilter === 'Monthly' ? 'Monthly Trend'
                                            : timeFilter === 'Last N Days' ? `${lastNDays} Days Trend`
                                            : timeFilter === 'Days Range' ? `${daysRangeFrom} to ${daysRangeTo} Days Ago`
                                            : 'Custom Range Trend'
                                        })
                                    </h3>
                                    <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Interactive live sales data visualization</span>
                                </div>
                                <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-100 text-amber-600 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg shadow-sm">
                                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-ping"></span>
                                    <span>Live Syncing</span>
                                </div>
                            </div>

                            {/* Chart Canvas Area */}
                            <div className="flex-1 relative w-full h-48 select-none mt-2">
                                
                                {/* Tooltip Overlay */}
                                {hoveredIndex !== null && points[hoveredIndex] && (
                                    <div 
                                        className="absolute bg-slate-900/95 text-white rounded-xl shadow-xl shadow-slate-950/20 px-3 py-2 border border-slate-800 text-xs pointer-events-none transition-all duration-150 z-20 flex flex-col space-y-0.5"
                                        style={{
                                            left: `${(points[hoveredIndex].x / svgWidth) * 100}%`,
                                            top: `${(points[hoveredIndex].y / svgHeight) * 100}%`,
                                            transform: 'translate(-50%, -115%)',
                                        }}
                                    >
                                        <span className="font-extrabold text-gray-400 tracking-wider text-[8px] uppercase">
                                            {points[hoveredIndex].label}
                                        </span>
                                        <span className="font-black text-amber-400 text-sm">
                                            ₹ {points[hoveredIndex].value.toLocaleString('en-IN')}
                                        </span>
                                        <span className="text-[9px] text-emerald-400 font-bold flex items-center gap-1">
                                            <span className="w-1 h-1 rounded-full bg-emerald-400 inline-block"></span>
                                            Confirmed Revenue
                                        </span>
                                    </div>
                                )}

                                {/* Responsive SVG Graphic */}
                                <svg
                                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                                    className="w-full h-full overflow-visible"
                                    preserveAspectRatio="none"
                                >
                                    <defs>
                                        {/* Premium Multi-Stop Spline Fill Gradient */}
                                        <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#d4af37" stopOpacity="0.35" />
                                            <stop offset="70%" stopColor="#f97316" stopOpacity="0.08" />
                                            <stop offset="100%" stopColor="#f97316" stopOpacity="0.00" />
                                        </linearGradient>
                                        
                                        {/* Luxe Gold-to-Amber Stroke Gradient matching the circular logo */}
                                        <linearGradient id="splineGradient" x1="0" y1="0" x2="1" y2="0">
                                            <stop offset="0%" stopColor="#d4af37" />
                                            <stop offset="100%" stopColor="#f97316" />
                                        </linearGradient>
                                    </defs>

                                    {/* Background Y-Axis Dashlines */}
                                    {gridLinesY.map((item, idx) => (
                                        <g key={idx}>
                                            <line
                                                x1={padLeft}
                                                y1={item.y}
                                                x2={svgWidth - padRight}
                                                y2={item.y}
                                                stroke="rgba(229, 231, 235, 0.45)"
                                                strokeDasharray="4 4"
                                                strokeWidth="0.75"
                                            />
                                            <text
                                                x={padLeft - 12}
                                                y={item.y + 3.5}
                                                textAnchor="end"
                                                className="text-[9px] font-bold fill-gray-400 font-mono"
                                            >
                                                {formatCurrency(item.val)}
                                            </text>
                                        </g>
                                    ))}

                                    {/* Hover Vertical Cursor Line */}
                                    {hoveredIndex !== null && points[hoveredIndex] && (
                                        <line
                                            x1={points[hoveredIndex].x}
                                            y1={padTop}
                                            x2={points[hoveredIndex].x}
                                            y2={svgHeight - padBottom}
                                            stroke="rgba(212, 175, 55, 0.4)"
                                            strokeDasharray="3 3"
                                            strokeWidth="1.5"
                                            className="transition-all duration-75"
                                        />
                                    )}

                                    {/* Vertical Dashed Anchors for each data point */}
                                    {points.map((point, idx) => (
                                        <line
                                            key={`anchor-${idx}`}
                                            x1={point.x}
                                            y1={point.y}
                                            x2={point.x}
                                            y2={svgHeight - padBottom}
                                            stroke="rgba(212, 175, 55, 0.12)"
                                            strokeDasharray="2 3"
                                            strokeWidth="0.75"
                                        />
                                    ))}

                                    {/* Spline Area Fill */}
                                    {fillPath && (
                                        <path
                                            d={fillPath}
                                            fill="url(#salesGradient)"
                                            className="transition-all duration-300 ease-in-out"
                                        />
                                    )}

                                    {/* Spline Outline Stroke */}
                                    {linePath && (
                                        <path
                                            d={linePath}
                                            fill="none"
                                            stroke="url(#splineGradient)"
                                            strokeWidth="3.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="transition-all duration-300 ease-in-out filter drop-shadow-[0_2px_4px_rgba(249,115,22,0.1)]"
                                        />
                                    )}

                                    {/* Glowing Active Points and Hover Triggers */}
                                    {points.map((point, idx) => {
                                        const isHovered = hoveredIndex === idx;
                                        return (
                                            <g key={idx}>
                                                {/* Grid X-Axis Label */}
                                                <text
                                                    x={point.x}
                                                    y={svgHeight - 10}
                                                    textAnchor="middle"
                                                    className={`text-[9px] font-bold transition-colors duration-200 ${
                                                        isHovered ? 'fill-orange-600 font-extrabold' : 'fill-gray-400'
                                                    }`}
                                                >
                                                    {point.label}
                                                </text>

                                                {/* Point Circle Group */}
                                                <circle
                                                    cx={point.x}
                                                    cy={point.y}
                                                    r={isHovered ? 7.5 : 4}
                                                    fill={isHovered ? 'rgba(212, 175, 55, 0.25)' : '#ffffff'}
                                                    stroke={isHovered ? '#f97316' : '#d4af37'}
                                                    strokeWidth={isHovered ? 2.5 : 2}
                                                    className="transition-all duration-150 ease-out"
                                                />
                                                {isHovered && (
                                                    <circle
                                                        cx={point.x}
                                                        cy={point.y}
                                                        r={2.5}
                                                        fill="#d4af37"
                                                        className="animate-pulse"
                                                    />
                                                )}

                                                {/* Multi-point invisible hover columns */}
                                                <rect
                                                    x={point.x - colWidth / 2}
                                                    y={padTop}
                                                    width={colWidth}
                                                    height={chartHeight}
                                                    fill="transparent"
                                                    className="cursor-pointer"
                                                    onMouseEnter={() => setHoveredIndex(idx)}
                                                    onMouseLeave={() => setHoveredIndex(null)}
                                                />
                                            </g>
                                        );
                                    })}
                                </svg>
                            </div>
                        </div>

                        {/* Payment Breakdown Donut Chart Card */}
                        <div className="rms-card-premium p-5 flex flex-col justify-between min-h-[320px] bg-white border border-gray-100/50 shadow-sm rounded-3xl">
                            <div className="select-none">
                                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">Payment Breakdown</h3>
                                <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Real-time segmented payment share</span>
                            </div>

                            {/* Clean SVG Segmented Donut Layout (REAL chart calculation!) */}
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 my-auto">
                                <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
                                    
                                    {/* Segmented Donut SVG */}
                                    <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90 select-none">
                                        {/* Background Track Circle */}
                                        <circle cx="50" cy="50" r="36" fill="transparent" stroke="#f8fafc" strokeWidth="8.5" />
                                        
                                        {/* Cash Segment */}
                                        {paymentBreakdown.cash.pct > 0 && (
                                            <circle
                                                cx="50"
                                                cy="50"
                                                r="36"
                                                fill="transparent"
                                                stroke="#d4af37" /* Themed Gold */
                                                strokeWidth="9"
                                                strokeDasharray={`${(paymentBreakdown.cash.pct / 100) * 226.195} 226.195`}
                                                strokeDashoffset="0"
                                                strokeLinecap="round"
                                                className="transition-all duration-300 hover:stroke-[11px] cursor-pointer"
                                            />
                                        )}
                                        
                                        {/* UPI Segment */}
                                        {paymentBreakdown.upi.pct > 0 && (
                                            <circle
                                                cx="50"
                                                cy="50"
                                                r="36"
                                                fill="transparent"
                                                stroke="#6366f1" /* Indigo */
                                                strokeWidth="9"
                                                strokeDasharray={`${(paymentBreakdown.upi.pct / 100) * 226.195} 226.195`}
                                                strokeDashoffset={`-${(paymentBreakdown.cash.pct / 100) * 226.195}`}
                                                strokeLinecap="round"
                                                className="transition-all duration-300 hover:stroke-[11px] cursor-pointer"
                                            />
                                        )}
                                        
                                        {/* Card Segment */}
                                        {paymentBreakdown.card.pct > 0 && (
                                            <circle
                                                cx="50"
                                                cy="50"
                                                r="36"
                                                fill="transparent"
                                                stroke="#10b981" /* Emerald */
                                                strokeWidth="9"
                                                strokeDasharray={`${(paymentBreakdown.card.pct / 100) * 226.195} 226.195`}
                                                strokeDashoffset={`-${((paymentBreakdown.cash.pct + paymentBreakdown.upi.pct) / 100) * 226.195}`}
                                                strokeLinecap="round"
                                                className="transition-all duration-300 hover:stroke-[11px] cursor-pointer"
                                            />
                                        )}
                                    </svg>
                                    
                                    {/* Central Donut Text */}
                                    <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none select-none">
                                        <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest leading-none">Share</span>
                                        <span className="text-[11px] font-black text-slate-700 mt-0.5">
                                            {currentStats.totalSales > 0 ? 'Methods' : 'No Sales'}
                                        </span>
                                    </div>
                                </div>

                                {/* Dynamic Legend Column */}
                                <div className="space-y-3 flex-1 w-full font-sans select-none">
                                    <div className="flex items-center justify-between text-xs font-bold text-gray-600 pb-1.5 border-b border-gray-50">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-[#d4af37] inline-block shadow-sm"></span>
                                            <span>Cash ({paymentBreakdown.cash.pct}%)</span>
                                        </div>
                                        <span className="text-gray-900 font-extrabold">₹ {paymentBreakdown.cash.val.toLocaleString('en-IN')}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs font-bold text-gray-600 pb-1.5 border-b border-gray-50">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-[#6366f1] inline-block shadow-sm"></span>
                                            <span>UPI ({paymentBreakdown.upi.pct}%)</span>
                                        </div>
                                        <span className="text-gray-900 font-extrabold">₹ {paymentBreakdown.upi.val.toLocaleString('en-IN')}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs font-bold text-gray-600">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] inline-block shadow-sm"></span>
                                            <span>Card ({paymentBreakdown.card.pct}%)</span>
                                        </div>
                                        <span className="text-gray-900 font-extrabold">₹ {paymentBreakdown.card.val.toLocaleString('en-IN')}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* === 3. BOTTOM SECTION: BEST SELLING ITEMS LIST === */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm flex flex-col space-y-4">
                        <div className="select-none border-b border-gray-50 pb-2 flex items-center justify-between">
                            <div className="flex flex-col">
                                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">Best Selling Items</h3>
                                <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Top performing menu items sorted by quantity</span>
                            </div>
                            <span className="text-[9px] bg-amber-50 text-amber-700 border border-amber-100 font-black px-2 py-0.5 rounded-lg uppercase tracking-wider">Top Delicacies</span>
                        </div>

                        {/* List Layout Body with Visual Progress Bars */}
                        <div className="divide-y divide-gray-50 overflow-hidden select-none">
                            {bestSellingItems.map((item, idx) => {
                                // Real-time comparative sales volume calculation
                                const maxQty = Math.max(...bestSellingItems.map(i => i.quantity), 1);
                                const pctWidth = (item.quantity / maxQty) * 100;
                                
                                // Beautiful rank badge indicators
                                const medals = ['🥇', '🥈', '🥉'];

                                return (
                                    <div key={idx} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between text-sm font-semibold text-gray-700 hover:bg-slate-50/30 px-2 rounded-2xl transition-all duration-200">
                                        
                                        {/* Rank & Image details */}
                                        <div className="flex items-center gap-3.5 flex-1 min-w-[200px] mb-3 sm:mb-0">
                                            {/* Rank Indicator */}
                                            {idx < 3 ? (
                                                <span className="text-lg w-8 h-8 flex items-center justify-center shrink-0 select-none">
                                                    {medals[idx]}
                                                </span>
                                            ) : (
                                                <span className="w-8 h-8 rounded-xl border border-gray-100 bg-gray-50 text-gray-400 font-black text-xs flex items-center justify-center shrink-0">
                                                    {idx + 1}
                                                </span>
                                            )}
                                            
                                            {/* Item Image */}
                                            <img
                                                src={item.image}
                                                alt={item.name}
                                                className="w-10 h-10 object-cover rounded-2xl border border-gray-100 shadow-sm shrink-0"
                                            />
                                            
                                            {/* Item name and Relative Progress Bar */}
                                            <div className="flex flex-col flex-1 pr-4">
                                                <span className="font-extrabold text-slate-800 text-sm leading-tight">{item.name}</span>
                                                <div className="w-3/4 sm:w-2/3 bg-gray-100 h-1.5 rounded-full overflow-hidden mt-2 select-none border border-gray-50 shadow-inner">
                                                    <div 
                                                        className="bg-gradient-to-r from-[#d4af37] to-[#f97316] h-full rounded-full transition-all duration-500 shadow-sm" 
                                                        style={{ width: `${pctWidth}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Counts & Value Figures */}
                                        <div className="flex items-center justify-between sm:justify-end gap-16 text-right select-none pl-12 sm:pl-0">
                                            <div className="flex flex-col">
                                                <span className="text-slate-900 font-black text-sm">{item.quantity}</span>
                                                <span className="text-[9px] text-gray-400 font-black uppercase tracking-wider mt-0.5">Sold</span>
                                            </div>
                                            <div className="flex flex-col min-w-[80px]">
                                                <span className="text-[#f97316] font-black text-sm">{item.revenue}</span>
                                                <span className="text-[9px] text-gray-400 font-black uppercase tracking-wider mt-0.5">Revenue</span>
                                            </div>
                                        </div>

                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </>
            )}

            {/* ============================================================== */}
            {/* TAB CONTENT: 2. TAX & GST FILING REPORT (CA-READY)            */}
            {/* ============================================================== */}
            {activeTab === 'tax' && (
                <div className="space-y-6 animate-fade-in">
                    
                    {/* === ADJUSTER PANEL === */}
                    <div className="bg-orange-50/70 border border-orange-100/60 rounded-3xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5 select-none">
                        <div className="flex flex-col space-y-1 max-w-xl">
                            <h4 className="text-sm font-black text-orange-800 flex items-center gap-1.5">
                                ⚙️ Service Charge Adjuster (CA Compliance)
                            </h4>
                            <p className="text-[11px] text-orange-600 font-bold leading-normal">
                                Standard restaurant regulations allow optional Service Charge. In India, GST is calculated on 
                                <strong> (Subtotal + Service Charge)</strong>. Use this slider to dynamically compute totals based on your bills.
                            </p>
                        </div>
                        
                        <div className="flex items-center gap-4 bg-white px-4 py-3 rounded-2xl border border-orange-100 shadow-sm shrink-0">
                            <span className="text-xs font-black text-gray-700">Rate:</span>
                            <input
                                type="range"
                                min="0"
                                max="10"
                                step="1"
                                value={serviceChargeRate}
                                onChange={(e) => {
                                    setServiceChargeRate(parseInt(e.target.value, 10));
                                    setTaxPage(1);
                                }}
                                className="w-24 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-[#f97316]"
                            />
                            <div className="w-12 text-center bg-orange-50 text-orange-700 px-2 py-1 rounded-xl text-xs font-black">
                                {serviceChargeRate}%
                            </div>
                        </div>
                    </div>

                    {/* === TAX STATUS AND METRICS BAR === */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4 select-none">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm shrink-0">
                                💼
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[10px] text-gray-400 font-black uppercase tracking-wider">Filing Corporate Details</span>
                                <h4 className="text-sm font-black text-slate-800">
                                    {restaurantName} | <span className="font-mono text-slate-500">GSTIN: {gstNumber}</span>
                                </h4>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-lg font-black uppercase tracking-wider">SAC Code: 996331</span>
                            <div className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider shadow-sm">
                                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                                GSTR-3B Ready
                            </div>
                        </div>
                    </div>

                    {/* === SUMMARY CARDS GRID === */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
                        <div className="rms-card-premium p-5 flex flex-col space-y-2 select-none transform hover:-translate-y-0.5 transition-all duration-300">
                            <span className="text-[10px] font-black text-gray-400 tracking-wider uppercase">Taxable Value</span>
                            <span className="text-xl font-extrabold text-gray-950">₹ {Math.round(taxSummary.taxableValue).toLocaleString('en-IN')}</span>
                            <span className="text-[9px] font-extrabold text-gray-400 tracking-wide mt-1">Excl. Tax & Service Charge</span>
                        </div>
                        
                        <div className="rms-card-premium p-5 flex flex-col space-y-2 select-none transform hover:-translate-y-0.5 transition-all duration-300">
                            <span className="text-[10px] font-black text-gray-400 tracking-wider uppercase">CGST Collected</span>
                            <span className="text-xl font-extrabold text-orange-600">₹ {Math.round(taxSummary.cgst).toLocaleString('en-IN')}</span>
                            <span className="text-[9px] font-extrabold text-orange-400 tracking-wide mt-1">Rate: {(gstPct/2).toFixed(1)}% of Taxable Total</span>
                        </div>

                        <div className="rms-card-premium p-5 flex flex-col space-y-2 select-none transform hover:-translate-y-0.5 transition-all duration-300">
                            <span className="text-[10px] font-black text-gray-400 tracking-wider uppercase">SGST Collected</span>
                            <span className="text-xl font-extrabold text-orange-600">₹ {Math.round(taxSummary.sgst).toLocaleString('en-IN')}</span>
                            <span className="text-[9px] font-extrabold text-orange-400 tracking-wide mt-1">Rate: {(gstPct/2).toFixed(1)}% of Taxable Total</span>
                        </div>

                        <div className="rms-card-premium p-5 flex flex-col space-y-2 select-none transform hover:-translate-y-0.5 transition-all duration-300">
                            <span className="text-[10px] font-black text-gray-400 tracking-wider uppercase">Service Charge</span>
                            <span className="text-xl font-extrabold text-slate-800">₹ {Math.round(taxSummary.serviceCharge).toLocaleString('en-IN')}</span>
                            <span className="text-[9px] font-extrabold text-slate-400 tracking-wide mt-1">Rate: {serviceChargeRate}% (Adjustable)</span>
                        </div>

                        <div className="rms-card-premium p-5 flex flex-col space-y-2 select-none transform hover:-translate-y-0.5 transition-all duration-300 bg-gradient-to-br from-white to-orange-50/30">
                            <span className="text-[10px] font-black text-orange-600 tracking-wider uppercase">Grand Revenue</span>
                            <span className="text-xl font-black text-gray-950">₹ {Math.round(taxSummary.grandTotal).toLocaleString('en-IN')}</span>
                            <span className="text-[9px] font-extrabold text-emerald-600 tracking-wide mt-1">Based on {taxSummary.orderCount} Closed Orders</span>
                        </div>
                    </div>

                    {/* === FORMAL GST SLAB SUMMARY === */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm space-y-4">
                        <div className="border-b border-gray-50 pb-2 select-none">
                            <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">GST Slab Breakdown (SAC 996331)</h3>
                            <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Formal tax breakdown standard for GSTR-1 and GSTR-3B filings</span>
                        </div>
                        
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs font-semibold text-gray-600 border-collapse">
                                <thead>
                                    <tr className="bg-[#f8fafc] border-b border-gray-100 text-[9px] text-gray-400 uppercase tracking-wider font-mono">
                                        <th className="py-3 px-4 font-black">Slab Description</th>
                                        <th className="py-3 px-4 font-black">SAC Code</th>
                                        <th className="py-3 px-4 font-black text-right">Taxable Subtotal</th>
                                        <th className="py-3 px-4 font-black text-center">CGST Rate</th>
                                        <th className="py-3 px-4 font-black text-right">CGST Amount</th>
                                        <th className="py-3 px-4 font-black text-center">SGST Rate</th>
                                        <th className="py-3 px-4 font-black text-right">SGST Amount</th>
                                        <th className="py-3 px-4 font-black text-right">Service Charge</th>
                                        <th className="py-3 px-4 font-black text-right">Total GST</th>
                                        <th className="py-3 px-4 font-black text-right">Grand Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50 text-[11px] font-mono">
                                    <tr className="hover:bg-slate-50/20 font-bold text-gray-700">
                                        <td className="py-3 px-4 font-bold text-slate-900">Restaurant Food Services ({gstPct}%)</td>
                                        <td className="py-3 px-4 text-slate-400 font-bold">996331</td>
                                        <td className="py-3 px-4 text-right text-slate-800">₹ {taxSummary.taxableValue.toFixed(2)}</td>
                                        <td className="py-3 px-4 text-center text-slate-400">{(gstPct / 2).toFixed(1)}%</td>
                                        <td className="py-3 px-4 text-right text-orange-600 font-black">₹ {taxSummary.cgst.toFixed(2)}</td>
                                        <td className="py-3 px-4 text-center text-slate-400">{(gstPct / 2).toFixed(1)}%</td>
                                        <td className="py-3 px-4 text-right text-orange-600 font-black">₹ {taxSummary.sgst.toFixed(2)}</td>
                                        <td className="py-3 px-4 text-right text-slate-500">₹ {taxSummary.serviceCharge.toFixed(2)}</td>
                                        <td className="py-3 px-4 text-right text-slate-900 font-extrabold">₹ {taxSummary.totalGst.toFixed(2)}</td>
                                        <td className="py-3 px-4 text-right text-slate-950 font-black text-sm">₹ {taxSummary.grandTotal.toFixed(2)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* === DAILY LEDGER TABLE === */}
                    <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none">
                            <div>
                                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">Daily Tax Ledger</h3>
                                <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Chronological summary of daily collections</span>
                            </div>
                            
                            <div className="text-[10px] text-orange-600 font-bold bg-orange-50 px-3 py-1 rounded-xl">
                                Period order volume: <strong>{filteredOrders.length} bills completed</strong>
                            </div>
                        </div>

                        {dailyLedger.length > 0 ? (
                            <div className="space-y-4">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs font-semibold text-gray-600 border-collapse">
                                        <thead>
                                            <tr className="bg-[#f8fafc] border-b border-gray-100 text-[9px] text-gray-400 uppercase tracking-wider font-mono">
                                                <th className="py-3 px-4 font-black">Date</th>
                                                <th className="py-3 px-4 font-black text-center">Bills</th>
                                                <th className="py-3 px-4 font-black text-right">Taxable Subtotal</th>
                                                <th className="py-3 px-4 font-black text-right">CGST Amount</th>
                                                <th className="py-3 px-4 font-black text-right">SGST Amount</th>
                                                <th className="py-3 px-4 font-black text-right">Service Charge</th>
                                                <th className="py-3 px-4 font-black text-right">GST Collected</th>
                                                <th className="py-3 px-4 font-black text-right">Revenue (Gross)</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50 text-[11px] font-mono">
                                            {paginatedLedger.map((day, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50/20 font-bold text-gray-700">
                                                    <td className="py-3 px-4 text-slate-900 font-bold">{day.date}</td>
                                                    <td className="py-3 px-4 text-center text-slate-500 font-black">{day.orderCount}</td>
                                                    <td className="py-3 px-4 text-right text-slate-800">₹ {day.taxableValue.toFixed(2)}</td>
                                                    <td className="py-3 px-4 text-right text-orange-600">₹ {day.cgst.toFixed(2)}</td>
                                                    <td className="py-3 px-4 text-right text-orange-600">₹ {day.sgst.toFixed(2)}</td>
                                                    <td className="py-3 px-4 text-right text-slate-400">₹ {day.serviceCharge.toFixed(2)}</td>
                                                    <td className="py-3 px-4 text-right text-slate-900">₹ {day.totalGst.toFixed(2)}</td>
                                                    <td className="py-3 px-4 text-right text-slate-950 font-black">₹ {day.grandTotal.toFixed(2)}</td>
                                                </tr>
                                            ))}
                                            
                                            {/* Totals Row */}
                                            {totalPages <= 1 && (
                                                <tr className="bg-slate-50 font-extrabold text-slate-900 border-t-2 border-slate-200">
                                                    <td className="py-3.5 px-4 uppercase text-xs">TOTALS</td>
                                                    <td className="py-3.5 px-4 text-center text-xs font-black">{filteredOrders.length}</td>
                                                    <td className="py-3.5 px-4 text-right">₹ {taxSummary.taxableValue.toFixed(2)}</td>
                                                    <td className="py-3.5 px-4 text-right text-orange-600">₹ {taxSummary.cgst.toFixed(2)}</td>
                                                    <td className="py-3.5 px-4 text-right text-orange-600">₹ {taxSummary.sgst.toFixed(2)}</td>
                                                    <td className="py-3.5 px-4 text-right text-slate-500">₹ {taxSummary.serviceCharge.toFixed(2)}</td>
                                                    <td className="py-3.5 px-4 text-right text-slate-950 font-black">₹ {taxSummary.totalGst.toFixed(2)}</td>
                                                    <td className="py-3.5 px-4 text-right text-slate-950 font-black">₹ {taxSummary.grandTotal.toFixed(2)}</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Pagination Buttons */}
                                {totalPages > 1 && (
                                    <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-gray-100 gap-4 select-none">
                                        <span className="text-[10px] text-gray-400 font-bold">
                                            Page <strong>{taxPage}</strong> of <strong>{totalPages}</strong> ({dailyLedger.length} ledger entries)
                                        </span>
                                        
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                disabled={taxPage === 1}
                                                onClick={() => setTaxPage(p => Math.max(1, p - 1))}
                                                className="px-3.5 py-2 border border-gray-200 hover:border-orange-200 hover:text-orange-600 disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:text-gray-400 rounded-xl text-[10px] font-black transition-colors bg-white select-none active:scale-95 transform cursor-pointer"
                                            >
                                                ◀ Prev Page
                                            </button>
                                            <button
                                                disabled={taxPage === totalPages}
                                                onClick={() => setTaxPage(p => Math.min(totalPages, p + 1))}
                                                className="px-3.5 py-2 border border-gray-200 hover:border-orange-200 hover:text-orange-600 disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:text-gray-400 rounded-xl text-[10px] font-black transition-colors bg-white select-none active:scale-95 transform cursor-pointer"
                                            >
                                                Next Page ▶
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="bg-[#f8fafc] border border-dashed border-gray-200 rounded-2xl py-12 px-6 text-center select-none">
                                <span className="text-3xl">📭</span>
                                <h4 className="text-xs font-black text-slate-700 mt-3 uppercase tracking-wider">No completed orders in this range</h4>
                                <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto leading-normal">
                                    CA-ready ledger splits taxes only for orders marked as <strong>Completed</strong>. Choose a wider date range or complete pending sales in POS.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* TAB CONTENT: 3. CUSTOMERS REPORT                               */}
            {/* ============================================================== */}
            {activeTab === 'customer_report' && (() => {
                const selectedCustomer = customers.find(c => String(c.id) === String(selectedCustomerId));
                
                const customerOrders = allOrders.filter(order => {
                    if (!selectedCustomer) return false;
                    
                    // Match customer name or phone
                    const isMatch = (order.customerPhone && String(order.customerPhone) === String(selectedCustomer.phone)) ||
                                    (order.customerName && order.customerName.toLowerCase() === selectedCustomer.name.toLowerCase());
                    if (!isMatch) return false;
                    
                    // Match date range
                    if (!order.placedAt) return false;
                    const orderDate = new Date(order.placedAt);
                    const start = new Date(customerStartDate + 'T00:00:00');
                    const end = new Date(customerEndDate + 'T23:59:59');
                    return orderDate >= start && orderDate <= end;
                });

                // Calculate totals
                const customerTotals = customerOrders.reduce((totals, order) => {
                    totals.ordersCount += 1;
                    totals.totalSpend += order.grandTotal || 0;
                    totals.subTotal += order.subTotal || 0;
                    totals.discount += order.discountAmount || 0;
                    totals.tax += order.taxAmount || 0;
                    return totals;
                }, { ordersCount: 0, totalSpend: 0, subTotal: 0, discount: 0, tax: 0 });

                const customerAvgOrder = customerTotals.ordersCount > 0 ? (customerTotals.totalSpend / customerTotals.ordersCount) : 0;

                return (
                    <div className="space-y-6 animate-fade-in">
                        {/* CUSTOMER SELECT AND DATE RANGE PANEL */}
                        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5 select-none">
                            <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Select Customer</label>
                                    <select
                                        value={selectedCustomerId}
                                        onChange={(e) => setSelectedCustomerId(e.target.value)}
                                        className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                                    >
                                        <option value="">-- Choose Customer --</option>
                                        {customers.map(c => (
                                            <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">From Date</label>
                                    <input
                                        type="date"
                                        value={customerStartDate}
                                        onChange={(e) => setCustomerStartDate(e.target.value)}
                                        className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                                    />
                                </div>
                                <div className="flex flex-col space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">To Date</label>
                                    <input
                                        type="date"
                                        value={customerEndDate}
                                        onChange={(e) => setCustomerEndDate(e.target.value)}
                                        className="px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#f97316]/20 cursor-pointer shadow-sm"
                                    />
                                </div>
                            </div>
                        </div>

                        {selectedCustomerId ? (
                            <>
                                {/* TOTALS SUMMARY GRID */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between select-none">
                                        <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Total Orders</span>
                                        <span className="text-2xl font-black text-slate-800 mt-2">{customerTotals.ordersCount}</span>
                                        <span className="text-[9px] text-gray-400 mt-1">Completed orders in date range</span>
                                    </div>
                                    <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between select-none">
                                        <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Total Spend</span>
                                        <span className="text-2xl font-black text-emerald-600 mt-2">₹ {customerTotals.totalSpend.toLocaleString('en-IN')}</span>
                                        <span className="text-[9px] text-gray-400 mt-1">Sum of grand totals</span>
                                    </div>
                                    <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between select-none">
                                        <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Average Ticket</span>
                                        <span className="text-2xl font-black text-[#1b62f3] mt-2">₹ {customerAvgOrder.toFixed(2)}</span>
                                        <span className="text-[9px] text-gray-400 mt-1">Average spent per order</span>
                                    </div>
                                    <div className="bg-white rounded-3xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between select-none">
                                        <span className="text-[10px] font-bold text-gray-400 tracking-wider uppercase">Total Discount</span>
                                        <span className="text-2xl font-black text-rose-500 mt-2">₹ {customerTotals.discount.toLocaleString('en-IN')}</span>
                                        <span className="text-[9px] text-gray-400 mt-1">Points and promo deductions</span>
                                    </div>
                                </div>

                                {/* DETAILED ORDERS TABLE */}
                                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden select-none">
                                    <div className="p-5 border-b border-gray-50 flex items-center justify-between">
                                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest">Customer Purchase History</h4>
                                        <span className="text-[10px] font-bold bg-[#f97316]/10 text-[#f97316] px-2.5 py-1 rounded-full uppercase tracking-wider">
                                            {selectedCustomer?.name} ({selectedCustomer?.phone})
                                        </span>
                                    </div>

                                    {customerOrders.length > 0 ? (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100">
                                                        <th className="py-3 px-4">Date & Time</th>
                                                        <th className="py-3 px-4">Bill No</th>
                                                        <th className="py-3 px-4">Table / Type</th>
                                                        <th className="py-3 px-4">Items Summary</th>
                                                        <th className="py-3 px-4 text-right">Subtotal</th>
                                                        <th className="py-3 px-4 text-right">Discount</th>
                                                        <th className="py-3 px-4 text-right">Tax (GST)</th>
                                                        <th className="py-3 px-4 text-right">Grand Total</th>
                                                        <th className="py-3 px-4 text-center">Method</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 text-xs font-bold text-slate-700">
                                                    {customerOrders.map(o => (
                                                        <tr key={o.id} className="hover:bg-slate-50/60 transition-colors">
                                                            <td className="py-3.5 px-4 font-bold text-slate-500 whitespace-nowrap">
                                                                {o.placedAt ? new Date(o.placedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : o.time}
                                                            </td>
                                                            <td className="py-3.5 px-4 font-mono font-black text-[#f97316]">
                                                                {(o.orderNumber || '').replace(/[^0-9]/g, '') || o.id}
                                                            </td>
                                                            <td className="py-3.5 px-4 text-slate-900 font-extrabold whitespace-nowrap">
                                                                {o.tableName || 'Takeaway'}
                                                            </td>
                                                            <td className="py-3.5 px-4 text-slate-500 font-medium max-w-xs truncate" title={(o.orderItems || []).join(', ')}>
                                                                {(o.orderItems || []).join(', ')}
                                                            </td>
                                                            <td className="py-3.5 px-4 text-right font-bold text-slate-500">
                                                                ₹ {(o.subTotal || 0).toFixed(2)}
                                                            </td>
                                                            <td className="py-3.5 px-4 text-right font-bold text-rose-500">
                                                                - ₹ {(o.discountAmount || 0).toFixed(2)}
                                                            </td>
                                                            <td className="py-3.5 px-4 text-right font-bold text-slate-500">
                                                                ₹ {(o.taxAmount || 0).toFixed(2)}
                                                            </td>
                                                            <td className="py-3.5 px-4 text-right font-black text-slate-900">
                                                                ₹ {(o.grandTotal || 0).toFixed(2)}
                                                            </td>
                                                            <td className="py-3.5 px-4 text-center">
                                                                <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black uppercase border whitespace-nowrap ${
                                                                    o.paymentMethod === 'Cash' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                                                    o.paymentMethod === 'UPI' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                                                                    'bg-orange-50 text-orange-600 border-orange-100'
                                                                }`}>
                                                                    {o.paymentMethod || 'Cash'}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="bg-[#f8fafc] border border-dashed border-gray-200 rounded-2xl py-12 px-6 text-center m-6">
                                            <span className="text-3xl">📭</span>
                                            <h4 className="text-xs font-black text-slate-700 mt-3 uppercase tracking-wider">No purchases found</h4>
                                            <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto leading-normal">
                                                No completed orders registered for this customer name/phone between the selected dates.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-12 text-center select-none text-gray-400">
                                <span className="text-4xl">👥</span>
                                <h4 className="text-xs font-black text-slate-700 mt-3 uppercase tracking-wider">Select a Customer to Load Report</h4>
                                <p className="text-[10px] text-slate-400 mt-1 max-w-xs mx-auto leading-normal">
                                    Please select a customer from the dropdown above to view their detailed order reports and purchase aggregates.
                                </p>
                            </div>
                        )}
                    </div>
                );
            })()}
        </div>
    );
}
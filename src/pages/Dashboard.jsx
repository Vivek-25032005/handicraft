import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { reportsService, ordersService } from '../services/api';

// ChartJS configuration
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Filler,
  Legend
);

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalSales: 45670,
    totalOrders: 127,
    activeTablesCount: 12,
    totalTables: 30,
    averageOrderValue: 359,
    totalCustomers: 86
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [hourlySalesData, setHourlySalesData] = useState([2000, 5000, 3500, 8500, 4800, 8800]);
  const [bestSellers, setBestSellers] = useState([
    { name: 'Margherita Pizza', sales: 32, emoji: '🍕' },
    { name: 'Chicken Burger', sales: 28, emoji: '🍔' },
    { name: 'Veg Pasta', sales: 21, emoji: '🍝' },
    { name: 'Cold Coffee', sales: 18, emoji: '🧋' },
    { name: 'French Fries', sales: 15, emoji: '🍟' },
  ]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const summary = await reportsService.getSummaryStats();
        setStats(summary);
        
        const allOrders = await ordersService.getOrders();
        
        // Take the top 3 most recent active (Pending or Preparing) orders
        const activeOrders = allOrders.filter(o => o.status === 'Pending' || o.status === 'Preparing');
        setRecentOrders(activeOrders.slice(0, 3));
        
        // Calculate pending orders count dynamically
        const pendingCount = allOrders.filter(o => o.status === 'Pending').length;
        setPendingOrdersCount(pendingCount);

        // Group hourly sales from completed orders dynamically
        const slots = {
          '12 AM': 0, '04 AM': 0, '08 AM': 0, '12 PM': 0, '04 PM': 0, '08 PM': 0
        };
        allOrders.forEach(o => {
          if (o.status !== 'Completed' || !o.placedAt) return;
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
        setHourlySalesData(Object.values(slots));

        // Group best-selling menu items dynamically
        const counts = {};
        allOrders.forEach(o => {
          if (o.status !== 'Completed' || !Array.isArray(o.orderItems)) return;
          o.orderItems.forEach(itemStr => {
            const match = String(itemStr).match(/^(\d+)\s*x\s*(.*)$/);
            if (match) {
              const qty = parseInt(match[1]) || 1;
              const name = match[2].trim();
              counts[name] = (counts[name] || 0) + qty;
            }
          });
        });

        const emojis = {
          pizza: '🍕', burger: '🍔', pasta: '🍝', fry: '🍟', fries: '🍟', coffee: '🧋', tea: '☕', chai: '☕', drink: '🥤'
        };

        const sortedDelicacies = Object.keys(counts).map(name => {
          const lower = name.toLowerCase();
          let emoji = '🍽️';
          for (const key in emojis) {
            if (lower.includes(key)) {
              emoji = emojis[key];
              break;
            }
          }
          return {
            name,
            sales: counts[name],
            emoji
          };
        }).sort((a, b) => b.sales - a.sales).slice(0, 5);

        if (sortedDelicacies.length > 0) {
          setBestSellers(sortedDelicacies);
        }
      } catch (err) {
        console.error("Failed to load dashboard data", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, []);

  // Sales chart data - gold themed to match circular brand logo
  const chartData = {
    labels: ['12 AM', '04 AM', '08 AM', '12 PM', '04 PM', '08 PM'],
    datasets: [
      {
        fill: true,
        label: 'Sales',
        data: hourlySalesData,
        borderColor: '#d4af37', /* Luxe Gold */
        backgroundColor: 'rgba(212, 175, 55, 0.06)', /* Light gold glow */
        tension: 0.4,
        pointBackgroundColor: '#d4af37',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        min: 0,
        ticks: { callback: (value) => '₹' + value },
        grid: { color: '#f3f4f6' },
      },
      x: { grid: { display: false } },
    },
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Preparing':
        return 'bg-blue-50 border border-blue-100 text-blue-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider select-none shadow-sm';
      case 'Pending':
        return 'bg-amber-50 border border-amber-100 text-amber-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider select-none shadow-sm';
      case 'Completed':
        return 'bg-emerald-50 border border-emerald-100 text-emerald-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider select-none shadow-sm';
      default:
        return 'bg-slate-50 border border-slate-100 text-slate-500 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider select-none shadow-sm';
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#f4f7fe] p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
      {/* 1. TOP CARDS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        {/* Total Sales */}
        <div className="rms-card-premium p-5 border-l-4 border-l-amber-500 bg-white border border-gray-100/50 shadow-sm rounded-3xl flex items-center justify-between select-none transform hover:-translate-y-1 hover:shadow-lg transition-all duration-300">
          <div className="flex flex-col space-y-1.5">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Total Sales</span>
            <h3 className="text-xl font-black text-slate-900 leading-none">₹ {stats.totalSales.toLocaleString('en-IN')}</h3>
            <span className="text-[10px] font-extrabold text-emerald-500 flex items-center gap-0.5 mt-1">↑ 12.5% <span className="text-[9px] text-slate-400 font-medium font-sans lowercase">vs yesterday</span></span>
          </div>
          <div className="w-11 h-11 flex items-center justify-center rounded-xl text-lg shadow-sm border border-amber-100 bg-amber-50 text-amber-600 shrink-0">
            💰
          </div>
        </div>
        
        {/* Total Orders */}
        <div className="rms-card-premium p-5 border-l-4 border-l-indigo-500 bg-white border border-gray-100/50 shadow-sm rounded-3xl flex items-center justify-between select-none transform hover:-translate-y-1 hover:shadow-lg transition-all duration-300">
          <div className="flex flex-col space-y-1.5">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Total Orders</span>
            <h3 className="text-xl font-black text-slate-900 leading-none">{stats.totalOrders}</h3>
            <span className="text-[10px] font-extrabold text-emerald-500 flex items-center gap-0.5 mt-1">↑ 8.6% <span className="text-[9px] text-slate-400 font-medium font-sans lowercase">vs yesterday</span></span>
          </div>
          <div className="w-11 h-11 flex items-center justify-center rounded-xl text-lg shadow-sm border border-indigo-100 bg-indigo-50 text-indigo-600 shrink-0">
            🛒
          </div>
        </div>

        {/* Active Tables */}
        <div className="rms-card-premium p-5 border-l-4 border-l-purple-500 bg-white border border-gray-100/50 shadow-sm rounded-3xl flex flex-col justify-between select-none transform hover:-translate-y-1 hover:shadow-lg transition-all duration-300">
          <div className="flex items-center justify-between w-full">
            <div className="flex flex-col space-y-1">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Active Tables</span>
              <h3 className="text-xl font-black text-slate-900 leading-none">
                {stats.activeTablesCount} <span className="text-xs text-slate-400 font-bold">/ {stats.totalTables}</span>
              </h3>
            </div>
            <div className="w-11 h-11 flex items-center justify-center rounded-xl text-lg shadow-sm border border-purple-100 bg-purple-50 text-purple-600 shrink-0">
              🍽️
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mt-3.5 border border-gray-50 shadow-inner">
            <div 
              className="bg-gradient-to-r from-[#d4af37] to-[#f97316] h-full rounded-full transition-all duration-500 shadow-sm" 
              style={{ width: `${(stats.activeTablesCount / stats.totalTables) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Pending Orders */}
        <div className="rms-card-premium p-5 border-l-4 border-l-rose-500 bg-white border border-gray-100/50 shadow-sm rounded-3xl flex items-center justify-between select-none transform hover:-translate-y-1 hover:shadow-lg transition-all duration-300">
          <div className="flex flex-col space-y-1.5">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Pending Orders</span>
            <h3 className="text-xl font-black text-slate-900 leading-none">{pendingOrdersCount}</h3>
            <span className="text-[9px] font-extrabold text-rose-500 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-md mt-1 tracking-wider uppercase mr-auto">Attention</span>
          </div>
          <div className="w-11 h-11 flex items-center justify-center rounded-xl text-lg shadow-sm border border-rose-100 bg-rose-50 text-rose-600 shrink-0">
            ⏳
          </div>
        </div>

        {/* Quick Kitchen Link Card */}
        <div className="rms-card-premium p-5 border-l-4 border-l-sky-500 bg-gradient-to-tr from-sky-50/20 to-blue-50/5 border border-sky-100/50 shadow-sm rounded-3xl flex items-center justify-between group cursor-pointer transform hover:-translate-y-1 hover:shadow-lg transition-all duration-300" onClick={() => navigate('/kitchen')}>
          <div className="flex flex-col space-y-1.5">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Kitchen Display</span>
            <h3 className="text-sm font-extrabold text-slate-800 leading-none group-hover:text-[#f97316] transition-colors">KOT Screen</h3>
            <span className="text-[9px] font-extrabold text-[#f97316] flex items-center gap-0.5 mt-1">Live Monitor →</span>
          </div>
          <div className="w-11 h-11 flex items-center justify-center rounded-xl text-lg shadow-sm border border-sky-100 bg-sky-50 text-sky-600 shrink-0 group-hover:scale-110 transition-transform">
            🔥
          </div>
        </div>
      </div>

      {/* 2. CHART & BEST SELLING ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Line Chart Container */}
        <div className="lg:col-span-2 rms-card-premium p-6 flex flex-col justify-between bg-white border border-gray-100/50 shadow-sm rounded-3xl">
          <div className="select-none border-b border-gray-50 pb-2 flex flex-col mb-4">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Sales Trends (Hourly)</h4>
            <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Estimated performance trend based on hourly transactions</span>
          </div>
          <div className="h-64 relative w-full">
            <Line data={chartData} options={chartOptions} />
          </div>
        </div>

        {/* Best Selling Items Panel */}
        <div className="rms-card-premium p-5 flex flex-col justify-between min-h-[320px] bg-white border border-gray-100/50 shadow-sm rounded-3xl">
          <div className="select-none border-b border-gray-50 pb-2 flex items-center justify-between mb-4">
            <div className="flex flex-col">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Top-Selling Delicacies</h4>
              <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Most popular menu items by volume</span>
            </div>
            <span className="text-[9px] bg-amber-50 text-amber-700 border border-amber-100 font-black px-2 py-0.5 rounded-lg uppercase tracking-wider">Favorites</span>
          </div>
          
          <div className="space-y-3.5 flex-1 flex flex-col justify-center select-none">
            {bestSellers.map((item, idx) => {
              const maxSales = Math.max(...bestSellers.map(s => s.sales), 1);
              const pctWidth = (item.sales / maxSales) * 100;
              const medals = ['🥇', '🥈', '🥉'];
              
              return (
                <div key={idx} className="flex items-center justify-between text-sm pb-2 border-b border-slate-50 last:border-0 last:pb-0 hover:bg-slate-50/20 rounded-xl px-1.5 py-1 transition-all">
                  <div className="flex items-center gap-3.5 flex-1 pr-4">
                    {idx < 3 ? (
                      <span className="text-base select-none w-5 h-5 flex items-center justify-center shrink-0">{medals[idx]}</span>
                    ) : (
                      <span className="text-[10px] font-black text-gray-400 w-5 h-5 border border-gray-100 bg-gray-50 rounded-lg flex items-center justify-center shrink-0">{idx + 1}</span>
                    )}
                    <div className="flex flex-col flex-1">
                      <span className="font-extrabold text-slate-700 leading-tight text-xs">{item.name}</span>
                      <div className="w-full bg-gray-100 h-1 rounded-full overflow-hidden mt-1.5 border border-gray-50 shadow-inner">
                        <div 
                          className="bg-gradient-to-r from-[#d4af37] to-[#f97316] h-full rounded-full transition-all duration-500" 
                          style={{ width: `${pctWidth}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-black text-slate-400 shrink-0">{item.sales} sold</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. RECENT ORDERS SECTION */}
      <div className="rms-card-premium overflow-hidden bg-white border border-gray-100/50 shadow-sm rounded-3xl mt-6">
        <div className="p-5 flex items-center justify-between border-b border-gray-50">
          <div className="flex flex-col select-none">
            <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Live Active Orders</h4>
            <span className="text-[10px] text-gray-400 font-semibold mt-0.5">Real-time status of dine-in and online orders</span>
          </div>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-sm shadow-emerald-500/55"></span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse select-none">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider border-b border-gray-100">
                <th className="py-4 px-6 font-black font-mono">Order ID</th>
                <th className="py-4 px-6 font-black">Table</th>
                <th className="py-4 px-6 font-black">Customer</th>
                <th className="py-4 px-6 font-black">Amount</th>
                <th className="py-4 px-6 font-black">Status</th>
                <th className="py-4 px-6 font-black">Time</th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-gray-50 text-gray-600 font-semibold">
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-8 text-gray-400 font-bold uppercase tracking-wider text-[10px]">No recent active orders.</td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/40 transition-colors">
                    <td className="py-4 px-6 text-slate-800 font-black font-mono">
                      <span className="bg-slate-100 border border-slate-200 text-slate-700 px-2 py-0.5 rounded-lg">
                        #{order.id}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="font-extrabold text-slate-700 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-lg text-[11px]">
                        {order.table}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-extrabold text-slate-800">{order.customer}</td>
                    <td className="py-4 px-6 font-black text-slate-900 text-sm">₹{order.amount.toLocaleString('en-IN')}</td>
                    <td className="py-4 px-6">
                      <span className={getStatusBadge(order.status)}>{order.status}</span>
                    </td>
                    <td className="py-4 px-6 text-gray-400 font-mono text-[10px]">{order.time}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </div>
  );
}
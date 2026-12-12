// import { useEffect, useMemo, useState } from "react";
// import { Link } from "react-router-dom";
// import {
//   Bar,
//   BarChart,
//   CartesianGrid,
//   Cell,
//   Pie,
//   PieChart,
//   ReferenceLine,
//   ResponsiveContainer,
//   Tooltip,
//   XAxis,
//   YAxis,
// } from "recharts";
// import { apiFetch } from "../lib/api";

// const LOW_LIMIT = 3;

// const STATUS_COLORS = {
//   Pending: "#f59e0b",
//   Approved: "#3b82f6",
//   Issued: "#10b981",
//   Rejected: "#ef4444",
// };

// const URGENCY_STYLES = {
//   Emergency: "bg-red-100 text-red-700 ring-red-200",
//   Urgent: "bg-orange-100 text-orange-700 ring-orange-200",
//   Normal: "bg-slate-100 text-slate-600 ring-slate-200",
// };

// const STATUS_STYLES = {
//   Pending: "bg-amber-100 text-amber-700 ring-amber-200",
//   Approved: "bg-blue-100 text-blue-700 ring-blue-200",
//   Issued: "bg-emerald-100 text-emerald-700 ring-emerald-200",
//   Rejected: "bg-red-100 text-red-700 ring-red-200",
// };

// function stockColor(units) {
//   if (units === 0) return "#ef4444";
//   if (units <= LOW_LIMIT) return "#f59e0b";
//   return "#10b981";
// }

// function daysUntil(dateStr) {
//   const start = new Date(new Date().toLocaleDateString("en-CA"));
//   const end = new Date(dateStr);
//   return Math.round((end - start) / 86400000);
// }

// export default function Dashboard() {
//   const [summary, setSummary] = useState([]);
//   const [records, setRecords] = useState([]);
//   const [requests, setRequests] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");
//   const [updatedAt, setUpdatedAt] = useState(null);

//   async function load() {
//     setLoading(true);
//     setError("");
//     try {
//       const [invRes, reqRes] = await Promise.all([
//         apiFetch("/api/inventory"),
//         apiFetch("/api/blood-requests"),
//       ]);
//       const inv = await invRes.json();
//       const req = await reqRes.json();
//       if (!invRes.ok) throw new Error(inv.error || "Failed to load inventory");
//       if (!reqRes.ok) throw new Error(req.error || "Failed to load requests");
//       setSummary(inv.summary || []);
//       setRecords(inv.records || []);
//       setRequests(Array.isArray(req) ? req : []);
//       setUpdatedAt(new Date());
//     } catch (err) {
//       setError(err.message);
//     } finally {
//       setLoading(false);
//     }
//   }

//   useEffect(() => {
//     load();
//   }, []);

//   const data = useMemo(() => {
//     const today = new Date().toLocaleDateString("en-CA");
//     const totalAvailable = summary.reduce((s, g) => s + g.units, 0);
//     const totalExpiring = summary.reduce((s, g) => s + g.expiringSoon, 0);
//     const expiredUnits = records
//       .filter((r) => r.status === "available" && r.expiry_date < today)
//       .reduce((s, r) => s + r.units, 0);

//     const pending = requests.filter((r) => r.status === "Pending").length;
//     const approved = requests.filter((r) => r.status === "Approved").length;
//     const issued = requests.filter((r) => r.status === "Issued").length;

//     const outOfStock = summary.filter((g) => g.units === 0);
//     const lowStock = summary.filter((g) => g.units > 0 && g.units <= LOW_LIMIT);
//     const healthy = summary.filter((g) => g.units > LOW_LIMIT).length;
//     const healthScore = summary.length
//       ? Math.round((healthy / summary.length) * 100)
//       : 0;

//     const statusData = Object.keys(STATUS_COLORS)
//       .map((name) => ({
//         name,
//         value: requests.filter((r) => r.status === name).length,
//       }))
//       .filter((d) => d.value > 0);

//     const urgencyCounts = ["Emergency", "Urgent", "Normal"].map((name) => ({
//       name,
//       value: requests.filter(
//         (r) =>
//           r.urgency === name &&
//           (r.status === "Pending" || r.status === "Approved"),
//       ).length,
//     }));

//     const urgentRequests = requests
//       .filter(
//         (r) =>
//           (r.status === "Pending" || r.status === "Approved") &&
//           (r.urgency === "Emergency" || r.urgency === "Urgent"),
//       )
//       .slice(0, 6);

//     const groupName = Object.fromEntries(summary.map((g) => [g.id, g.name]));
//     const expiringList = records
//       .filter((r) => r.status === "available")
//       .map((r) => ({
//         ...r,
//         group: groupName[r.blood_group_id] || "?",
//         days: daysUntil(r.expiry_date),
//       }))
//       .filter((r) => r.days <= 7)
//       .sort((a, b) => a.days - b.days)
//       .slice(0, 6);

//     return {
//       totalAvailable,
//       totalExpiring,
//       expiredUnits,
//       pending,
//       approved,
//       issued,
//       outOfStock,
//       lowStock,
//       healthScore,
//       statusData,
//       urgencyCounts,
//       urgentRequests,
//       expiringList,
//     };
//   }, [summary, records, requests]);

//   const hour = new Date().getHours();
//   const greeting =
//     hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
//   const emergencyOpen =
//     data.urgencyCounts.find((u) => u.name === "Emergency")?.value || 0;

//   return (
//     <main className="mx-auto max-w-7xl px-6 py-8">
//       <style>{`
//         @keyframes bl-fade { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
//         .bl-fade { animation: bl-fade .5s ease both; }
//         @keyframes bl-pulse { 0%,100% { opacity: 1; } 50% { opacity: .35; } }
//         .bl-pulse { animation: bl-pulse 1.4s infinite; }
//       `}</style>

//       {/* Hero banner */}
//       <section
//         className="bl-fade relative mb-8 overflow-hidden rounded-3xl p-8 text-white shadow-lg"
//         style={{
//           background:
//             "linear-gradient(120deg, #991b1b 0%, #dc2626 55%, #f43f5e 100%)",
//         }}
//       >
//         <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/10" />
//         <div className="pointer-events-none absolute -bottom-16 right-32 h-44 w-44 rounded-full bg-white/10" />
//         <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
//           <div>
//             <p className="text-sm font-medium text-red-100">
//               {new Date().toLocaleDateString("en-GB", {
//                 weekday: "long",
//                 day: "numeric",
//                 month: "long",
//                 year: "numeric",
//               })}
//             </p>
//             <h2 className="mt-1 text-3xl font-extrabold">
//               {greeting}, Blood Bank Control Center
//             </h2>
//             <p className="mt-2 max-w-xl text-red-50">
//               {emergencyOpen > 0 ? (
//                 <>
//                   <span className="bl-pulse mr-2 inline-block h-2.5 w-2.5 rounded-full bg-white align-middle" />
//                   {emergencyOpen} emergency request
//                   {emergencyOpen > 1 ? "s" : ""} need attention right now.
//                 </>
//               ) : (
//                 "No emergency requests right now. Keep stock levels healthy."
//               )}
//             </p>
//           </div>
//           <div className="flex flex-wrap gap-3">
//             <Link
//               to="/requests"
//               className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-red-700 shadow transition hover:scale-105"
//             >
//               + New Request
//             </Link>
//             <Link
//               to="/inventory"
//               className="rounded-xl bg-white/15 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/40 transition hover:bg-white/25"
//             >
//               Add Stock
//             </Link>
//             <button
//               onClick={load}
//               className="rounded-xl bg-white/15 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/40 transition hover:bg-white/25"
//             >
//               {loading ? "Refreshing..." : "Refresh"}
//             </button>
//           </div>
//         </div>
//       </section>

//       {error && (
//         <p className="mb-6 rounded-xl bg-red-50 p-4 text-red-700">{error}</p>
//       )}

//       {/* Stat cards */}
//       <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
//         <StatCard
//           icon="🩸"
//           title="Available Units"
//           value={data.totalAvailable}
//           note="Usable blood in stock"
//           accent="#dc2626"
//           delay={0}
//         />
//         <StatCard
//           icon="⏳"
//           title="Pending Requests"
//           value={data.pending}
//           note="Awaiting review"
//           accent="#f59e0b"
//           delay={80}
//         />
//         <StatCard
//           icon="✅"
//           title="Ready to Issue"
//           value={data.approved}
//           note="Approved requests"
//           accent="#3b82f6"
//           delay={160}
//         />
//         <StatCard
//           icon="⚠️"
//           title="Expiring Soon"
//           value={data.totalExpiring}
//           note="Within 7 days"
//           accent="#f97316"
//           delay={240}
//         />
//       </section>

//       {/* Chart + health */}
//       <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
//         <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
//           <div className="mb-4 flex items-center justify-between">
//             <h3 className="text-lg font-bold">Stock by Blood Group</h3>
//             <Legend />
//           </div>
//           <div className="h-72">
//             <ResponsiveContainer width="100%" height="100%">
//               <BarChart
//                 data={summary}
//                 margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
//               >
//                 <CartesianGrid strokeDasharray="3 3" vertical={false} />
//                 <XAxis dataKey="name" tick={{ fontWeight: 700 }} />
//                 <YAxis allowDecimals={false} />
//                 <Tooltip
//                   cursor={{ fill: "#f1f5f9" }}
//                   formatter={(v) => [`${v} unit(s)`, "Stock"]}
//                 />
//                 <ReferenceLine
//                   y={LOW_LIMIT}
//                   stroke="#f59e0b"
//                   strokeDasharray="5 5"
//                 />
//                 <Bar dataKey="units" radius={[8, 8, 0, 0]} maxBarSize={48}>
//                   {summary.map((g) => (
//                     <Cell key={g.id} fill={stockColor(g.units)} />
//                   ))}
//                 </Bar>
//               </BarChart>
//             </ResponsiveContainer>
//           </div>
//           <p className="mt-2 text-xs text-slate-500">
//             The dashed line marks the low-stock limit ({LOW_LIMIT} units).
//           </p>
//         </section>

//         <section className="bl-fade flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
//           <h3 className="mb-4 self-start text-lg font-bold">Stock Health</h3>
//           <HealthRing score={data.healthScore} />
//           <p className="mt-4 text-center text-sm text-slate-500">
//             {summary.filter((g) => g.units > LOW_LIMIT).length} of{" "}
//             {summary.length} blood groups have healthy stock.
//           </p>
//           <div className="mt-4 grid w-full grid-cols-3 gap-2 text-center text-xs">
//             <MiniStat label="Out" value={data.outOfStock.length} color="#ef4444" />
//             <MiniStat label="Low" value={data.lowStock.length} color="#f59e0b" />
//             <MiniStat
//               label="Expired"
//               value={data.expiredUnits}
//               color="#7c3aed"
//             />
//           </div>
//         </section>
//       </div>

//       {/* Donut + alerts + urgency */}
//       <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
//         <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
//           <h3 className="mb-2 text-lg font-bold">Requests by Status</h3>
//           {data.statusData.length === 0 ? (
//             <p className="py-10 text-center text-sm text-slate-500">
//               No requests yet.
//             </p>
//           ) : (
//             <>
//               <div className="h-52">
//                 <ResponsiveContainer width="100%" height="100%">
//                   <PieChart>
//                     <Pie
//                       data={data.statusData}
//                       dataKey="value"
//                       nameKey="name"
//                       innerRadius={55}
//                       outerRadius={85}
//                       paddingAngle={3}
//                     >
//                       {data.statusData.map((d) => (
//                         <Cell key={d.name} fill={STATUS_COLORS[d.name]} />
//                       ))}
//                     </Pie>
//                     <Tooltip />
//                   </PieChart>
//                 </ResponsiveContainer>
//               </div>
//               <div className="mt-2 flex flex-wrap justify-center gap-4 text-sm">
//                 {data.statusData.map((d) => (
//                   <span key={d.name} className="flex items-center gap-2">
//                     <span
//                       className="h-3 w-3 rounded-full"
//                       style={{ background: STATUS_COLORS[d.name] }}
//                     />
//                     {d.name} ({d.value})
//                   </span>
//                 ))}
//               </div>
//             </>
//           )}
//         </section>

//         <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
//           <h3 className="mb-4 text-lg font-bold">Alerts</h3>
//           <ul className="space-y-3 text-sm">
//             {data.outOfStock.length > 0 && (
//               <Alert tone="red" icon="🚫">
//                 Out of stock: {data.outOfStock.map((g) => g.name).join(", ")}
//               </Alert>
//             )}
//             {data.lowStock.length > 0 && (
//               <Alert tone="orange" icon="📉">
//                 Low stock:{" "}
//                 {data.lowStock.map((g) => `${g.name} (${g.units})`).join(", ")}
//               </Alert>
//             )}
//             {data.totalExpiring > 0 && (
//               <Alert tone="orange" icon="⏰">
//                 {data.totalExpiring} unit(s) expire within 7 days.
//               </Alert>
//             )}
//             {data.expiredUnits > 0 && (
//               <Alert tone="red" icon="🗑️">
//                 {data.expiredUnits} expired unit(s) must be discarded.
//               </Alert>
//             )}
//             {data.outOfStock.length === 0 &&
//               data.lowStock.length === 0 &&
//               data.totalExpiring === 0 &&
//               data.expiredUnits === 0 && (
//                 <Alert tone="green" icon="🎉">
//                   No alerts. Stock looks healthy.
//                 </Alert>
//               )}
//           </ul>
//         </section>

//         <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
//           <h3 className="mb-4 text-lg font-bold">Open Requests by Urgency</h3>
//           <div className="space-y-4">
//             {data.urgencyCounts.map((u) => {
//               const max = Math.max(
//                 1,
//                 ...data.urgencyCounts.map((x) => x.value),
//               );
//               const color =
//                 u.name === "Emergency"
//                   ? "#dc2626"
//                   : u.name === "Urgent"
//                     ? "#f97316"
//                     : "#94a3b8";
//               return (
//                 <div key={u.name}>
//                   <div className="mb-1 flex justify-between text-sm">
//                     <span className="font-medium">{u.name}</span>
//                     <span className="font-bold">{u.value}</span>
//                   </div>
//                   <div className="h-3 overflow-hidden rounded-full bg-slate-100">
//                     <div
//                       className="h-full rounded-full transition-all duration-700"
//                       style={{
//                         width: `${(u.value / max) * 100}%`,
//                         background: color,
//                       }}
//                     />
//                   </div>
//                 </div>
//               );
//             })}
//           </div>
//           <div className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
//             <b>{data.issued}</b> request(s) issued so far.
//           </div>
//         </section>
//       </div>

//       {/* Tables */}
//       <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
//         <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
//           <div className="mb-4 flex items-center justify-between">
//             <h3 className="text-lg font-bold">Urgent Open Requests</h3>
//             <Link
//               to="/requests"
//               className="text-sm font-semibold text-red-700 hover:underline"
//             >
//               View all requests
//             </Link>
//           </div>
//           {data.urgentRequests.length === 0 ? (
//             <p className="text-sm text-slate-500">
//               No urgent requests waiting.
//             </p>
//           ) : (
//             <div className="overflow-x-auto">
//               <table className="w-full min-w-120 text-left text-sm">
//                 <thead className="text-slate-500">
//                   <tr>
//                     <th className="py-2 font-semibold">Patient</th>
//                     <th className="py-2 font-semibold">Hospital</th>
//                     <th className="py-2 font-semibold">Group</th>
//                     <th className="py-2 font-semibold">Units</th>
//                     <th className="py-2 font-semibold">Urgency</th>
//                     <th className="py-2 font-semibold">Status</th>
//                   </tr>
//                 </thead>
//                 <tbody className="divide-y divide-slate-100">
//                   {data.urgentRequests.map((r) => (
//                     <tr key={r.id} className="transition hover:bg-slate-50">
//                       <td className="py-3 font-medium">{r.patient}</td>
//                       <td className="py-3">{r.hospital}</td>
//                       <td className="py-3">
//                         <span className="rounded-md bg-red-50 px-2 py-1 text-xs font-bold text-red-700">
//                           {r.bloodGroup}
//                         </span>
//                       </td>
//                       <td className="py-3">{r.units}</td>
//                       <td className="py-3">
//                         <Badge
//                           className={
//                             URGENCY_STYLES[r.urgency] || URGENCY_STYLES.Normal
//                           }
//                         >
//                           {r.urgency}
//                         </Badge>
//                       </td>
//                       <td className="py-3">
//                         <Badge
//                           className={
//                             STATUS_STYLES[r.status] || STATUS_STYLES.Pending
//                           }
//                         >
//                           {r.status}
//                         </Badge>
//                       </td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           )}
//         </section>

//         <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
//           <h3 className="mb-4 text-lg font-bold">Expiry Watch</h3>
//           {data.expiringList.length === 0 ? (
//             <p className="text-sm text-slate-500">
//               No units expiring in the next 7 days.
//             </p>
//           ) : (
//             <ul className="space-y-3">
//               {data.expiringList.map((r) => (
//                 <li
//                   key={r.id}
//                   className="flex items-center justify-between rounded-xl bg-slate-50 p-3"
//                 >
//                   <div className="flex items-center gap-3">
//                     <span className="rounded-md bg-red-50 px-2 py-1 text-sm font-bold text-red-700">
//                       {r.group}
//                     </span>
//                     <span className="text-sm">{r.units} unit(s)</span>
//                   </div>
//                   <span
//                     className={`text-xs font-bold ${
//                       r.days < 0
//                         ? "text-red-600"
//                         : r.days <= 2
//                           ? "text-orange-600"
//                           : "text-amber-600"
//                     }`}
//                   >
//                     {r.days < 0
//                       ? `Expired ${Math.abs(r.days)}d ago`
//                       : r.days === 0
//                         ? "Expires today"
//                         : `${r.days} day(s) left`}
//                   </span>
//                 </li>
//               ))}
//             </ul>
//           )}
//         </section>
//       </div>

//       <p className="mt-6 text-right text-xs text-slate-400">
//         {loading
//           ? "Loading..."
//           : updatedAt && `Last updated ${updatedAt.toLocaleTimeString()}`}
//       </p>
//     </main>
//   );
// }

// function StatCard({ icon, title, value, note, accent, delay }) {
//   return (
//     <div
//       className="bl-fade relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
//       style={{ animationDelay: `${delay}ms` }}
//     >
//       <div
//         className="absolute left-0 top-0 h-full w-1.5"
//         style={{ background: accent }}
//       />
//       <div className="flex items-start justify-between">
//         <p className="text-sm font-medium text-slate-500">{title}</p>
//         <span
//           className="flex h-10 w-10 items-center justify-center rounded-xl text-lg"
//           style={{ background: `${accent}1a` }}
//         >
//           {icon}
//         </span>
//       </div>
//       <p className="mt-3 text-4xl font-extrabold">{value}</p>
//       <p className="mt-1 text-sm text-slate-500">{note}</p>
//     </div>
//   );
// }

// function HealthRing({ score }) {
//   const radius = 62;
//   const circ = 2 * Math.PI * radius;
//   const color = score >= 70 ? "#10b981" : score >= 40 ? "#f59e0b" : "#ef4444";
//   return (
//     <div className="relative h-40 w-40">
//       <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
//         <circle
//           cx="80"
//           cy="80"
//           r={radius}
//           fill="none"
//           stroke="#e2e8f0"
//           strokeWidth="14"
//         />
//         <circle
//           cx="80"
//           cy="80"
//           r={radius}
//           fill="none"
//           stroke={color}
//           strokeWidth="14"
//           strokeLinecap="round"
//           strokeDasharray={circ}
//           strokeDashoffset={circ - (circ * score) / 100}
//           style={{ transition: "stroke-dashoffset 1s ease" }}
//         />
//       </svg>
//       <div className="absolute inset-0 flex flex-col items-center justify-center">
//         <span className="text-3xl font-extrabold">{score}%</span>
//         <span className="text-xs text-slate-500">healthy</span>
//       </div>
//     </div>
//   );
// }

// function MiniStat({ label, value, color }) {
//   return (
//     <div className="rounded-xl bg-slate-50 py-2">
//       <p className="text-lg font-bold" style={{ color }}>
//         {value}
//       </p>
//       <p className="text-slate-500">{label}</p>
//     </div>
//   );
// }

// function Alert({ tone, icon, children }) {
//   const tones = {
//     red: "bg-red-50 text-red-700",
//     orange: "bg-orange-50 text-orange-700",
//     green: "bg-green-50 text-green-700",
//   };
//   return (
//     <li className={`flex items-start gap-3 rounded-xl p-3 ${tones[tone]}`}>
//       <span>{icon}</span>
//       <span>{children}</span>
//     </li>
//   );
// }

// function Badge({ className, children }) {
//   return (
//     <span
//       className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${className}`}
//     >
//       {children}
//     </span>
//   );
// }

// function Legend() {
//   return (
//     <div className="hidden gap-3 text-xs text-slate-500 sm:flex">
//       <span className="flex items-center gap-1">
//         <i className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Healthy
//       </span>
//       <span className="flex items-center gap-1">
//         <i className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Low
//       </span>
//       <span className="flex items-center gap-1">
//         <i className="h-2.5 w-2.5 rounded-full bg-red-500" /> Out
//       </span>
//     </div>
//   );
// }



import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetch } from "../lib/api";
import DonorApplications from "../components/DonorApplications";

const LOW_LIMIT = 3;

const STATUS_COLORS = {
  Pending: "#f59e0b",
  Approved: "#3b82f6",
  Issued: "#10b981",
  Rejected: "#ef4444",
};

const URGENCY_STYLES = {
  Emergency: "bg-red-100 text-red-700 ring-red-200",
  Urgent: "bg-orange-100 text-orange-700 ring-orange-200",
  Normal: "bg-slate-100 text-slate-600 ring-slate-200",
};

const STATUS_STYLES = {
  Pending: "bg-amber-100 text-amber-700 ring-amber-200",
  Approved: "bg-blue-100 text-blue-700 ring-blue-200",
  Issued: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  Rejected: "bg-red-100 text-red-700 ring-red-200",
};

function stockColor(units) {
  if (units === 0) return "#ef4444";
  if (units <= LOW_LIMIT) return "#f59e0b";
  return "#10b981";
}

function daysUntil(dateStr) {
  const start = new Date(new Date().toLocaleDateString("en-CA"));
  const end = new Date(dateStr);
  return Math.round((end - start) / 86400000);
}

export default function Dashboard() {
  const [summary, setSummary] = useState([]);
  const [records, setRecords] = useState([]);
  const [requests, setRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  async function load() {
    setLoading(true);
    setError("");

    try {
      const [invRes, reqRes] = await Promise.all([
        apiFetch("/api/inventory"),
        apiFetch("/api/blood-requests"),
      ]);

      const inv = await invRes.json();
      const req = await reqRes.json();

      if (!invRes.ok) {
        throw new Error(inv.error || "Failed to load inventory");
      }

      if (!reqRes.ok) {
        throw new Error(req.error || "Failed to load requests");
      }

      setSummary(inv.summary || []);
      setRecords(inv.records || []);
      setRequests(Array.isArray(req) ? req : []);
      setUpdatedAt(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const data = useMemo(() => {
    const today = new Date().toLocaleDateString("en-CA");

    const totalAvailable = summary.reduce(
      (s, g) => s + g.units,
      0
    );

    const totalExpiring = summary.reduce(
      (s, g) => s + g.expiringSoon,
      0
    );

    const expiredUnits = records
      .filter(
        (r) => r.status === "available" && r.expiry_date < today
      )
      .reduce((s, r) => s + r.units, 0);

    const pending = requests.filter(
      (r) => r.status === "Pending"
    ).length;

    const approved = requests.filter(
      (r) => r.status === "Approved"
    ).length;

    const issued = requests.filter(
      (r) => r.status === "Issued"
    ).length;

    const outOfStock = summary.filter(
      (g) => g.units === 0
    );

    const lowStock = summary.filter(
      (g) => g.units > 0 && g.units <= LOW_LIMIT
    );

    const healthy = summary.filter(
      (g) => g.units > LOW_LIMIT
    ).length;

    const healthScore = summary.length
      ? Math.round((healthy / summary.length) * 100)
      : 0;

    const statusData = Object.keys(STATUS_COLORS)
      .map((name) => ({
        name,
        value: requests.filter((r) => r.status === name).length,
      }))
      .filter((d) => d.value > 0);

    const urgencyCounts = [
      "Emergency",
      "Urgent",
      "Normal",
    ].map((name) => ({
      name,
      value: requests.filter(
        (r) =>
          r.urgency === name &&
          (r.status === "Pending" || r.status === "Approved")
      ).length,
    }));

    const urgentRequests = requests
      .filter(
        (r) =>
          (r.status === "Pending" || r.status === "Approved") &&
          (r.urgency === "Emergency" || r.urgency === "Urgent")
      )
      .slice(0, 6);

    const groupName = Object.fromEntries(
      summary.map((g) => [g.id, g.name])
    );

    const expiringList = records
      .filter((r) => r.status === "available")
      .map((r) => ({
        ...r,
        group: groupName[r.blood_group_id] || "?",
        days: daysUntil(r.expiry_date),
      }))
      .filter((r) => r.days <= 7)
      .sort((a, b) => a.days - b.days)
      .slice(0, 6);

    return {
      totalAvailable,
      totalExpiring,
      expiredUnits,
      pending,
      approved,
      issued,
      outOfStock,
      lowStock,
      healthScore,
      statusData,
      urgencyCounts,
      urgentRequests,
      expiringList,
    };
  }, [summary, records, requests]);

  const hour = new Date().getHours();

  const greeting =
    hour < 12
      ? "Good morning"
      : hour < 18
        ? "Good afternoon"
        : "Good evening";

  const emergencyOpen =
    data.urgencyCounts.find(
      (u) => u.name === "Emergency"
    )?.value || 0;

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <style>{`
        @keyframes bl-fade {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: none; }
        }
        .bl-fade { animation: bl-fade .5s ease both; }
        @keyframes bl-pulse {
          0%,100% { opacity: 1; }
          50% { opacity: .35; }
        }
        .bl-pulse { animation: bl-pulse 1.4s infinite; }
      `}</style>

      {/* Hero banner */}
      <section
        className="bl-fade relative mb-8 overflow-hidden rounded-3xl p-8 text-white shadow-lg"
        style={{
          background:
            "linear-gradient(120deg, #991b1b 0%, #dc2626 55%, #f43f5e 100%)",
        }}
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/10" />

        <div className="pointer-events-none absolute -bottom-16 right-32 h-44 w-44 rounded-full bg-white/10" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium text-red-100">
              {new Date().toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>

            <h2 className="mt-1 text-3xl font-extrabold">
              {greeting}, Blood Bank Control Center
            </h2>

            <p className="mt-2 max-w-xl text-red-50">
              {emergencyOpen > 0 ? (
                <>
                  <span className="bl-pulse mr-2 inline-block h-2.5 w-2.5 rounded-full bg-white align-middle" />
                  {emergencyOpen} emergency request
                  {emergencyOpen > 1 ? "s" : ""} need attention right now.
                </>
              ) : (
                "No emergency requests right now. Keep stock levels healthy."
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/requests"
              className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-red-700 shadow transition hover:scale-105"
            >
              + New Request
            </Link>

            <Link
              to="/inventory"
              className="rounded-xl bg-white/15 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/40 transition hover:bg-white/25"
            >
              Add Stock
            </Link>

            <button
              onClick={load}
              disabled={loading}
              className="rounded-xl bg-white/15 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/40 transition hover:bg-white/25 disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>
      </section>

      <DonorApplications />

      {error && (
        <p className="mb-6 rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}

      {/* Stat cards */}
      <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon="🩸"
          title="Available Units"
          value={data.totalAvailable}
          note="Usable blood in stock"
          accent="#dc2626"
          delay={0}
        />

        <StatCard
          icon="⏳"
          title="Pending Requests"
          value={data.pending}
          note="Awaiting review"
          accent="#f59e0b"
          delay={80}
        />

        <StatCard
          icon="✅"
          title="Ready to Issue"
          value={data.approved}
          note="Approved requests"
          accent="#3b82f6"
          delay={160}
        />

        <StatCard
          icon="⚠️"
          title="Expiring Soon"
          value={data.totalExpiring}
          note="Within 7 days"
          accent="#f97316"
          delay={240}
        />
      </section>

      {/* Chart + health */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold">
              Stock by Blood Group
            </h3>
            <Legend />
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={summary}
                margin={{
                  top: 10,
                  right: 10,
                  left: -20,
                  bottom: 0,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontWeight: 700 }}
                />
                <YAxis allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  formatter={(v) => [`${v} unit(s)`, "Stock"]}
                />
                <ReferenceLine
                  y={LOW_LIMIT}
                  stroke="#f59e0b"
                  strokeDasharray="5 5"
                />
                <Bar
                  dataKey="units"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={48}
                >
                  {summary.map((g) => (
                    <Cell
                      key={g.id}
                      fill={stockColor(g.units)}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            The dashed line marks the low-stock limit ({LOW_LIMIT} units).
          </p>
        </section>

        <section className="bl-fade flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 self-start text-lg font-bold">
            Stock Health
          </h3>

          <HealthRing score={data.healthScore} />

          <p className="mt-4 text-center text-sm text-slate-500">
            {summary.filter((g) => g.units > LOW_LIMIT).length} of{" "}
            {summary.length} blood groups have healthy stock.
          </p>

          <div className="mt-4 grid w-full grid-cols-3 gap-2 text-center text-xs">
            <MiniStat
              label="Out"
              value={data.outOfStock.length}
              color="#ef4444"
            />
            <MiniStat
              label="Low"
              value={data.lowStock.length}
              color="#f59e0b"
            />
            <MiniStat
              label="Expired"
              value={data.expiredUnits}
              color="#7c3aed"
            />
          </div>
        </section>
      </div>

      {/* Donut + alerts + urgency */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-2 text-lg font-bold">
            Requests by Status
          </h3>

          {data.statusData.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No requests yet.
            </p>
          ) : (
            <>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.statusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {data.statusData.map((d) => (
                        <Cell
                          key={d.name}
                          fill={STATUS_COLORS[d.name]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-2 flex flex-wrap justify-center gap-4 text-sm">
                {data.statusData.map((d) => (
                  <span
                    key={d.name}
                    className="flex items-center gap-2"
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{
                        background: STATUS_COLORS[d.name],
                      }}
                    />
                    {d.name} ({d.value})
                  </span>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold">Alerts</h3>

          <ul className="space-y-3 text-sm">
            {data.outOfStock.length > 0 && (
              <Alert tone="red" icon="🚫">
                Out of stock:{" "}
                {data.outOfStock.map((g) => g.name).join(", ")}
              </Alert>
            )}

            {data.lowStock.length > 0 && (
              <Alert tone="orange" icon="📉">
                Low stock:{" "}
                {data.lowStock
                  .map((g) => `${g.name} (${g.units})`)
                  .join(", ")}
              </Alert>
            )}

            {data.totalExpiring > 0 && (
              <Alert tone="orange" icon="⏰">
                {data.totalExpiring} unit(s) expire within 7 days.
              </Alert>
            )}

            {data.expiredUnits > 0 && (
              <Alert tone="red" icon="🗑️">
                {data.expiredUnits} expired unit(s) must be discarded.
              </Alert>
            )}

            {data.outOfStock.length === 0 &&
              data.lowStock.length === 0 &&
              data.totalExpiring === 0 &&
              data.expiredUnits === 0 && (
                <Alert tone="green" icon="🎉">
                  No alerts. Stock looks healthy.
                </Alert>
              )}
          </ul>
        </section>

        <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold">
            Open Requests by Urgency
          </h3>

          <div className="space-y-4">
            {data.urgencyCounts.map((u) => {
              const max = Math.max(
                1,
                ...data.urgencyCounts.map((x) => x.value)
              );

              const color =
                u.name === "Emergency"
                  ? "#dc2626"
                  : u.name === "Urgent"
                    ? "#f97316"
                    : "#94a3b8";

              return (
                <div key={u.name}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{u.name}</span>
                    <span className="font-bold">{u.value}</span>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${(u.value / max) * 100}%`,
                        background: color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <b>{data.issued}</b> request(s) issued so far.
          </div>
        </section>
      </div>

      {/* Existing tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold">
              Urgent Open Requests
            </h3>

            <Link
              to="/requests"
              className="text-sm font-semibold text-red-700 hover:underline"
            >
              View all requests
            </Link>
          </div>

          {data.urgentRequests.length === 0 ? (
            <p className="text-sm text-slate-500">
              No urgent requests waiting.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-120 text-left text-sm">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-2 font-semibold">Patient</th>
                    <th className="py-2 font-semibold">Hospital</th>
                    <th className="py-2 font-semibold">Group</th>
                    <th className="py-2 font-semibold">Units</th>
                    <th className="py-2 font-semibold">Urgency</th>
                    <th className="py-2 font-semibold">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {data.urgentRequests.map((r) => (
                    <tr
                      key={r.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="py-3 font-medium">
                        {r.patient}
                      </td>
                      <td className="py-3">{r.hospital}</td>
                      <td className="py-3">
                        <span className="rounded-md bg-red-50 px-2 py-1 text-xs font-bold text-red-700">
                          {r.bloodGroup}
                        </span>
                      </td>
                      <td className="py-3">{r.units}</td>
                      <td className="py-3">
                        <Badge
                          className={
                            URGENCY_STYLES[r.urgency] ||
                            URGENCY_STYLES.Normal
                          }
                        >
                          {r.urgency}
                        </Badge>
                      </td>
                      <td className="py-3">
                        <Badge
                          className={
                            STATUS_STYLES[r.status] ||
                            STATUS_STYLES.Pending
                          }
                        >
                          {r.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bl-fade rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 text-lg font-bold">Expiry Watch</h3>

          {data.expiringList.length === 0 ? (
            <p className="text-sm text-slate-500">
              No units expiring in the next 7 days.
            </p>
          ) : (
            <ul className="space-y-3">
              {data.expiringList.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 p-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="rounded-md bg-red-50 px-2 py-1 text-sm font-bold text-red-700">
                      {r.group}
                    </span>
                    <span className="text-sm">
                      {r.units} unit(s)
                    </span>
                  </div>

                  <span
                    className={`text-xs font-bold ${r.days < 0
                        ? "text-red-600"
                        : r.days <= 2
                          ? "text-orange-600"
                          : "text-amber-600"
                      }`}
                  >
                    {r.days < 0
                      ? `Expired ${Math.abs(r.days)}d ago`
                      : r.days === 0
                        ? "Expires today"
                        : `${r.days} day(s) left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="mt-6 text-right text-xs text-slate-400">
        {loading
          ? "Loading..."
          : updatedAt &&
          `Last updated ${updatedAt.toLocaleTimeString()}`}
      </p>
    </main>
  );
}

function StatCard({
  icon,
  title,
  value,
  note,
  accent,
  delay,
}) {
  return (
    <div
      className="bl-fade relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div
        className="absolute left-0 top-0 h-full w-1.5"
        style={{ background: accent }}
      />

      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">
          {title}
        </p>
        <span
          className="flex h-10 w-10 items-center justify-center rounded-xl text-lg"
          style={{ background: `${accent}1a` }}
        >
          {icon}
        </span>
      </div>

      <p className="mt-3 text-4xl font-extrabold">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{note}</p>
    </div>
  );
}

function HealthRing({ score }) {
  const radius = 62;
  const circ = 2 * Math.PI * radius;

  const color =
    score >= 70
      ? "#10b981"
      : score >= 40
        ? "#f59e0b"
        : "#ef4444";

  return (
    <div className="relative h-40 w-40">
      <svg
        viewBox="0 0 160 160"
        className="h-full w-full -rotate-90"
      >
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="14"
        />

        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ - (circ * score) / 100}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold">
          {score}%
        </span>
        <span className="text-xs text-slate-500">
          healthy
        </span>
      </div>
    </div>
  );
}

function MiniStat({ label, value, color }) {
  return (
    <div className="rounded-xl bg-slate-50 py-2">
      <p
        className="text-lg font-bold"
        style={{ color }}
      >
        {value}
      </p>
      <p className="text-slate-500">{label}</p>
    </div>
  );
}

function Alert({ tone, icon, children }) {
  const tones = {
    red: "bg-red-50 text-red-700",
    orange: "bg-orange-50 text-orange-700",
    green: "bg-emerald-50 text-emerald-700",
  };

  return (
    <li
      className={`flex items-start gap-3 rounded-xl p-3 ${tones[tone]}`}
    >
      <span>{icon}</span>
      <span>{children}</span>
    </li>
  );
}

function Badge({ className, children }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${className}`}
    >
      {children}
    </span>
  );
}

function Legend() {
  return (
    <div className="hidden gap-3 text-xs text-slate-500 sm:flex">
      <span className="flex items-center gap-1">
        <i className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
        Healthy
      </span>
      <span className="flex items-center gap-1">
        <i className="h-2.5 w-2.5 rounded-full bg-amber-500" />
        Low
      </span>
      <span className="flex items-center gap-1">
        <i className="h-2.5 w-2.5 rounded-full bg-red-500" />
        Out
      </span>
    </div>
  );
}

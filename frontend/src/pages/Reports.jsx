import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

export default function Reports() {
  const [summary, setSummary] = useState([]);
  const [records, setRecords] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [invRes, reqRes] = await Promise.all([
          apiFetch("/api/inventory"),
          apiFetch("/api/blood-requests"),
        ]);
        const inv = await invRes.json();
        const req = await reqRes.json();
        if (!invRes.ok) throw new Error(inv.error || "Failed to load inventory");
        if (!reqRes.ok) throw new Error(req.error || "Failed to load requests");
        setSummary(inv.summary || []);
        setRecords(inv.records || []);
        setRequests(Array.isArray(req) ? req : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const today = new Date().toLocaleDateString("en-CA");

  const inventoryRows = summary.map((group) => {
    const expired = records
      .filter(
        (r) =>
          r.blood_group_id === group.id &&
          r.status === "available" &&
          r.expiry_date < today,
      )
      .reduce((sum, r) => sum + r.units, 0);
    const level =
      group.units === 0 ? "Out of stock" : group.units <= 3 ? "Low" : "OK";
    return { ...group, expired, level };
  });

  const statuses = ["Pending", "Approved", "Issued"];
  const statusRows = statuses.map((status) => ({
    status,
    count: requests.filter((r) => r.status === status).length,
    units: requests
      .filter((r) => r.status === status)
      .reduce((sum, r) => sum + r.units, 0),
  }));

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold">Reports</h2>
          <p className="mt-1 text-slate-500">Generated on {today}</p>
        </div>
        <button
          onClick={() => window.print()}
          className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700 print:hidden"
        >
          Print Report
        </button>
      </div>

      {loading && <p className="p-4">Loading report...</p>}
      {error && <p className="p-4 text-red-600">{error}</p>}

      <section className="mb-8 rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h3 className="text-lg font-bold">Inventory Report</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-150 text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Blood Group</th>
                <th className="px-5 py-3 font-semibold">Available Units</th>
                <th className="px-5 py-3 font-semibold">Expiring Soon</th>
                <th className="px-5 py-3 font-semibold">Expired</th>
                <th className="px-5 py-3 font-semibold">Stock Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventoryRows.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-3 font-bold">{row.name}</td>
                  <td className="px-5 py-3">{row.units}</td>
                  <td className="px-5 py-3">{row.expiringSoon}</td>
                  <td className="px-5 py-3">{row.expired}</td>
                  <td className="px-5 py-3">{row.level}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-8 rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h3 className="text-lg font-bold">Requests Summary</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-100 text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Requests</th>
                <th className="px-5 py-3 font-semibold">Units Requested</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {statusRows.map((row) => (
                <tr key={row.status}>
                  <td className="px-5 py-3 font-medium">{row.status}</td>
                  <td className="px-5 py-3">{row.count}</td>
                  <td className="px-5 py-3">{row.units}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h3 className="text-lg font-bold">All Blood Requests</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-150 text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Patient</th>
                <th className="px-5 py-3 font-semibold">Hospital</th>
                <th className="px-5 py-3 font-semibold">Group</th>
                <th className="px-5 py-3 font-semibold">Units</th>
                <th className="px-5 py-3 font-semibold">Urgency</th>
                <th className="px-5 py-3 font-semibold">Required Date</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-3 font-medium">{r.patient}</td>
                  <td className="px-5 py-3">{r.hospital}</td>
                  <td className="px-5 py-3">{r.bloodGroup}</td>
                  <td className="px-5 py-3">{r.units}</td>
                  <td className="px-5 py-3">{r.urgency}</td>
                  <td className="px-5 py-3">{r.requiredDate}</td>
                  <td className="px-5 py-3">{r.status}</td>
                </tr>
              ))}
              {requests.length === 0 && !loading && (
                <tr>
                  <td colSpan="7" className="px-5 py-10 text-center text-slate-500">
                    No requests yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
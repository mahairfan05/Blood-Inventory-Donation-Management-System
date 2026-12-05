import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

function today() {
  return new Date().toLocaleDateString("en-CA");
}

function daysFromToday(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString("en-CA");
}

function getState(record) {
  if (record.status === "issued") return "issued";
  if (record.expiry_date < today()) return "expired";
  if (record.expiry_date <= daysFromToday(7)) return "expiring";
  return "good";
}

const emptyForm = () => ({
  bloodGroupId: "",
  units: 1,
  collectedDate: today(),
  expiryDate: "",
});

export default function Inventory() {
  const [summary, setSummary] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(emptyForm());
  const [saving, setSaving] = useState(false);

  async function loadInventory() {
    try {
      const response = await apiFetch("/api/inventory");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to load inventory");
      setSummary(result.summary || []);
      setRecords(result.records || []);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInventory();
  }, []);

  function handleInputChange(event) {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await apiFetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blood_group_id: Number(formData.bloodGroupId),
          units: Number(formData.units),
          collected_date: formData.collectedDate,
          expiry_date: formData.expiryDate,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to add stock");

      setFormData(emptyForm());
      setShowForm(false);
      await loadInventory();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  const totalAvailable = summary.reduce((sum, g) => sum + g.units, 0);
  const totalExpiring = summary.reduce((sum, g) => sum + g.expiringSoon, 0);
  const expiredRecords = records.filter((r) => getState(r) === "expired");
  const totalExpired = expiredRecords.reduce((sum, r) => sum + r.units, 0);

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold">Blood Inventory</h2>
          <p className="mt-1 text-slate-500">
            Track blood stock by group and watch expiry dates.
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700"
        >
          + Add Stock
        </button>
      </div>

      {loading && <p className="p-4">Loading inventory...</p>}
      {error && <p className="p-4 text-red-600">{error}</p>}

      {showForm && (
        <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h3 className="text-xl font-bold">Add Blood Stock</h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="bloodGroupId" className="mb-2 block text-sm font-medium">
                  Blood Group
                </label>
                <select
                  id="bloodGroupId"
                  name="bloodGroupId"
                  required
                  value={formData.bloodGroupId}
                  onChange={handleInputChange}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-red-500"
                >
                  <option value="">Select group</option>
                  {summary.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="units" className="mb-2 block text-sm font-medium">
                  Units
                </label>
                <input
                  id="units"
                  name="units"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={formData.units}
                  onChange={handleInputChange}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label htmlFor="collectedDate" className="mb-2 block text-sm font-medium">
                  Collection Date
                </label>
                <input
                  id="collectedDate"
                  name="collectedDate"
                  type="date"
                  max={today()}
                  required
                  value={formData.collectedDate}
                  onChange={handleInputChange}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label htmlFor="expiryDate" className="mb-2 block text-sm font-medium">
                  Expiry Date
                </label>
                <input
                  id="expiryDate"
                  name="expiryDate"
                  type="date"
                  min={today()}
                  required
                  value={formData.expiryDate}
                  onChange={handleInputChange}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-red-600 px-6 py-3 font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Stock"}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-6 py-3 font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <StatCard title="Available Units" value={totalAvailable} description="Not expired" />
        <StatCard title="Expiring Soon" value={totalExpiring} description="Within 7 days" />
        <StatCard title="Expired Units" value={totalExpired} description="Cannot be issued" />
      </section>

      <section className="mb-8">
        <h3 className="mb-4 text-lg font-bold">Stock by Blood Group</h3>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {summary.map((group) => {
            const expiredUnits = expiredRecords
              .filter((r) => r.blood_group_id === group.id)
              .reduce((sum, r) => sum + r.units, 0);
            return (
              <div
                key={group.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-red-50 px-3 py-1 text-lg font-bold text-red-700">
                    {group.name}
                  </span>
                  {group.units === 0 && (
                    <span className="text-xs font-semibold text-red-600">Out of stock</span>
                  )}
                  {group.units > 0 && group.units <= 3 && (
                    <span className="text-xs font-semibold text-orange-600">Low stock</span>
                  )}
                </div>
                <p className="mt-3 text-3xl font-bold">{group.units}</p>
                <p className="text-sm text-slate-500">units available</p>
                {group.expiringSoon > 0 && (
                  <p className="mt-2 text-xs font-medium text-orange-600">
                    {group.expiringSoon} expiring soon
                  </p>
                )}
                {expiredUnits > 0 && (
                  <p className="text-xs font-medium text-red-600">{expiredUnits} expired</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h3 className="text-lg font-bold">Stock Batches</h3>
          <p className="mt-1 text-sm text-slate-500">Sorted by nearest expiry date.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-150 text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Blood Group</th>
                <th className="px-5 py-4 font-semibold">Units</th>
                <th className="px-5 py-4 font-semibold">Collected</th>
                <th className="px-5 py-4 font-semibold">Expiry</th>
                <th className="px-5 py-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <span className="rounded-md bg-red-50 px-3 py-1 font-bold text-red-700">
                      {record.blood_groups?.name || "Unknown"}
                    </span>
                  </td>
                  <td className="px-5 py-4">{record.units}</td>
                  <td className="px-5 py-4">{record.collected_date}</td>
                  <td className="px-5 py-4">{record.expiry_date}</td>
                  <td className="px-5 py-4">
                    <StateBadge state={getState(record)} />
                  </td>
                </tr>
              ))}
              {records.length === 0 && !loading && (
                <tr>
                  <td colSpan="5" className="px-5 py-12 text-center text-slate-500">
                    No stock added yet.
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

function StatCard({ title, value, description }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className="mt-3 text-3xl font-bold">{value}</p>
      <p className="mt-2 text-sm text-slate-500">{description}</p>
    </div>
  );
}

function StateBadge({ state }) {
  const styles = {
    good: "bg-green-50 text-green-700",
    expiring: "bg-orange-50 text-orange-700",
    expired: "bg-red-50 text-red-700",
    issued: "bg-slate-100 text-slate-600",
  };
  const labels = {
    good: "Good",
    expiring: "Expiring soon",
    expired: "Expired",
    issued: "Issued",
  };
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles[state]}`}>
      {labels[state]}
    </span>
  );
}
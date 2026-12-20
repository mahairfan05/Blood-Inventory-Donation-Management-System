
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

export default function Donors() {
    const [donors, setDonors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [areaSearch, setAreaSearch] = useState("");
    const [bloodGroupFilter, setBloodGroupFilter] = useState("All");
    const [donationTarget, setDonationTarget] = useState(null);
    const [donationDate, setDonationDate] = useState(new Date().toLocaleDateString("en-CA"));
    const [donationUnits, setDonationUnits] = useState("1");
    const [donationSaving, setDonationSaving] = useState(false);
    const [donationMessage, setDonationMessage] = useState("");

    async function fetchDonors() {
        try {
            setLoading(true);
            setError("");

            const response = await apiFetch("/api/donors");
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || "Failed to fetch donors.");
            }

            setDonors(result);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchDonors();
    }, []);

    const filteredDonors = donors.filter((donor) => {
        const area = areaSearch.trim().toLowerCase();
        const matchesArea = !area || [donor.city, donor.full_name, donor.phone]
            .some((value) => String(value || "").toLowerCase().includes(area));
        const matchesGroup = bloodGroupFilter === "All" || donor.blood_group === bloodGroupFilter;
        return matchesArea && matchesGroup;
    });

    async function recordDonation(event) {
        event.preventDefault();
        if (!donationTarget) return;
        try {
            setDonationSaving(true);
            setDonationMessage("");
            const response = await apiFetch(`/api/donors/${donationTarget.id}/donations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ donation_date: donationDate, quantity_units: Number(donationUnits) }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.error || "Could not record donation.");
            setDonationTarget(null);
            setDonationMessage(`Donation recorded for ${donationTarget.full_name}.`);
            await fetchDonors();
        } catch (err) {
            setDonationMessage(err.message);
        } finally {
            setDonationSaving(false);
        }
    }

    return (
        <main className="mx-auto max-w-7xl px-6 py-8">
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">
                        Donor Management
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Manage registered blood donors.
                    </p>
                </div>

                <div className="flex flex-wrap gap-3">
                    <input
                        type="search"
                        value={areaSearch}
                        onChange={(event) => setAreaSearch(event.target.value)}
                        placeholder="Search city or area"
                        aria-label="Search donors by city or area"
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                    />
                    <select
                        value={bloodGroupFilter}
                        onChange={(event) => setBloodGroupFilter(event.target.value)}
                        aria-label="Filter donors by blood group"
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm outline-none focus:border-red-500"
                    >
                        <option>All</option>
                        {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => <option key={group}>{group}</option>)}
                    </select>
                </div>
            </div>

            {loading && (
                <p className="text-slate-500">Loading donors...</p>
            )}

            {error && (
                <p className="rounded-lg bg-red-50 p-3 text-red-700">
                    {error}
                </p>
            )}

            {donationMessage && (
                <p role="status" className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">{donationMessage}</p>
            )}

            {donationTarget && (
                <form onSubmit={recordDonation} className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-start justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-bold text-slate-800">Record confirmed donation</h2>
                            <p className="mt-1 text-sm text-slate-500">For {donationTarget.full_name}. Record only after the blood bank confirms collection.</p>
                        </div>
                        <button type="button" onClick={() => setDonationTarget(null)} className="text-sm font-semibold text-slate-500 hover:text-slate-800">Cancel</button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="text-sm font-medium text-slate-700">
                            Donation date
                            <input type="date" max={new Date().toLocaleDateString("en-CA")} required value={donationDate} onChange={(event) => setDonationDate(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
                        </label>
                        <label className="text-sm font-medium text-slate-700">
                            Quantity (units)
                            <input type="number" min="1" step="1" required value={donationUnits} onChange={(event) => setDonationUnits(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
                        </label>
                    </div>
                    <button type="submit" disabled={donationSaving} className="mt-4 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                        {donationSaving ? "Saving..." : "Save Donation"}
                    </button>
                </form>
            )}

            {!loading && !error && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-600">
                            <tr>
                                <th className="px-5 py-3">Name</th>
                                <th className="px-5 py-3">Phone</th>
                                <th className="px-5 py-3">City</th>
                                <th className="px-5 py-3">Blood Group</th>
                                <th className="px-5 py-3">Eligibility</th>
                                <th className="px-5 py-3">Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredDonors.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-5 py-8 text-center text-slate-500">
                                        {donors.length === 0 ? "No donors registered yet." : "No donors match this area and blood group."}
                                    </td>
                                </tr>
                            ) : (
                                filteredDonors.map((donor) => (
                                    <tr key={donor.id} className="border-t border-slate-100">
                                        <td className="px-5 py-4 font-medium text-slate-800">
                                            {donor.full_name}
                                        </td>
                                        <td className="px-5 py-4">{donor.phone || "—"}</td>
                                        <td className="px-5 py-4">{donor.city || "—"}</td>
                                        <td className="px-5 py-4">{donor.blood_group || "—"}</td>
                                        <td className="px-5 py-4">
                                            {donor.is_eligible ? "Eligible" : "Not eligible"}
                                        </td>
                                        <td className="px-5 py-4">
                                            <button type="button" onClick={() => { setDonationTarget(donor); setDonationDate(new Date().toLocaleDateString("en-CA")); setDonationUnits("1"); setDonationMessage(""); }} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100">
                                                Record Donation
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </main>
    );
}

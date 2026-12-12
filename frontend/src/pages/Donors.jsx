
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

export default function Donors() {
    const [donors, setDonors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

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

                <button className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">
                    + Add Donor
                </button>
            </div>

            {loading && (
                <p className="text-slate-500">Loading donors...</p>
            )}

            {error && (
                <p className="rounded-lg bg-red-50 p-3 text-red-700">
                    {error}
                </p>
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
                            </tr>
                        </thead>

                        <tbody>
                            {donors.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="px-5 py-8 text-center text-slate-500">
                                        No donors registered yet.
                                    </td>
                                </tr>
                            ) : (
                                donors.map((donor) => (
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


import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

const STATUS_STYLES = {
    pending: "bg-amber-100 text-amber-700",
    arranged: "bg-blue-100 text-blue-700",
    on_the_way: "bg-purple-100 text-purple-700",
    completed: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-red-100 text-red-700",
};

function getRelation(value) {
    return Array.isArray(value) ? value[0] || {} : value || {};
}

function formatStatus(status) {
    return (status || "pending")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function Transportation() {
    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [savingId, setSavingId] = useState(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        loadTransportation();
    }, []);

    async function loadTransportation() {
        try {
            setLoading(true);
            setError("");

            const response = await apiFetch("/api/transportation");
            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Could not load transportation records."
                );
            }

            setRecords(Array.isArray(result) ? result : []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    function updateRecord(id, field, value) {
        setRecords((current) =>
            current.map((record) =>
                record.id === id
                    ? { ...record, [field]: value }
                    : record
            )
        );
    }

    async function saveRecord(record) {
        try {
            setSavingId(record.id);
            setError("");
            setSuccess("");

            const response = await apiFetch(
                `/api/transportation/${record.id}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        ride_link: record.ride_link?.trim() || null,
                        status: record.status,
                    }),
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Could not save transportation details."
                );
            }

            setRecords((current) =>
                current.map((item) =>
                    item.id === record.id
                        ? { ...item, ...result.transportation }
                        : item
                )
            );

            setSuccess("Ride link and status saved successfully.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSavingId(null);
        }
    }

    return (
        <main className="mx-auto max-w-7xl px-6 py-8">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-wider text-red-600">
                        Donor coordination
                    </p>

                    <h1 className="mt-1 text-3xl font-bold text-slate-800">
                        Transportation Management
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Add the inDrive ride link and update its status.
                    </p>
                </div>

                <button
                    onClick={loadTransportation}
                    disabled={loading}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                >
                    {loading ? "Loading..." : "↻ Refresh"}
                </button>
            </div>

            {error && (
                <div className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {success && (
                <div className="mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
                    {success}
                </div>
            )}

            {loading ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
                    Loading transportation records...
                </div>
            ) : records.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                    <div className="text-4xl">🚗</div>

                    <h2 className="mt-3 text-lg font-bold text-slate-800">
                        No transportation requests yet
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                        When a donor accepts a blood request, their transportation
                        record will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-6">
                    {records.map((record) => {
                        const response = getRelation(
                            record.donor_request_responses
                        );

                        const donor = getRelation(response.donors);
                        const bloodRequest = getRelation(response.blood_requests);

                        return (
                            <article
                                key={record.id}
                                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                            >
                                <div className="mb-5">
                                    <h2 className="text-xl font-bold text-slate-800">
                                        Donor: {donor.full_name || "Unknown Donor"}
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-500">
                                        Patient: {bloodRequest.patient_name || "Unknown"}
                                    </p>
                                </div>

                                <div className="grid gap-5 md:grid-cols-2">
                                    <div>
                                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                                            inDrive Ride Link
                                        </label>

                                        <input
                                            type="url"
                                            value={record.ride_link || ""}
                                            placeholder="Paste the inDrive ride link"
                                            onChange={(event) =>
                                                updateRecord(
                                                    record.id,
                                                    "ride_link",
                                                    event.target.value
                                                )
                                            }
                                            className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                                            Ride Status
                                        </label>

                                        <select
                                            value={record.status || "pending"}
                                            onChange={(event) =>
                                                updateRecord(
                                                    record.id,
                                                    "status",
                                                    event.target.value
                                                )
                                            }
                                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
                                        >
                                            <option value="pending">Pending</option>
                                            <option value="arranged">Arranged</option>
                                            <option value="on_the_way">On the Way</option>
                                            <option value="completed">Completed</option>
                                            <option value="cancelled">Cancelled</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                                    <span
                                        className={`rounded-full px-3 py-1.5 text-xs font-bold ${STATUS_STYLES[record.status] ||
                                            "bg-slate-100 text-slate-700"
                                            }`}
                                    >
                                        {formatStatus(record.status)}
                                    </span>

                                    <button
                                        onClick={() => saveRecord(record)}
                                        disabled={savingId === record.id}
                                        className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                                    >
                                        {savingId === record.id
                                            ? "Saving..."
                                            : "Save Changes"}
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </main>
    );
}

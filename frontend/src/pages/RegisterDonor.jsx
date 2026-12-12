
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";

export default function RegisterDonor() {
    const { signUp, refreshProfile } = useAuth();
    const navigate = useNavigate();

    const [bloodGroups, setBloodGroups] = useState([]);

    const [form, setForm] = useState({
        full_name: "",
        email: "",
        password: "",
        phone: "",
        city: "",
        permanent_address: "",
        occupation: "",
        date_of_birth: "",
        blood_group_id: "",
    });

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [groupsLoading, setGroupsLoading] = useState(true);

    useEffect(() => {
        async function fetchBloodGroups() {
            try {
                const { data, error } = await supabase
                    .from("blood_groups")
                    .select("id, name")
                    .order("id");

                if (error) {
                    setError(error.message);
                    return;
                }

                setBloodGroups(data || []);
            } catch (err) {
                setError("Unable to load blood groups: " + err.message);
            } finally {
                setGroupsLoading(false);
            }
        }

        fetchBloodGroups();
    }, []);

    function handleChange(e) {
        setForm({
            ...form,
            [e.target.name]: e.target.value,
        });
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");

        if (!form.blood_group_id) {
            setError("Please select your blood group.");
            return;
        }

        setLoading(true);

        const donorDetails = {
            full_name: form.full_name.trim(),
            phone: form.phone,
            city: form.city,
            permanent_address: form.permanent_address,
            occupation: form.occupation,
            date_of_birth: form.date_of_birth || null,
            blood_group_id: Number(form.blood_group_id),
        };

        try {
            // Preserve donor details until email verification is completed.
            localStorage.setItem(
                "pendingDonorRegistration",
                JSON.stringify(donorDetails)
            );

            const { data, error: signUpError } = await signUp(
                form.email.trim(),
                form.password,
                form.full_name.trim()
            );

            if (signUpError) throw signUpError;

            if (!data.user) {
                throw new Error("Unable to create account.");
            }

            // Email confirmation is required.
            if (!data.session) {
                setError(
                    "Account created! Please open the verification email in this same browser. Your donor details will be saved after verification."
                );
                return;
            }

            // Register donor immediately if a session is available.
            const response = await fetch(
                `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/donors/register`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${data.session.access_token}`,
                    },
                    body: JSON.stringify(donorDetails),
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || "Unable to create donor profile."
                );
            }

            localStorage.removeItem("pendingDonorRegistration");

            const profile = await refreshProfile(data.user.id);

            if (!profile || profile.role !== "donor") {
                throw new Error(
                    "Donor account created, but profile could not be loaded."
                );
            }

            navigate("/donor/dashboard", { replace: true });

        } catch (err) {
            console.error("Donor registration error:", err);
            setError(err.message || "Registration failed.");
        } finally {
            setLoading(false);
        }
    }

    const inputClass =
        "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100";

    const labelClass =
        "mb-1.5 block text-sm font-medium text-slate-700";

    return (
        <div className="flex min-h-screen items-center justify-center bg-red-50/50 px-4 py-10">

            <form
                onSubmit={handleSubmit}
                className="w-full max-w-2xl rounded-2xl border border-red-100 bg-white p-6 shadow-sm sm:p-8"
            >
                <h1 className="text-2xl font-bold text-red-700">
                    BloodLink
                </h1>

                <h2 className="mt-4 text-xl font-semibold text-slate-800">
                    Donor Registration
                </h2>

                <p className="mb-6 mt-1 text-sm text-slate-500">
                    Create your account and join our donor community.
                </p>

                <div className="grid gap-4 sm:grid-cols-2">

                    {/* Full Name */}
                    <div className="sm:col-span-2">
                        <label className={labelClass}>Full Name</label>
                        <input
                            name="full_name"
                            value={form.full_name}
                            onChange={handleChange}
                            required
                            className={inputClass}
                            placeholder="Enter your full name"
                        />
                    </div>

                    {/* Email */}
                    <div className="sm:col-span-2">
                        <label className={labelClass}>Email</label>
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            required
                            className={inputClass}
                            placeholder="you@example.com"
                        />
                    </div>

                    {/* Password */}
                    <div className="sm:col-span-2">
                        <label className={labelClass}>Password</label>
                        <input
                            type="password"
                            name="password"
                            value={form.password}
                            onChange={handleChange}
                            required
                            minLength={6}
                            className={inputClass}
                            placeholder="At least 6 characters"
                        />
                    </div>

                    {/* Phone */}
                    <div>
                        <label className={labelClass}>Phone</label>
                        <input
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            className={inputClass}
                            placeholder="Phone number"
                        />
                    </div>

                    {/* City */}
                    <div>
                        <label className={labelClass}>City</label>
                        <input
                            name="city"
                            value={form.city}
                            onChange={handleChange}
                            className={inputClass}
                            placeholder="Your city"
                        />
                    </div>

                    {/* Permanent Address */}
                    <div className="sm:col-span-2">
                        <label className={labelClass}>
                            Permanent Address
                        </label>
                        <textarea
                            name="permanent_address"
                            value={form.permanent_address}
                            onChange={handleChange}
                            rows={2}
                            required
                            className={inputClass}
                            placeholder="Enter your complete permanent address"
                        />
                    </div>



                    {/* Occupation */}
                    <div>
                        <label className={labelClass}>Occupation</label>
                        <input
                            name="occupation"
                            value={form.occupation}
                            onChange={handleChange}
                            required
                            className={inputClass}
                            placeholder="e.g. Student, Engineer"
                        />
                    </div>

                    {/* Date of Birth */}
                    <div>
                        <label className={labelClass}>Date of Birth</label>
                        <input
                            type="date"
                            name="date_of_birth"
                            value={form.date_of_birth}
                            onChange={handleChange}
                            max={new Date().toISOString().split("T")[0]}
                            className={inputClass}
                        />
                    </div>

                    {/* Blood Group */}
                    <div className="sm:col-span-2">
                        <label className={labelClass}>Blood Group</label>
                        <select
                            name="blood_group_id"
                            value={form.blood_group_id}
                            onChange={handleChange}
                            required
                            disabled={groupsLoading || bloodGroups.length === 0}
                            className={inputClass}
                        >
                            <option value="">
                                {groupsLoading
                                    ? "Loading blood groups..."
                                    : bloodGroups.length === 0
                                        ? "No blood groups available"
                                        : "Select blood group"}
                            </option>

                            {bloodGroups.map((group) => (
                                <option key={group.id} value={group.id}>
                                    {group.name}
                                </option>
                            ))}
                        </select>
                    </div>

                </div>

                {/* Error Message */}
                {error && (
                    <p className="mt-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </p>
                )}

                {/* Submit */}
                <button
                    type="submit"
                    disabled={loading || groupsLoading || bloodGroups.length === 0}
                    className="mt-6 w-full rounded-lg bg-red-600 py-3 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {loading ? "Creating account..." : "Create Donor Account"}
                </button>

                <p className="mt-4 text-center text-sm text-slate-500">
                    Already registered?{" "}
                    <Link
                        to="/login/donor"
                        className="font-medium text-red-600 hover:underline"
                    >
                        Sign in
                    </Link>
                </p>

            </form>
        </div>
    );
}

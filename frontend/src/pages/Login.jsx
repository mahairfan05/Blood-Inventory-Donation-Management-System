import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";

export function LoginChooser() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <Link to="/" className="text-2xl font-extrabold text-[#102b4c]">Blood<span className="text-red-600">Link</span></Link>
        <h1 className="mt-5 text-xl font-bold text-slate-800">Choose your sign in</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">Donors and blood bank staff use separate sign-in pages. Your account role is checked before access is granted.</p>
        <div className="mt-6 grid gap-3">
          <Link to="/login/donor" className="rounded-xl border border-slate-200 px-5 py-4 font-semibold text-[#102b4c] hover:border-red-300 hover:bg-red-50">Donor Login <span className="mt-1 block text-sm font-normal text-slate-500">For registered donors</span></Link>
          <Link to="/login/staff" className="rounded-xl bg-[#102b4c] px-5 py-4 font-semibold text-white hover:bg-[#193d66]">Staff / Admin Login <span className="mt-1 block text-sm font-normal text-blue-100">For authorized blood bank personnel</span></Link>
        </div>
        <Link to="/" className="mt-6 inline-block text-sm font-semibold text-red-600 hover:underline">Return to homepage</Link>
      </section>
    </main>
  );
}

function matchesAudience(role, audience) {
  return audience === "donor" ? role === "donor" : ["staff", "admin"].includes(role);
}

export default function Login({ audience = "staff" }) {
  const { session, profile, loading, signIn, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && !submitting && session && profile && matchesAudience(profile.role, audience)) {
    return <Navigate to={audience === "donor" ? "/donor/dashboard" : "/dashboard"} replace />;
  }

  const hasWrongSession = !loading && session && profile && !matchesAudience(profile.role, audience);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const { error: signInError } = await signIn(email.trim(), password);
      if (signInError) {
        setError(signInError.message === "Invalid login credentials" ? "Incorrect email or password." : signInError.message);
        return;
      }

      const response = await apiFetch("/api/auth/verify-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audience }),
      });
      const result = await response.json();
      if (!response.ok) {
        await signOut();
        setError(result.error || "This account does not have permission to use this sign-in.");
        return;
      }

      window.location.assign(result.role === "donor" ? "/donor/dashboard" : "/dashboard");
    } catch {
      await signOut();
      setError("We could not verify your account role with the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const heading = audience === "donor" ? "Donor Login" : "Staff / Admin Login";
  const expectedRole = audience === "donor" ? "donor" : "staff or admin";

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <Link to="/" className="text-2xl font-extrabold text-red-700">BloodLink</Link>
        <h1 className="mt-4 text-xl font-bold text-slate-800">{heading}</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">Sign in with an account registered as {expectedRole}.</p>

        {hasWrongSession && <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="alert">
          This session belongs to a {profile.role} account. It cannot use {audience === "donor" ? "Donor Login" : "Staff / Admin Login"}. Sign out first or use the matching login.
          <button type="button" onClick={signOut} className="mt-2 block font-bold underline">Sign out</button>
        </div>}

        <label htmlFor="email" className="mb-2 block text-sm font-medium">Email</label>
        <input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mb-4 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500" />
        <label htmlFor="password" className="mb-2 block text-sm font-medium">Password</label>
        <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mb-4 w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500" />

        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={submitting} className="w-full rounded-lg bg-red-600 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-60">{submitting ? "Verifying account…" : "Sign in"}</button>
        <div className="mt-5 flex justify-between text-sm"><Link to={audience === "donor" ? "/login/staff" : "/login/donor"} className="font-medium text-slate-600 hover:text-red-600">{audience === "donor" ? "Staff / Admin Login" : "Donor Login"}</Link><Link to="/" className="font-medium text-red-600 hover:underline">Home</Link></div>
      </form>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

async function readResponse(response) {
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The request failed.");
  return result;
}

export default function DonorApplications() {
  const { role } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [screeningStatus, setScreeningStatus] = useState("passed");
  const [screeningComments, setScreeningComments] = useState("");
  const [decision, setDecision] = useState("approved");
  const [decisionComments, setDecisionComments] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadApplications() {
    setLoading(true);
    setError("");
    try {
      setApplications(await readResponse(await apiFetch("/api/donor-requests")));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadApplications(); }, []);

  async function openApplication(id) {
    setSelected(null);
    setActionError("");
    setNotice("");
    setDetailLoading(true);
    try {
      const detail = await readResponse(await apiFetch(`/api/donor-requests/${id}`));
      setSelected(detail);
      setScreeningStatus(detail.screening_status === "failed" ? "failed" : "passed");
      setScreeningComments(detail.screening_comments || "");
      setDecision("approved");
      setDecisionComments(detail.decision_comments || "");
    } catch (detailError) {
      setActionError(detailError.message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function reloadSelected() {
    await loadApplications();
    if (selected) await openApplication(selected.id);
  }

  async function submitAction(path, body, message) {
    setSaving(true);
    setActionError("");
    setNotice("");
    try {
      await readResponse(await apiFetch(path, {
        method: path.endsWith("/forward") ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }));
      setNotice(message);
      await reloadSelected();
    } catch (submitError) {
      setActionError(submitError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800">Donor Applications</h2>
          <p className="mt-1 text-sm text-slate-500">Screen public donor requests and route passed applications to Admin.</p>
        </div>
        <button onClick={loadApplications} disabled={loading} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">{loading ? "Refreshing…" : "Refresh"}</button>
      </div>

      {error && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700"><p>{error}</p><button onClick={loadApplications} className="mt-2 font-bold underline">Try again</button></div>}
      {loading && <p className="py-8 text-center text-sm text-slate-500">Loading donor applications…</p>}
      {!loading && !error && applications.length === 0 && <div className="rounded-xl bg-slate-50 px-5 py-10 text-center"><p className="font-semibold text-slate-700">No donor applications yet</p><p className="mt-1 text-sm text-slate-500">New public requests will appear here.</p></div>}

      {!loading && !error && applications.length > 0 && <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Applicant</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">Blood group</th><th className="px-4 py-3">Submitted</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Details</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{applications.map((application) => <tr key={application.id} className="hover:bg-slate-50">
            <td className="px-4 py-3 font-semibold text-slate-800">{application.full_name}</td>
            <td className="px-4 py-3"><a className="block text-blue-700 hover:underline" href={`mailto:${application.email}`}>{application.email}</a><a className="mt-1 block text-slate-600 hover:underline" href={`tel:${application.phone}`}>{application.phone}</a></td>
            <td className="px-4 py-3">{application.blood_group || "Unknown"}</td>
            <td className="px-4 py-3 text-slate-600">{formatDate(application.created_at)}</td>
            <td className="px-4 py-3"><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">{application.status}</span></td>
            <td className="px-4 py-3"><button onClick={() => openApplication(application.id)} className="font-semibold text-red-700 hover:underline">Open</button></td>
          </tr>)}</tbody>
        </table>
      </div>}

      {detailLoading && <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4"><div className="rounded-xl bg-white px-6 py-5 text-sm font-medium shadow-xl">Loading application details…</div></div>}

      {selected && <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="application-dialog-title" className="my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
          <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
            <div><p className="text-xs font-bold uppercase tracking-wider text-red-700">Donor application</p><h3 id="application-dialog-title" className="mt-1 text-xl font-extrabold text-slate-800">{selected.full_name}</h3><p className="mt-1 break-all font-mono text-xs text-slate-500">{selected.id}</p></div>
            <button onClick={() => setSelected(null)} aria-label="Close application details" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">Close</button>
          </header>

          <div className="space-y-6 p-5 sm:p-7">
            {actionError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}
            {notice && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Detail label="Email" value={selected.email} /><Detail label="Phone" value={selected.phone} /><Detail label="Date of birth" value={selected.date_of_birth} /><Detail label="Gender" value={selected.gender} /><Detail label="Blood group" value={selected.blood_group || "Not provided"} /><Detail label="City" value={selected.city} /><Detail label="Address" value={selected.address} /><Detail label="Submitted" value={formatDate(selected.created_at)} /><Detail label="Previous donation history" value={selected.previous_donation_history === "yes" ? `Previously donated${selected.previous_donation_details ? `: ${selected.previous_donation_details}` : ""}` : "No previous donations"} /><Detail label="Consent" value={selected.consent ? "Screening and contact consent recorded" : "No consent recorded"} />
              <div className="sm:col-span-2"><Detail label="Relevant medical history" value={selected.medical_history} /></div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 sm:p-5">
              <h4 className="font-bold text-slate-800">Workflow status</h4>
              <p className="mt-2 text-sm text-slate-600">Application: <b>{selected.status}</b> · Staff screening: <b>{selected.screening_status || "pending"}</b> · Admin decision: <b>{selected.admin_decision || "pending"}</b></p>
              {selected.screened_at && <p className="mt-1 text-xs text-slate-500">Screened {formatDate(selected.screened_at)}</p>}
              {selected.screening_comments && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><b>Screening comments:</b><br />{selected.screening_comments}</p>}
              {selected.forwarded_to_admin_at && <p className="mt-2 text-xs text-slate-500">Forwarded to Admin {formatDate(selected.forwarded_to_admin_at)}</p>}
              {selected.decision_comments && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><b>Admin comments:</b><br />{selected.decision_comments}</p>}
            </div>

            {role === "staff" && !selected.forwarded_to_admin_at && selected.admin_decision === "pending" && <form className="space-y-4 rounded-xl border border-blue-100 bg-blue-50/40 p-4 sm:p-5" onSubmit={(event) => { event.preventDefault(); submitAction(`/api/donor-requests/${selected.id}/screening`, { screening_status: screeningStatus, screening_comments: screeningComments }, "Screening result saved."); }}>
              <div><h4 className="font-bold text-slate-800">Staff screening</h4><p className="mt-1 text-sm text-slate-600">Record the screening outcome and notes. Staff cannot make the final application decision.</p></div>
              <label className="block text-sm font-semibold">Result<select value={screeningStatus} onChange={(event) => setScreeningStatus(event.target.value)} required className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="passed">Passed</option><option value="failed">Failed</option></select></label>
              <label className="block text-sm font-semibold">Screening comments<textarea value={screeningComments} onChange={(event) => setScreeningComments(event.target.value)} required maxLength={5000} rows={4} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" placeholder="Record the screening findings and relevant notes" /></label>
              <div className="flex flex-wrap gap-3"><button type="submit" disabled={saving} className="rounded-lg bg-[#102b4c] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save screening"}</button>
                {selected.screening_status === "passed" && <button type="button" disabled={saving} onClick={() => submitAction(`/api/donor-requests/${selected.id}/forward`, {}, "Application forwarded to Admin.")} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Forward to Admin</button>}</div>
            </form>}

            {role === "admin" && selected.forwarded_to_admin_at && selected.admin_decision === "pending" && <form className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4 sm:p-5" onSubmit={(event) => { event.preventDefault(); submitAction(`/api/donor-requests/${selected.id}/decision`, { decision, decision_comments: decisionComments }, `Application ${decision}.`); }}>
              <div><h4 className="font-bold text-slate-800">Admin decision</h4><p className="mt-1 text-sm text-slate-600">This application passed staff screening and was forwarded for final review.</p></div>
              <label className="block text-sm font-semibold">Final decision<select value={decision} onChange={(event) => setDecision(event.target.value)} required className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5"><option value="approved">Approve application</option><option value="rejected">Reject application</option></select></label>
              <label className="block text-sm font-semibold">Admin comments <span className="font-normal text-slate-500">(optional)</span><textarea value={decisionComments} onChange={(event) => setDecisionComments(event.target.value)} maxLength={5000} rows={3} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5" /></label>
              <button type="submit" disabled={saving} className="rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save final decision"}</button>
            </form>}
          </div>
        </section>
      </div>}
    </section>
  );
}

function Detail({ label, value }) {
  return <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 break-words whitespace-pre-wrap text-sm text-slate-800">{value || "—"}</p></div>;
}

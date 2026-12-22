import { useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";

const initialForm = {
  full_name: "",
  phone: "",
  date_of_birth: "",
  gender: "",
  blood_group: "",
  city: "",
  address: "",
  medical_history: "",
  medical_history_items: [],
  medical_history_details: "",
  previous_donation_history: "",
  previous_donation_details: "",
  consent: false,
};

const inputClass = "mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-red-500 focus:ring-4 focus:ring-red-100";
const labelClass = "block text-sm font-semibold text-slate-700";

function FormField({ label, name, type = "text", value, onChange, required = true, ...props }) {
  return (
    <label className={labelClass} htmlFor={name}>
      {label}{required && <span className="ml-1 text-red-600" aria-hidden="true">*</span>}
      <input id={name} name={name} type={type} value={value} onChange={onChange} required={required} className={inputClass} {...props} />
    </label>
  );
}

export default function DonorRequest() {
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(null);

  function handleChange(event) {
    const { name, value, checked, type } = event.target;
    if (name === "medical_history_items") {
      setForm((current) => {
        const items = current.medical_history_items || [];
        const nextItems = value === "none"
          ? (checked ? ["none"] : [])
          : checked
            ? [...items.filter((item) => item !== "none"), value]
            : items.filter((item) => item !== value);
        return { ...current, medical_history_items: nextItems };
      });
      return;
    }
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const medicalHistoryLabels = {
      unwell: "Feeling unwell today or recent fever/illness",
      medication: "Currently taking medication, including antibiotics",
      procedure: "Recent surgery, dental procedure, or medical treatment",
      transfusion: "Recent blood transfusion",
      exposure: "Recent tattoo, piercing, acupuncture, or needle-stick",
      condition: "A current or previous medical condition relevant to donation",
      pregnancy: "Pregnancy, recent delivery, or breastfeeding (if applicable)",
      travel: "Recent travel to a malaria-risk area",
      other: "Other relevant health information",
      none: "None of the listed topics to report",
    };
    const selectedHistory = (form.medical_history_items || []).map((item) => medicalHistoryLabels[item]);
    const medicalHistory = [
      selectedHistory.join("; "),
      form.medical_history_details.trim() ? `Additional details: ${form.medical_history_details.trim()}` : "",
    ].filter(Boolean).join("\n");
    if (!medicalHistory) {
      setError("Select a relevant checkbox or choose ‘None of the above’.");
      return;
    }
    setSubmitting(true);

    try {
      const response = await apiFetch("/api/donor-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, medical_history: medicalHistory }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit your request.");
      setSubmitted(result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (submitError) {
      setError(submitError.message || "Could not submit your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/" className="flex items-center gap-3" aria-label="BloodLink home">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600 text-2xl font-bold text-white">+</span>
            <span className="text-xl font-extrabold tracking-tight text-[#102b4c]">Blood<span className="text-red-600">Link</span><span className="block text-[11px] font-medium text-slate-500">Blood Management System</span></span>
          </Link>
          <Link to="/login/donor" className="text-sm font-semibold text-[#102b4c] hover:text-red-600">Already a donor? Log in</Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-7 sm:py-12">
        {submitted ? (
          <section className="rounded-3xl border border-green-200 bg-white p-7 text-center shadow-sm sm:p-12" role="status" aria-live="polite">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl font-bold text-green-700">✓</span>
            <p className="mt-6 text-sm font-bold uppercase tracking-widest text-green-700">Request received</p>
            <h1 className="mt-2 text-3xl font-extrabold text-[#102b4c]">Thank you for stepping forward.</h1>
            <p className="mx-auto mt-4 max-w-xl leading-7 text-slate-600">Your donor application has been submitted for staff screening. This is an application only; it does not create a donor account or approve you to donate.</p>
            <div className="mx-auto mt-7 max-w-md rounded-2xl bg-slate-50 p-5 text-left">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Request ID</p>
              <p className="mt-1 break-all font-mono text-sm font-semibold text-[#102b4c]">{submitted.id}</p>
              <p className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">Status</p>
              <p className="mt-1 font-semibold text-amber-700">{submitted.status}</p>
            </div>
            <Link to="/" className="mt-8 inline-flex rounded-full bg-[#102b4c] px-6 py-3 text-sm font-bold text-white hover:bg-[#193d66]">Return to BloodLink</Link>
          </section>
        ) : (
          <>
            <div className="mb-7 text-center">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-red-600">Take the first step</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#102b4c] sm:text-4xl">Donor Request Form</h1>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">Share a few details so our team can review your application and contact you about screening. Submitting this form does not create an account or confirm eligibility.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
              <section>
                <h2 className="text-lg font-bold text-[#102b4c]">Contact and personal details</h2>
                <p className="mt-1 text-sm text-slate-500">Fields marked * are required.</p>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <FormField label="Full name" name="full_name" autoComplete="name" minLength={2} maxLength={120} value={form.full_name} onChange={handleChange} placeholder="Your full name" />
                  
                  <FormField label="Phone number" name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={30} value={form.phone} onChange={handleChange} placeholder="e.g. +92 300 1234567" />
                  <FormField label="Date of birth" name="date_of_birth" type="date" max={new Date().toISOString().slice(0, 10)} value={form.date_of_birth} onChange={handleChange} />
                  <label className={labelClass} htmlFor="gender">Gender<span className="ml-1 text-red-600" aria-hidden="true">*</span>
                    <select id="gender" name="gender" value={form.gender} onChange={handleChange} required className={inputClass}><option value="">Select an option</option><option value="female">Female</option><option value="male">Male</option><option value="non_binary">Non-binary</option><option value="prefer_not_to_say">Prefer not to say</option></select>
                  </label>
                  <label className={labelClass} htmlFor="blood_group">Blood group <span className="font-normal text-slate-500">(if known)</span>
                    <select id="blood_group" name="blood_group" value={form.blood_group} onChange={handleChange} className={inputClass}><option value="">I don’t know</option>{["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => <option key={group} value={group}>{group}</option>)}</select>
                  </label>
                  <FormField label="City" name="city" autoComplete="address-level2" maxLength={120} value={form.city} onChange={handleChange} placeholder="Your city" />
                  <label className={`${labelClass} sm:col-span-2`} htmlFor="address">Street address<span className="ml-1 text-red-600" aria-hidden="true">*</span>
                    <textarea id="address" name="address" autoComplete="street-address" value={form.address} onChange={handleChange} required minLength={5} maxLength={500} rows={3} placeholder="Street, neighborhood, and any useful directions" className={inputClass} />
                  </label>
                </div>
              </section>

              <section className="border-t border-slate-100 pt-6">
                <h2 className="text-lg font-bold text-[#102b4c]">Health and donation history</h2>
                <p className="mt-1 text-sm text-slate-500">This information helps staff prepare for a safe screening. Please enter “None” if you have nothing to report.</p>
                <div className="mt-5 space-y-5">
                  <fieldset>
                    <legend className={labelClass}>Medical history topics<span className="ml-1 text-red-600" aria-hidden="true">*</span></legend>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {[
                        ["unwell", "Feeling unwell today or recent fever/illness"],
                        ["medication", "Currently taking medication, including antibiotics"],
                        ["procedure", "Recent surgery, dental procedure, or medical treatment"],
                        ["transfusion", "Recent blood transfusion"],
                        ["exposure", "Recent tattoo, piercing, acupuncture, or needle-stick"],
                        ["condition", "A current or previous medical condition relevant to donation"],
                        ["pregnancy", "Pregnancy, recent delivery, or breastfeeding (if applicable)"],
                        ["travel", "Recent travel to a malaria-risk area"],
                        ["other", "Other relevant health information"],
                        ["none", "None of the above"],
                      ].map(([value, label]) => (
                        <label key={value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm leading-5 text-slate-700 hover:bg-slate-50">
                          <input type="checkbox" name="medical_history_items" value={value} checked={(form.medical_history_items || []).includes(value)} onChange={handleChange} className="mt-0.5 h-4 w-4 shrink-0 accent-red-600" />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <label className={labelClass} htmlFor="medical_history_details">Details for selected topics <span className="font-normal text-slate-500">(optional)</span>
                    <textarea id="medical_history_details" name="medical_history_details" value={form.medical_history_details} onChange={handleChange} maxLength={2500} rows={4} placeholder="Add dates or details you want the medical reviewer to know" className={inputClass} />
                  </label>
                  <label className={labelClass} htmlFor="previous_donation_history">Have you donated blood before?<span className="ml-1 text-red-600" aria-hidden="true">*</span>
                    <select id="previous_donation_history" name="previous_donation_history" value={form.previous_donation_history} onChange={handleChange} required className={inputClass}><option value="">Select an option</option><option value="no">No previous donations</option><option value="yes">Yes, I have donated before</option></select>
                  </label>
                  {form.previous_donation_history === "yes" && <label className={labelClass} htmlFor="previous_donation_details">Previous donation details <span className="font-normal text-slate-500">(optional)</span>
                    <textarea id="previous_donation_details" name="previous_donation_details" value={form.previous_donation_details} onChange={handleChange} maxLength={1500} rows={3} placeholder="Approximate date, location, or anything else you’d like to share" className={inputClass} />
                  </label>}
                </div>
              </section>

              <section className="border-t border-slate-100 pt-6">
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                  <input type="checkbox" name="consent" checked={form.consent} onChange={handleChange} required className="mt-1 h-4 w-4 shrink-0 accent-red-600" />
                  <span>I consent to BloodLink staff reviewing the information I provide for donor screening and contacting me about this application. I understand this request is pending screening and is not approval to donate.<span className="ml-1 text-red-600" aria-hidden="true">*</span></span>
                </label>
              </section>

              {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
              <div className="flex flex-col-reverse items-center justify-between gap-4 border-t border-slate-100 pt-6 sm:flex-row">
                <Link to="/" className="text-sm font-semibold text-slate-600 hover:text-[#102b4c]">Cancel and return home</Link>
                <button type="submit" disabled={submitting} className="w-full rounded-full bg-red-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60 sm:w-auto">{submitting ? "Submitting request…" : "Submit donor request"}</button>
              </div>
            </form>
            <p className="mx-auto mt-5 max-w-3xl text-center text-xs leading-5 text-slate-500">Please do not use this form for urgent medical care. Your details are sent to BloodLink for screening and follow-up.</p>
          </>
        )}
      </main>
    </div>
  );
}

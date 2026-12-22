

import { apiFetch } from "./lib/api";
import { Fragment, useState, useEffect } from "react";

function App() {
  const [requests, setRequests] = useState([]);
  const [hospitals, setHospitals] = useState([]);

  const [loading, setLoading] = useState(true);
  const [hospitalLoading, setHospitalLoading] = useState(false);
  const [error, setError] = useState("");
  const [hospitalError, setHospitalError] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);

  // Hospital autocomplete
  const [showHospitalSuggestions, setShowHospitalSuggestions] =
    useState(false);

  // Donor response and lab screening states
  const [expandedResponsesId, setExpandedResponsesId] = useState(null);
  const [responsesByRequest, setResponsesByRequest] = useState({});
  const [loadingResponsesId, setLoadingResponsesId] = useState(null);
  const [infectionForms, setInfectionForms] = useState({});

  const [formData, setFormData] = useState({
    patient: "",
    hospital: "",
    hospitalCity: "",
    bloodGroup: "A+",
    units: 1,
    urgency: "Normal",
    requiredDate: "",
    timeSlotsText: "",
  });

  const [selectedHospital, setSelectedHospital] = useState(null);

  // Filter hospital suggestions
  const filteredHospitals = hospitals.filter((hospital) =>
    hospital.name
      .toLowerCase()
      .includes(formData.hospital.toLowerCase().trim())
  );

  // Search requests and apply the selected status filter
  const filteredRequests = requests.filter((request) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      request.patient.toLowerCase().includes(searchText) ||
      request.hospital.toLowerCase().includes(searchText) ||
      request.bloodGroup.toLowerCase().includes(searchText);

    const matchesFilter = filter === "All" || request.status === filter;

    return matchesSearch && matchesFilter;
  });

  // Dashboard statistics
  const pendingCount = requests.filter(
    (request) => request.status === "Pending"
  ).length;

  const approvedCount = requests.filter(
    (request) => request.status === "Approved"
  ).length;

  const issuedCount = requests.filter(
    (request) => request.status === "Issued"
  ).length;

  // Update a request's status in Supabase
  async function updateStatus(id, newStatus) {
    try {
      const response = await apiFetch(`/api/blood-requests/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Failed to update request");
      }

      setRequests((previousRequests) =>
        previousRequests.map((request) =>
          request.id === id
            ? { ...request, status: result.status }
            : request
        )
      );

      if (newStatus === "Approved") {
        alert(
          `Request approved successfully!\n${result.notificationsCreated ?? 0} matching donors in ${result.hospitalCity} were notified.`
        );
      }
    } catch (error) {
      alert(error.message);
    }
  }

  // Load donor responses for a particular blood request
  async function toggleDonorResponses(requestId) {
    if (expandedResponsesId === requestId) {
      setExpandedResponsesId(null);
      return;
    }

    setExpandedResponsesId(requestId);

    if (responsesByRequest[requestId]) return;

    try {
      setLoadingResponsesId(requestId);

      const response = await apiFetch(
        `/api/blood-requests/${requestId}/donor-responses`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Could not load donor responses."
        );
      }

      setResponsesByRequest((current) => ({
        ...current,
        [requestId]: result,
      }));
    } catch (err) {
      alert(err.message);
      setExpandedResponsesId(null);
    } finally {
      setLoadingResponsesId(null);
    }
  }

  // Save blood-bank cross-match result
  async function saveCrossmatchResult(requestId, responseId, status) {
    try {
      const response = await apiFetch(
        `/api/donor-responses/${responseId}/crossmatch`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Could not save the cross-match result."
        );
      }

      setResponsesByRequest((current) => ({
        ...current,
        [requestId]: (current[requestId] || []).map((entry) =>
          entry.response_id === responseId
            ? {
                ...entry,
                crossmatch_status: result.crossmatch_status,
                crossmatch_tested_at: result.crossmatch_tested_at,
              }
            : entry
        ),
      }));

      alert("Cross-match result saved successfully.");
    } catch (err) {
      alert(err.message);
    }
  }

  // Save infection screening results
  async function saveInfectionScreening(requestId, entry) {
    const results =
      infectionForms[entry.response_id] ||
      entry.infection_screening ||
      {};

    const markers = [
      "hiv",
      "hepatitis_b",
      "hepatitis_c",
      "syphilis",
      "malaria",
    ];

    if (markers.some((marker) => !results[marker])) {
      alert(
        "Select a lab result for every screening marker before saving."
      );
      return;
    }

    try {
      const response = await apiFetch(
        `/api/donor-responses/${entry.response_id}/infection-screening`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ results }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Could not save infection screening."
        );
      }

      setResponsesByRequest((current) => ({
        ...current,
        [requestId]: (current[requestId] || []).map((item) =>
          item.response_id === entry.response_id
            ? {
                ...item,
                infection_screening: result.infection_screening,
                infection_screening_status:
                  result.infection_screening_status,
                infection_screened_at:
                  result.infection_screened_at,
              }
            : item
        ),
      }));

      alert("Infection screening results saved successfully.");
    } catch (err) {
      alert(err.message);
    }
  }

  // Update form values as the user types
  function handleInputChange(event) {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  }

  // Handle hospital typing separately
  function handleHospitalChange(event) {
    const value = event.target.value;

    setFormData((previousData) => ({
      ...previousData,
      hospital: value,
      hospitalCity: "",
    }));

    setSelectedHospital(null);
    setShowHospitalSuggestions(true);
  }

  // Select a hospital from suggestions
  function handleHospitalSelect(hospital) {
    setSelectedHospital(hospital);

    setFormData((previousData) => ({
      ...previousData,
      hospital: hospital.name,
      hospitalCity: hospital.city || "",
    }));

    setShowHospitalSuggestions(false);
  }

  // Check whether typed hospital matches an existing hospital
  function handleHospitalBlur() {
    setTimeout(() => {
      const matchingHospital = hospitals.find(
        (hospital) =>
          hospital.name.toLowerCase().trim() ===
          formData.hospital.toLowerCase().trim()
      );

      if (matchingHospital) {
        setSelectedHospital(matchingHospital);

        setFormData((previousData) => ({
          ...previousData,
          hospital: matchingHospital.name,
          hospitalCity: matchingHospital.city || "",
        }));
      }

      setShowHospitalSuggestions(false);
    }, 150);
  }

  // Submit a new blood request
  async function handleSubmit(event) {
    event.preventDefault();

    try {
      const cleanHospital = formData.hospital.trim();
      const cleanCity = formData.hospitalCity.trim();

      if (!cleanHospital) {
        alert("Please enter a hospital name.");
        return;
      }

      if (!cleanCity) {
        alert("Please provide the hospital city.");
        return;
      }

      const response = await apiFetch("/api/blood-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patient_name: formData.patient,
          hospital_name: cleanHospital,
          hospital_city: cleanCity,
          blood_group_name: formData.bloodGroup,
          units_required: Number(formData.units),
          urgency: formData.urgency,
          required_date: formData.requiredDate,
          time_slots: formData.timeSlotsText
            .split(/[,\n]/)
            .map((slot) => slot.trim())
            .filter(Boolean),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Failed to save blood request"
        );
      }

      setRequests((previousRequests) => [result, ...previousRequests]);

      setFormData({
        patient: "",
        hospital: "",
        hospitalCity: "",
        bloodGroup: "A+",
        units: 1,
        urgency: "Normal",
        requiredDate: "",
        timeSlotsText: "",
      });

      setSelectedHospital(null);
      setShowHospitalSuggestions(false);
      setShowForm(false);
      setFilter("All");
      setSearch("");

      alert("Blood request registered successfully!");
    } catch (error) {
      alert(error.message);
    }
  }

  // Fetch blood requests and hospital directory
  useEffect(() => {
    async function fetchRequests() {
      try {
        const response = await apiFetch("/api/blood-requests");

        if (!response.ok) {
          throw new Error("Failed to load blood requests");
        }

        const data = await response.json();
        setRequests(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    async function fetchHospitals() {
      try {
        setHospitalLoading(true);
        setHospitalError("");

        const response = await apiFetch("/api/hospitals");

        if (!response.ok) {
          const result = await response.json();
          throw new Error(
            result.error || "Failed to load hospitals"
          );
        }

        const data = await response.json();
        setHospitals(Array.isArray(data) ? data : []);
      } catch (err) {
        setHospitalError(err.message);
      } finally {
        setHospitalLoading(false);
      }
    }

    fetchRequests();
    fetchHospitals();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Page heading */}
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold">Blood Requests</h2>
            <p className="mt-1 text-slate-500">
              Manage patient requests, approvals, and blood issuing.
            </p>
          </div>

          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700"
          >
            + New Blood Request
          </button>
        </div>

        {/* New request form */}
        {showForm && (
          <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold">
                  Register Blood Request
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Enter the patient's and blood requirement details.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setShowHospitalSuggestions(false);
                }}
                className="rounded-lg px-3 py-2 text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {/* Patient name */}
                <div>
                  <label
                    htmlFor="patient"
                    className="mb-2 block text-sm font-medium"
                  >
                    Patient Name
                  </label>

                  <input
                    id="patient"
                    name="patient"
                    value={formData.patient}
                    onChange={handleInputChange}
                    placeholder="Enter patient name"
                    required
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  />
                </div>

                {/* Hospital name with autocomplete */}
                <div className="relative">
                  <label
                    htmlFor="hospital"
                    className="mb-2 block text-sm font-medium"
                  >
                    Hospital / Medical Center
                  </label>

                  <input
                    id="hospital"
                    name="hospital"
                    value={formData.hospital}
                    onChange={handleHospitalChange}
                    onFocus={() => setShowHospitalSuggestions(true)}
                    onBlur={handleHospitalBlur}
                    placeholder="Start typing hospital name"
                    autoComplete="off"
                    required
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  />

                  {showHospitalSuggestions &&
                    formData.hospital.trim() && (
                      <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                        {hospitalLoading && (
                          <p className="p-3 text-sm text-slate-500">
                            Loading hospitals...
                          </p>
                        )}

                        {!hospitalLoading &&
                          filteredHospitals.length > 0 &&
                          filteredHospitals.map((hospital) => (
                            <button
                              key={hospital.id}
                              type="button"
                              onMouseDown={(event) =>
                                event.preventDefault()
                              }
                              onClick={() =>
                                handleHospitalSelect(hospital)
                              }
                              className="block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-red-50"
                            >
                              <span className="block font-medium">
                                {hospital.name}
                              </span>

                              <span className="text-xs text-slate-500">
                                {hospital.city || "City not registered"}
                              </span>
                            </button>
                          ))}

                        {!hospitalLoading &&
                          filteredHospitals.length === 0 && (
                            <p className="p-3 text-sm text-slate-500">
                              New hospital. Enter its city below.
                            </p>
                          )}
                      </div>
                    )}

                  {hospitalError && (
                    <p className="mt-2 text-xs text-red-600">
                      {hospitalError}
                    </p>
                  )}
                </div>

                {/* Hospital city */}
                <div>
                  <label
                    htmlFor="hospitalCity"
                    className="mb-2 block text-sm font-medium"
                  >
                    Hospital City
                  </label>

                  <input
                    id="hospitalCity"
                    name="hospitalCity"
                    value={formData.hospitalCity}
                    onChange={handleInputChange}
                    placeholder="Enter hospital city"
                    required
                    readOnly={
                      Boolean(selectedHospital?.city) &&
                      selectedHospital.name === formData.hospital
                    }
                    className={`w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 ${
                      selectedHospital?.city &&
                      selectedHospital.name === formData.hospital
                        ? "bg-slate-100"
                        : "bg-white"
                    }`}
                  />

                  <p className="mt-1 text-xs text-slate-500">
                    {selectedHospital?.city &&
                    selectedHospital.name === formData.hospital
                      ? "Automatically filled from the hospital directory."
                      : "Enter the city where this hospital is located."}
                  </p>
                </div>

                {/* Blood group */}
                <div>
                  <label
                    htmlFor="bloodGroup"
                    className="mb-2 block text-sm font-medium"
                  >
                    Blood Group
                  </label>

                  <select
                    id="bloodGroup"
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleInputChange}
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  >
                    {[
                      "A+",
                      "A-",
                      "B+",
                      "B-",
                      "AB+",
                      "AB-",
                      "O+",
                      "O-",
                    ].map((group) => (
                      <option key={group} value={group}>
                        {group}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Units */}
                <div>
                  <label
                    htmlFor="units"
                    className="mb-2 block text-sm font-medium"
                  >
                    Units Required
                  </label>

                  <input
                    id="units"
                    name="units"
                    type="number"
                    min="1"
                    step="1"
                    value={formData.units}
                    onChange={handleInputChange}
                    required
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  />
                </div>

                {/* Urgency */}
                <div>
                  <label
                    htmlFor="urgency"
                    className="mb-2 block text-sm font-medium"
                  >
                    Urgency
                  </label>

                  <select
                    id="urgency"
                    name="urgency"
                    value={formData.urgency}
                    onChange={handleInputChange}
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  >
                    <option>Normal</option>
                    <option>Urgent</option>
                    <option>Emergency</option>
                  </select>
                </div>

                {/* Required date */}
                <div>
                  <label
                    htmlFor="requiredDate"
                    className="mb-2 block text-sm font-medium"
                  >
                    Required Date
                  </label>

                  <input
                    id="requiredDate"
                    name="requiredDate"
                    type="date"
                    min={new Date().toLocaleDateString("en-CA")}
                    value={formData.requiredDate}
                    onChange={handleInputChange}
                    required
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  />
                </div>

                {/* Recipient availability */}
                <div className="sm:col-span-2 lg:col-span-3">
                  <label
                    htmlFor="timeSlotsText"
                    className="mb-2 block text-sm font-medium"
                  >
                    Available Time Slots for Donors
                  </label>

                  <textarea
                    id="timeSlotsText"
                    name="timeSlotsText"
                    value={formData.timeSlotsText}
                    onChange={handleInputChange}
                    placeholder="For example: 9:00 AM - 11:00 AM, 2:00 PM - 4:00 PM"
                    rows={2}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                  />

                  <p className="mt-1 text-xs text-slate-500">
                    Separate multiple options with commas or new lines.
                    Donors will choose one when accepting.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 px-6 py-3 font-semibold text-white transition hover:bg-red-700"
                >
                  Submit Request
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setShowHospitalSuggestions(false);
                  }}
                  className="rounded-lg border border-slate-300 px-6 py-3 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Statistics */}
        <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Requests"
            value={requests.length}
            description="All registered requests"
          />

          <StatCard
            title="Pending"
            value={pendingCount}
            description="Awaiting review"
          />

          <StatCard
            title="Approved"
            value={approvedCount}
            description="Ready for issuing"
          />

          <StatCard
            title="Issued"
            value={issuedCount}
            description="Requests fulfilled"
          />
        </section>

        {/* Requests table */}
        {loading && <p className="p-4">Loading requests...</p>}
        {error && <p className="p-4 text-red-600">{error}</p>}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-lg font-bold">Request Records</h3>
              <p className="mt-1 text-sm text-slate-500">
                Search and manage blood requests.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                placeholder="Search patient, hospital, group..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-4 py-2 outline-none focus:border-red-500 sm:w-72"
              />

              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 outline-none focus:border-red-500"
              >
                <option>All</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Issued</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-225 text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">Patient</th>
                  <th className="px-5 py-4 font-semibold">Hospital</th>
                  <th className="px-5 py-4 font-semibold">Blood Group</th>
                  <th className="px-5 py-4 font-semibold">Units</th>
                  <th className="px-5 py-4 font-semibold">Urgency</th>
                  <th className="px-5 py-4 font-semibold">Required Date</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 font-semibold">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map((request) => (
                  <Fragment key={request.id}>
                    {/* Main request row */}
                    <tr className="transition hover:bg-slate-50">
                      <td className="px-5 py-4 font-semibold">
                        {request.patient}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {request.hospital}
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-md bg-red-50 px-3 py-1 font-bold text-red-700">
                          {request.bloodGroup}
                        </span>
                      </td>

                      <td className="px-5 py-4">{request.units}</td>

                      <td className="px-5 py-4">
                        <UrgencyBadge urgency={request.urgency} />
                      </td>

                      <td className="px-5 py-4">
                        {request.requiredDate || "—"}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge status={request.status} />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          {request.status === "Pending" && (
                            <button
                              onClick={() =>
                                updateStatus(request.id, "Approved")
                              }
                              className="rounded-md bg-blue-50 px-3 py-2 font-medium text-blue-700 hover:bg-blue-100"
                            >
                              Approve
                            </button>
                          )}

                          {request.status === "Approved" && (
                            <>
                              <button
                                onClick={() =>
                                  updateStatus(request.id, "Issued")
                                }
                                className="rounded-md bg-green-50 px-3 py-2 font-medium text-green-700 hover:bg-green-100"
                              >
                                Mark Issued
                              </button>

                              <button
                                onClick={() =>
                                  toggleDonorResponses(request.id)
                                }
                                className="rounded-md bg-slate-100 px-3 py-2 font-medium text-slate-700 hover:bg-slate-200"
                              >
                                {expandedResponsesId === request.id
                                  ? "Hide Donors"
                                  : "View Donors"}
                              </button>
                            </>
                          )}

                          {request.status === "Issued" && (
                            <span className="px-2 py-2 text-slate-400">
                              Completed
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Donor responses row */}
                    {expandedResponsesId === request.id && (
                      <tr className="bg-slate-50">
                        <td colSpan="8" className="px-5 py-4">
                          <h4 className="font-semibold text-slate-800">
                            Donor responses
                          </h4>

                          {loadingResponsesId === request.id ? (
                            <p className="mt-2 text-sm text-slate-500">
                              Loading responses…
                            </p>
                          ) : (
                            (responsesByRequest[request.id] || []).length ===
                            0
                          ) ? (
                            <p className="mt-2 text-sm text-slate-500">
                              No donors have responded yet.
                            </p>
                          ) : (
                            <div className="mt-3 grid gap-3 md:grid-cols-2">
                              {responsesByRequest[request.id].map(
                                (entry) => (
                                  <article
                                    key={entry.response_id}
                                    className="rounded-lg border border-slate-200 bg-white p-4"
                                  >
                                    <div className="flex items-center justify-between gap-3">
                                      <p className="font-semibold">
                                        {entry.donor?.name || "Donor"}
                                      </p>

                                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold capitalize">
                                        {entry.response_status}
                                      </span>
                                    </div>

                                    <p className="mt-2 text-sm text-slate-600">
                                      Group:{" "}
                                      {entry.donor?.blood_group || "Unknown"}{" "}
                                      · Area:{" "}
                                      {entry.donor?.city || "Not provided"}
                                    </p>

                                    {entry.response_status === "accepted" && (
                                      <>
                                        <p className="mt-1 text-sm text-slate-600">
                                          Available time:{" "}
                                          {entry.selected_time_slot ||
                                            "Not specified"}
                                        </p>

                                        <p className="mt-2 text-sm font-medium text-slate-700">
                                          Blood-bank cross-match:{" "}
                                          <span className="capitalize">
                                            {entry.crossmatch_status ||
                                              "pending"}
                                          </span>
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                          Record the result reported by the
                                          blood-bank lab after testing this
                                          donor unit against the recipient
                                          sample.
                                        </p>

                                        <div className="mt-3 flex flex-wrap gap-2">
                                          <button
                                            onClick={() =>
                                              saveCrossmatchResult(
                                                request.id,
                                                entry.response_id,
                                                "compatible"
                                              )
                                            }
                                            className="rounded-md bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                          >
                                            Record Compatible
                                          </button>

                                          <button
                                            onClick={() =>
                                              saveCrossmatchResult(
                                                request.id,
                                                entry.response_id,
                                                "incompatible"
                                              )
                                            }
                                            className="rounded-md bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                                          >
                                            Record Incompatible
                                          </button>
                                        </div>

                                        {/* Infection screening */}
                                        <div className="mt-4 border-t border-slate-100 pt-4">
                                          <p className="text-sm font-semibold text-slate-700">
                                            Donation infection screening:{" "}
                                            <span className="capitalize">
                                              {(
                                                entry.infection_screening_status ||
                                                "pending"
                                              ).replaceAll("_", " ")}
                                            </span>
                                          </p>

                                          <p className="mt-1 text-xs text-slate-500">
                                            Enter the blood-bank lab’s results
                                            for this donation. Any reactive or
                                            indeterminate result puts the unit
                                            on hold for the lab’s follow-up.
                                          </p>

                                          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                            {[
                                              ["hiv", "HIV"],
                                              [
                                                "hepatitis_b",
                                                "Hepatitis B (HBsAg)",
                                              ],
                                              [
                                                "hepatitis_c",
                                                "Hepatitis C",
                                              ],
                                              ["syphilis", "Syphilis"],
                                              ["malaria", "Malaria"],
                                            ].map(([marker, label]) => (
                                              <label
                                                key={marker}
                                                className="text-xs font-semibold text-slate-600"
                                              >
                                                {label}

                                                <select
                                                  value={
                                                    infectionForms[
                                                      entry.response_id
                                                    ]?.[marker] ||
                                                    entry.infection_screening?.[
                                                      marker
                                                    ] ||
                                                    ""
                                                  }
                                                  onChange={(event) =>
                                                    setInfectionForms(
                                                      (current) => ({
                                                        ...current,
                                                        [entry.response_id]: {
                                                          ...(
                                                            current[
                                                              entry.response_id
                                                            ] ||
                                                            entry.infection_screening ||
                                                            {}
                                                          ),
                                                          [marker]:
                                                            event.target.value,
                                                        },
                                                      })
                                                    )
                                                  }
                                                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-2 text-sm font-normal"
                                                >
                                                  <option value="">
                                                    Select lab result
                                                  </option>
                                                  <option value="non_reactive">
                                                    Non-reactive
                                                  </option>
                                                  <option value="reactive">
                                                    Reactive
                                                  </option>
                                                  <option value="indeterminate">
                                                    Indeterminate
                                                  </option>
                                                </select>
                                              </label>
                                            ))}
                                          </div>

                                          <button
                                            onClick={() =>
                                              saveInfectionScreening(
                                                request.id,
                                                entry
                                              )
                                            }
                                            className="mt-3 rounded-md bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                                          >
                                            Save Lab Screening
                                          </button>
                                        </div>
                                      </>
                                    )}

                                    {entry.donor?.phone && (
                                      <p className="mt-1 text-sm text-slate-600">
                                        Phone: {entry.donor.phone}
                                      </p>
                                    )}
                                  </article>
                                )
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}

                {filteredRequests.length === 0 && (
                  <tr>
                    <td
                      colSpan="8"
                      className="px-5 py-12 text-center text-slate-500"
                    >
                      No requests found. Try changing your search or filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-200 px-5 py-4 text-sm text-slate-500">
            Showing {filteredRequests.length} of {requests.length} requests
          </div>
        </section>
      </main>
    </div>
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

function StatusBadge({ status }) {
  const styles = {
    Pending: "bg-amber-50 text-amber-700",
    Approved: "bg-blue-50 text-blue-700",
    Issued: "bg-green-50 text-green-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        styles[status] || "bg-slate-100 text-slate-600"
      }`}
    >
      {status}
    </span>
  );
}

function UrgencyBadge({ urgency }) {
  const styles = {
    Normal: "bg-slate-100 text-slate-600",
    Urgent: "bg-orange-50 text-orange-700",
    Emergency: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        styles[urgency] || "bg-slate-100 text-slate-600"
      }`}
    >
      {urgency}
    </span>
  );
}

export default App;


import { StrictMode, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import "./index.css";

import App from "./App.jsx";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Layout from "./components/Layout.jsx";

import Transportation from "./pages/Transportation.jsx";

import Login, { LoginChooser } from "./pages/Login.jsx";
import RegisterDonor from "./pages/RegisterDonor.jsx";
// import ForgotPassword from "./pages/ForgotPassword.jsx";
// import ResetPassword from "./pages/ResetPassword.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Inventory from "./pages/Inventory.jsx";
import Reports from "./pages/Reports.jsx";
import Homepage from "./pages/Homepage.jsx";
import DonorRequest from "./pages/DonorRequest.jsx";
import Donors from "./pages/Donors.jsx";

import { apiFetch } from "./lib/api";

function formatRideStatus(status = "pending") {
  return status
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function DonorDashboard() {
  const { signOut } = useAuth();

  const [donor, setDonor] = useState(null);
  const [originalDonor, setOriginalDonor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [activePage, setActivePage] = useState("dashboard");
  const [showCertificate, setShowCertificate] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [currentLocation, setCurrentLocation] = useState("");
  const [selectedTimeSlot, setSelectedTimeSlot] = useState("");
  const [responding, setResponding] = useState(false);

  // Transportation states
  const [transportation, setTransportation] = useState([]);
  const [transportLoading, setTransportLoading] = useState(false);
  const [transportError, setTransportError] = useState("");

  useEffect(() => {
    loadDonor();
    loadNotifications();
  }, []);

  async function loadDonor() {
    try {
      setLoading(true);
      setError("");

      const response = await apiFetch("/api/donors/me");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || result.error || "Could not load donor details."
        );
      }

      const donorData = result.donor || result.data || result;

      setDonor(donorData);
      setOriginalDonor({ ...donorData });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadNotifications() {
    try {
      setNotificationsLoading(true);

      const response = await apiFetch("/api/donors/me/notifications");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Could not load notifications."
        );
      }

      const notificationList = Array.isArray(result)
        ? result
        : result.notifications || result.data || [];

      setNotifications(notificationList);
    } catch (err) {
      setError(err.message);
    } finally {
      setNotificationsLoading(false);
    }
  }

  const loadTransportation = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setTransportLoading(true);
      setTransportError("");

      const response = await apiFetch("/api/donors/me/transportation");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ||
          result.message ||
          "Could not load your transportation details."
        );
      }

      const records = Array.isArray(result)
        ? result
        : result.transportation || result.data || [];

      setTransportation(records);
    } catch (err) {
      setTransportError(err.message);
    } finally {
      if (!silent) setTransportLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activePage !== "transportation") return undefined;

    const refreshId = window.setInterval(() => {
      loadTransportation({ silent: true });
    }, 15000);

    return () => window.clearInterval(refreshId);
  }, [activePage, loadTransportation]);

  async function updateJourneyStatus(transportationId, status) {
    try {
      setTransportError("");

      const response = await apiFetch(
        `/api/donors/me/transportation/${transportationId}/status`,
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
          result.error || "Could not update your journey status."
        );
      }

      await loadTransportation();
    } catch (err) {
      setTransportError(err.message);
    }
  }

  async function respondToRequest(action, responseId) {
    try {
      setResponding(true);
      setError("");
      setSuccess("");

      if (!responseId) {
        throw new Error("Notification ID is missing. Please refresh.");
      }

      if (action === "accept" && !currentLocation.trim()) {
        setError("Please enter your current location.");
        return;
      }

      if (
        action === "accept" &&
        selectedRequest &&
        notifications.find((item) => item.response_id === responseId)
          ?.time_slots?.length > 0 &&
        !selectedTimeSlot
      ) {
        setError("Please select an available donation time.");
        return;
      }

      const response = await apiFetch(
        `/api/donors/me/notifications/${responseId}/${action}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            action === "accept"
              ? {
                  current_location: currentLocation.trim(),
                  selected_time_slot: selectedTimeSlot,
                }
              : {}
          ),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "Could not submit your response."
        );
      }

      setSuccess(
        action === "accept"
          ? "You have accepted this donation request!"
          : "You have declined this donation request."
      );

      setSelectedRequest(null);
      setCurrentLocation("");
      setSelectedTimeSlot("");

      await loadNotifications();
    } catch (err) {
      setError(err.message);
    } finally {
      setResponding(false);
    }
  }

  function handleChange(e) {
    const { name, value } = e.target;

    setDonor((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function saveProfile(e) {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const editableFields = [
        "full_name",
        "phone",
        "city",
        "date_of_birth",
        "permanent_address",
        "occupation",
      ];

      const updatedFields = {};

      editableFields.forEach((field) => {
        const currentValue = donor[field] ?? "";
        const originalValue = originalDonor[field] ?? "";

        if (currentValue !== originalValue) {
          updatedFields[field] = currentValue.trim() || null;
        }
      });

      if (Object.keys(updatedFields).length === 0) {
        setSuccess("No changes were made to your profile.");
        return;
      }

      const response = await apiFetch("/api/donors/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatedFields),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || result.error || "Could not save profile."
        );
      }

      setSuccess("Your profile has been updated successfully!");
      await loadDonor();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await signOut();
    window.location.href = "/login/donor";
  }

  const donations = donor?.donations || [];

  const filteredDonations = donations.filter((item) => {
    const query = search.toLowerCase();

    return (
      String(item.donation_date || "").toLowerCase().includes(query) ||
      String(item.quantity_units || "").toLowerCase().includes(query)
    );
  });

  const bloodGroup = donor?.blood_groups?.name || "Not available";

  const pendingNotifications = notifications.filter(
    (item) => item.response_status === "pending"
  );

  const acceptedNotifications = notifications.filter(
    (item) => item.response_status === "accepted"
  );

  const pendingCount = pendingNotifications.length;

  const navigation = [
    { id: "dashboard", icon: "⌂", label: "Dashboard" },
    { id: "notifications", icon: "♧", label: "Notifications" },
    { id: "transportation", icon: "🚗", label: "My Transportation" },
    { id: "profile", icon: "♡", label: "My Profile" },
    { id: "blood", icon: "✚", label: "Blood Details" },
    { id: "history", icon: "▤", label: "Donation History" },
  ];

  const inputClass =
    "mt-2 w-full rounded-xl border border-[#EBD5DD] bg-[#FFFBFC] px-4 py-3 font-normal text-[#713247] outline-none transition focus:border-[#A83F60] focus:ring-2 focus:ring-[#A83F60]/10";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EFF6FC]">
        <div className="text-center">
          <div className="text-4xl text-[#A83F60]">♡</div>
          <p className="mt-3 text-sm text-[#876B76]">
            Preparing your donor portal...
          </p>
        </div>
      </div>
    );
  }

  if (error && !donor) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF8FA] p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <div className="text-4xl text-[#A83F60]">♡</div>
          <h1 className="mt-3 text-2xl font-bold text-[#713247]">
            Donor Portal
          </h1>
          <p className="mt-3 text-sm text-red-600">{error}</p>

          <button
            onClick={loadDonor}
            className="mt-6 rounded-xl bg-[#A83F60] px-6 py-3 text-sm font-semibold text-white hover:bg-[#87324F]"
          >
            Try Again
          </button>

          <button
            onClick={handleLogout}
            className="ml-2 rounded-xl border border-[#EBD5DD] px-6 py-3 text-sm font-medium text-[#713247] hover:bg-[#FFF4F7]"
          >
            Log Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#EFF6FC] md:flex-row">
      {/* LEFT SIDEBAR */}
      <aside className="flex w-full flex-col border-r border-slate-200 bg-white md:min-h-screen md:w-64 md:shrink-0">
        <div className="border-b border-slate-200 px-6 py-7">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D71920] text-2xl font-bold text-white">
              ♥
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#142D4E]">
                BloodLink
              </h1>
              <p className="text-xs text-slate-500">Donor Community</p>
            </div>
          </div>
        </div>

        <div className="px-4 py-6">
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
            YOUR SPACE
          </p>

          <nav className="flex flex-wrap gap-2 md:flex-col">
            {navigation.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActivePage(item.id);
                  setError("");
                  setSuccess("");

                  if (item.id === "notifications") loadNotifications();
                  if (item.id === "transportation") loadTransportation();
                }}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                  activePage === item.id
                    ? "bg-[#D71920] text-white shadow-md shadow-red-900/10"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#142D4E]"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                <span>{item.label}</span>

                {item.id === "notifications" && pendingCount > 0 && (
                  <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-xs font-bold text-[#D71920]">
                    {pendingCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto hidden px-4 pb-6 md:block">
          <div className="rounded-2xl border border-slate-200 bg-[#F5F7FA] p-4">
            <div className="text-xl text-[#D71920]">♥</div>
            <p className="mt-2 text-sm font-semibold text-[#142D4E]">
              Your kindness matters.
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Every donor helps bring hope to someone who needs it.
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="mt-5 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#D71920]"
          >
            <span className="text-lg">↪</span>
            Log Out
          </button>
        </div>

        <div className="px-4 pb-4 md:hidden">
          <button
            onClick={handleLogout}
            className="rounded-xl px-4 py-2 text-sm font-medium text-[#D71920] hover:bg-slate-50"
          >
            Log Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1 px-5 py-7 md:px-10 md:py-9">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-500">
              BloodLink / Donor Portal
            </p>

            <h2 className="mt-2 text-2xl font-bold text-[#142D4E] md:text-3xl">
              {activePage === "dashboard" && "Dashboard"}
              {activePage === "notifications" && "Notifications"}
              {activePage === "transportation" && "My Transportation"}
              {activePage === "profile" && "My Profile"}
              {activePage === "blood" && "Blood Details"}
              {activePage === "history" && "Donation History"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Manage your donor information and stay connected with BloodLink.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF0F7] font-bold text-[#142D4E]">
              {donor?.full_name?.charAt(0)?.toUpperCase() || "D"}
            </div>

            <div>
              <p className="text-sm font-semibold text-[#142D4E]">
                {donor?.full_name || "Donor"}
              </p>
              <p className="text-xs text-slate-500">Donor Account</p>
            </div>
          </div>
        </header>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        {/* DASHBOARD PAGE */}
        {activePage === "dashboard" && (
          <div className="space-y-7">
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#142D4E] to-[#244B73] p-7 text-white shadow-sm md:p-9">
              <div className="relative z-10 max-w-xl">
                <p className="text-sm font-semibold tracking-wider text-red-200">
                  YOUR DONOR COMMUNITY
                </p>

                <h3 className="mt-3 text-2xl font-bold md:text-3xl">
                  Hello, {donor?.full_name?.split(" ")[0] || "Donor"}!
                </h3>

                <p className="mt-3 max-w-md text-sm leading-6 text-slate-200">
                  Every donation tells a story of hope. Thank you for being part
                  of BloodLink and helping make a difference in someone's life.
                </p>

                <button
                  onClick={() => setActivePage("profile")}
                  className="mt-6 rounded-xl bg-[#D71920] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#B51219]"
                >
                  View My Profile →
                </button>
              </div>

              <div className="pointer-events-none absolute -right-5 -top-12 text-[190px] font-light text-white/10">
                ♥
              </div>
            </section>

            <section>
              <div className="mb-4">
                <h3 className="text-lg font-bold text-[#142D4E]">
                  A quick look at your donor information.
                </h3>
                <p className="mt-1 text-sm text-[#987684]">
                  A quick look at your donor information.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                <div className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-[#987684]">
                      Blood Group
                    </p>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCEEF3] text-xl text-[#A83F60]">
                      ✚
                    </span>
                  </div>
                  <h4 className="mt-4 text-3xl font-bold text-[#A83F60]">
                    {bloodGroup}
                  </h4>
                  <p className="mt-1 text-xs text-[#A18490]">
                    Your registered blood type
                  </p>
                </div>

                <div className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-[#987684]">
                      Eligibility Status
                    </p>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCEEF3] text-xl text-[#A83F60]">
                      ✓
                    </span>
                  </div>
                  <h4
                    className={`mt-4 text-2xl font-bold ${
                      donor?.is_eligible === true
                        ? "text-emerald-600"
                        : donor?.is_eligible === false
                          ? "text-red-600"
                          : "text-[#987684]"
                    }`}
                  >
                    {donor?.is_eligible === true
                      ? "Eligible"
                      : donor?.is_eligible === false
                        ? "Not Eligible"
                        : "Not Available"}
                  </h4>
                  <p className="mt-1 text-xs text-[#A18490]">
                    Your recorded eligibility status
                  </p>
                </div>

                <div className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-[#987684]">
                      Total Donations
                    </p>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FCEEF3] text-xl text-[#A83F60]">
                      ♡
                    </span>
                  </div>
                  <h4 className="mt-4 text-3xl font-bold text-[#713247]">
                    {donations.length}
                  </h4>
                  <p className="mt-1 text-xs text-[#A18490]">
                    Recorded donation sessions
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-[#713247]">
                    Your Personal Information
                  </h3>
                  <p className="mt-1 text-sm text-[#987684]">
                    Review your registered donor details.
                  </p>
                </div>
                <button
                  onClick={() => setActivePage("profile")}
                  className="rounded-xl border border-[#EBCBD6] px-4 py-2 text-sm font-semibold text-[#A83F60] hover:bg-[#FFF4F7]"
                >
                  Edit Profile
                </button>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-xs text-[#A18490]">Full Name</p>
                  <p className="mt-1 font-semibold text-[#713247]">
                    {donor?.full_name || "Not available"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#A18490]">Phone</p>
                  <p className="mt-1 font-semibold text-[#713247]">
                    {donor?.phone || "Not provided"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#A18490]">City</p>
                  <p className="mt-1 font-semibold text-[#713247]">
                    {donor?.city || "Not provided"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#A18490]">Permanent Address</p>
                  <p className="mt-1 font-semibold text-[#713247]">
                    {donor?.permanent_address || "Not provided"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#A18490]">Occupation</p>
                  <p className="mt-1 font-semibold text-[#713247]">
                    {donor?.occupation || "Not provided"}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-[#713247]">
                    Recent Donations
                  </h3>
                  <p className="mt-1 text-sm text-[#987684]">
                    Your latest recorded donations.
                  </p>
                </div>
                <button
                  onClick={() => setActivePage("history")}
                  className="text-sm font-semibold text-[#A83F60] hover:underline"
                >
                  View All →
                </button>
              </div>

              {donations.length === 0 ? (
                <p className="mt-6 rounded-xl bg-[#FFF8FA] p-5 text-sm text-[#987684]">
                  No donation records have been added yet.
                </p>
              ) : (
                <div className="mt-5 space-y-3">
                  {donations.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FFF8FA] p-4"
                    >
                      <div>
                        <p className="font-semibold text-[#713247]">
                          Donation
                        </p>
                        <p className="mt-1 text-xs text-[#987684]">
                          {item.donation_date || "Date unavailable"}
                        </p>
                      </div>
                      <p className="font-semibold text-[#A83F60]">
                        {item.quantity_units ?? "—"} units
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* NOTIFICATIONS PAGE */}
        {activePage === "notifications" && (
          <section className="space-y-5">
            <div className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-[#713247]">
                    Donation Opportunities
                  </h3>
                  <p className="mt-1 text-sm text-[#987684]">
                    Blood requests that match your registered blood group.
                  </p>
                </div>

                <button
                  onClick={loadNotifications}
                  disabled={notificationsLoading}
                  className="rounded-xl border border-[#EBCBD6] px-4 py-2 text-sm font-semibold text-[#A83F60] hover:bg-[#FFF4F7] disabled:opacity-50"
                >
                  {notificationsLoading ? "Refreshing..." : "↻ Refresh"}
                </button>
              </div>

              <div className="mt-5 rounded-xl bg-[#FFF4F7] p-4">
                <p className="text-sm text-[#795563]">
                  You have{" "}
                  <strong className="text-[#A83F60]">{pendingCount}</strong>{" "}
                  pending donation{" "}
                  {pendingCount === 1 ? "opportunity" : "opportunities"}.
                </p>
              </div>
            </div>

            {/* ACCEPTED DONATIONS */}
            {acceptedNotifications.length > 0 && (
              <section className="space-y-4">
                <div>
                  <h3 className="text-xl font-bold text-[#713247]">
                    Accepted Donations
                  </h3>
                  <p className="mt-1 text-sm text-[#987684]">
                    Pickup and navigation details for your accepted requests.
                  </p>
                </div>

                {acceptedNotifications.map((item) => {
                  const pickupLocation = item.current_location || "";
                  const destination = [item.hospital, item.hospital_city]
                    .filter(Boolean)
                    .join(", ");

                  const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                    pickupLocation
                  )}&destination=${encodeURIComponent(destination)}`;

                  return (
                    <article
                      key={item.response_id}
                      className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                            Donation Accepted
                          </p>
                          <h3 className="mt-2 text-lg font-bold text-[#713247]">
                            {item.patient_name || "Patient"}
                          </h3>
                          <p className="mt-1 text-sm text-[#987684]">
                            {destination || "Hospital details unavailable"}
                          </p>
                        </div>

                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                          ACCEPTED
                        </span>
                      </div>

                      <div className="mt-5 grid gap-4 rounded-xl bg-[#FFF8FA] p-4 sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-[#A18490]">
                            Your Pickup Location
                          </p>
                          <p className="mt-1 font-semibold text-[#713247]">
                            {pickupLocation || "Location unavailable"}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-[#A18490]">
                            Hospital Destination
                          </p>
                          <p className="mt-1 font-semibold text-[#713247]">
                            {destination || "Not provided"}
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap gap-3">
                        <button
                          onClick={() =>
                            window.open(
                              mapsUrl,
                              "_blank",
                              "noopener,noreferrer"
                            )
                          }
                          disabled={!pickupLocation || !destination}
                          className="rounded-xl bg-[#A83F60] px-5 py-3 text-sm font-semibold text-white hover:bg-[#87324F] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          ↗ Get Directions
                        </button>

                        <button
                          onClick={() =>
                            window.open(
                              "https://indrive.com/",
                              "_blank",
                              "noopener,noreferrer"
                            )
                          }
                          className="rounded-xl border border-[#EBD5DD] px-5 py-3 text-sm font-semibold text-[#795563] hover:bg-[#FFF4F7]"
                        >
                          Book an inDrive Pickup
                        </button>
                      </div>

                      <p className="mt-3 text-xs leading-5 text-[#987684]">
                        The blood bank staff will share your arranged ride
                        details in the My Transportation section.
                      </p>
                    </article>
                  );
                })}
              </section>
            )}

            {/* PENDING DONATIONS */}
            {notificationsLoading ? (
              <div className="rounded-2xl border border-[#F0DDE4] bg-white p-10 text-center">
                <p className="text-sm text-[#987684]">
                  Loading your notifications...
                </p>
              </div>
            ) : pendingNotifications.length === 0 ? (
              <div className="rounded-2xl border border-[#F0DDE4] bg-white px-5 py-12 text-center shadow-sm">
                <div className="text-4xl text-[#C17A94]">♡</div>
                <h4 className="mt-3 font-semibold text-[#713247]">
                  No pending notifications
                </h4>
                <p className="mt-2 text-sm text-[#987684]">
                  New matching blood donation requests will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingNotifications.map((item) => {
                  const urgency = (item.urgency || "normal").toLowerCase();

                  const urgencyStyle =
                    urgency === "emergency" || urgency === "critical"
                      ? "bg-red-100 text-red-700"
                      : urgency === "urgent"
                        ? "bg-orange-100 text-orange-700"
                        : "bg-blue-100 text-blue-700";

                  return (
                    <article
                      key={item.response_id}
                      className="rounded-2xl border border-[#F0DDE4] bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-bold text-[#27364B]">
                            Blood Donation Request
                          </h3>

                          <p className="mt-1 text-sm text-gray-600">
                            Patient:{" "}
                            <span className="font-semibold text-gray-800">
                              {item.patient_name || "Not specified"}
                            </span>
                          </p>
                        </div>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${urgencyStyle}`}
                        >
                          {urgency}
                        </span>
                      </div>

                      <div className="mt-5 rounded-xl bg-[#FFF5F7] p-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                          Hospital / Medical Center
                        </p>

                        <p className="mt-1 font-semibold text-[#A83F60]">
                          {item.hospital || "Not specified"}
                        </p>
                      </div>

                      {/* REQUEST DETAILS */}
                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-xl bg-gray-50 p-4">
                          <p className="text-xs text-gray-500">Blood Group</p>
                          <p className="mt-1 text-lg font-bold text-[#A83F60]">
                            {item.blood_group ||
                              item.blood_groups?.name ||
                              bloodGroup}
                          </p>
                        </div>

                        <div className="rounded-xl bg-gray-50 p-4">
                          <p className="text-xs text-gray-500">
                            Units Required
                          </p>
                          <p className="mt-1 text-lg font-bold text-[#27364B]">
                            {item.units_required ?? "Not specified"}
                          </p>
                        </div>

                        <div className="rounded-xl bg-gray-50 p-4">
                          <p className="text-xs text-gray-500">Required Date</p>
                          <p className="mt-1 text-sm font-bold text-[#27364B]">
                            {item.required_date
                              ? new Date(
                                  item.required_date
                                ).toLocaleDateString()
                              : "Not specified"}
                          </p>
                        </div>
                      </div>

                      {/* ACCEPTANCE LOCATION AND TIME SLOT */}
                      <div className="mt-6 border-t border-[#F0DDE4] pt-5">
                        {selectedRequest === item.response_id ? (
                          <div className="space-y-3">
                            {Array.isArray(item.time_slots) &&
                              item.time_slots.length > 0 && (
                                <label className="block text-sm font-semibold text-[#795563]">
                                  Choose a donation time

                                  <select
                                    value={selectedTimeSlot}
                                    onChange={(e) =>
                                      setSelectedTimeSlot(e.target.value)
                                    }
                                    className={inputClass}
                                  >
                                    <option value="">
                                      Select an available time
                                    </option>

                                    {item.time_slots.map((slot, index) => (
                                      <option
                                        key={`${slot}-${index}`}
                                        value={slot}
                                      >
                                        {slot}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}

                            <label className="block text-sm font-semibold text-[#795563]">
                              Your Current Location

                              <input
                                type="text"
                                value={currentLocation}
                                onChange={(e) =>
                                  setCurrentLocation(e.target.value)
                                }
                                placeholder="Enter your pickup location"
                                className={inputClass}
                              />
                            </label>

                            <p className="text-xs text-[#987684]">
                              Provide your current location so the blood bank
                              staff can coordinate your transportation.
                            </p>

                            <div className="flex flex-wrap gap-3">
                              <button
                                onClick={() =>
                                  respondToRequest("accept", item.response_id)
                                }
                                disabled={
                                  responding ||
                                  (item.time_slots?.length > 0 &&
                                    !selectedTimeSlot)
                                }
                                className="rounded-xl bg-[#A83F60] px-5 py-3 text-sm font-semibold text-white hover:bg-[#87324F] disabled:opacity-50"
                              >
                                {responding
                                  ? "Submitting..."
                                  : "Confirm Acceptance"}
                              </button>

                              <button
                                onClick={() => {
                                  setSelectedRequest(null);
                                  setCurrentLocation("");
                                  setSelectedTimeSlot("");
                                  setError("");
                                }}
                                disabled={responding}
                                className="rounded-xl border border-[#EBD5DD] px-5 py-3 text-sm font-semibold text-[#795563] hover:bg-[#FFF4F7] disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-3">
                            <button
                              onClick={() => {
                                setSelectedRequest(item.response_id);
                                setCurrentLocation("");
                                setSelectedTimeSlot("");
                                setError("");
                              }}
                              className="flex-1 rounded-xl bg-[#A83F60] px-5 py-3 text-sm font-semibold text-white hover:bg-[#87324F]"
                            >
                              Accept Request
                            </button>

                            <button
                              onClick={() =>
                                respondToRequest("decline", item.response_id)
                              }
                              disabled={responding}
                              className="flex-1 rounded-xl border border-[#EBD5DD] px-5 py-3 text-sm font-semibold text-[#795563] hover:bg-[#FFF4F7] disabled:opacity-50"
                            >
                              {responding ? "Submitting..." : "Decline"}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* MY TRANSPORTATION PAGE */}
        {activePage === "transportation" && (
          <section className="space-y-5">
            <div className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-[#713247]">
                    My Transportation
                  </h3>
                  <p className="mt-1 text-sm text-[#987684]">
                    View your arranged inDrive ride and its latest status.
                  </p>
                </div>

                <button
                  onClick={loadTransportation}
                  disabled={transportLoading}
                  className="rounded-xl border border-[#EBCBD6] px-4 py-2 text-sm font-semibold text-[#A83F60] hover:bg-[#FFF4F7] disabled:opacity-50"
                >
                  {transportLoading ? "Refreshing..." : "↻ Refresh"}
                </button>
              </div>
            </div>

            {transportError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {transportError}
              </div>
            )}

            {transportLoading ? (
              <div className="rounded-2xl border border-[#F0DDE4] bg-white p-10 text-center">
                <p className="text-sm text-[#987684]">
                  Loading your transportation details...
                </p>
              </div>
            ) : transportation.length === 0 ? (
              <div className="rounded-2xl border border-[#F0DDE4] bg-white px-5 py-12 text-center shadow-sm">
                <div className="text-4xl">🚗</div>
                <h4 className="mt-3 font-semibold text-[#713247]">
                  No transportation details available yet
                </h4>
                <p className="mt-2 text-sm text-[#987684]">
                  Your ride link and status will appear here once the blood bank
                  staff arranges your transportation.
                </p>
              </div>
            ) : (
              transportation.map((record) => {
                const status = record.status || "pending";

                const statusClasses = {
                  pending: "bg-amber-50 text-amber-700",
                  arranged: "bg-blue-50 text-blue-700",
                  on_the_way: "bg-purple-50 text-purple-700",
                  completed: "bg-emerald-50 text-emerald-700",
                  cancelled: "bg-red-50 text-red-700",
                };

                return (
                  <article
                    key={record.id}
                    className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#A83F60]">
                          inDrive Transportation
                        </p>
                        <h3 className="mt-2 text-lg font-bold text-[#713247]">
                          Your Ride
                        </h3>
                      </div>

                      <span
                        className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                          statusClasses[status] ||
                          "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {formatRideStatus(status)}
                      </span>
                    </div>

                    {/* COMPLETED RIDE MESSAGE */}
                    {status === "completed" && (
                      <div
                        className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
                        role="status"
                        aria-live="polite"
                      >
                        <p className="text-sm font-semibold text-emerald-800">
                          Your inDrive ride is marked complete.
                        </p>
                        <p className="mt-1 text-sm text-emerald-700">
                          The blood bank has updated your transportation
                          status. Thank you for helping.
                        </p>
                      </div>
                    )}

                    {/* RIDE LINK */}
                    {record.ride_link ? (
                      <a
                        href={record.ride_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#A83F60] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#87324F]"
                      >
                        Open Your inDrive Ride Link ↗
                      </a>
                    ) : (
                      <div className="mt-6 rounded-xl bg-[#FFF4F7] p-4">
                        <p className="text-sm text-[#795563]">
                          Your inDrive ride link has not been added yet.
                        </p>
                      </div>
                    )}

                    {/* DONOR JOURNEY ACTIONS */}
                    {status === "arranged" && (
                      <button
                        onClick={() =>
                          updateJourneyStatus(record.id, "on_the_way")
                        }
                        className="mt-5 w-full rounded-xl bg-[#A83F60] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#87324F]"
                      >
                        🚗 I've Started My Journey
                      </button>
                    )}

                    {status === "on_the_way" && (
                      <button
                        onClick={() =>
                          updateJourneyStatus(record.id, "completed")
                        }
                        className="mt-5 w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                      >
                        ✓ I've Arrived
                      </button>
                    )}

                    {status === "completed" && (
                      <p className="mt-5 rounded-xl bg-emerald-50 p-4 text-center text-sm font-semibold text-emerald-700">
                        Your journey has been completed. Thank you for
                        donating! ❤️
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </section>
        )}

        {/* MY PROFILE PAGE */}
        {activePage === "profile" && (
          <section className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm md:p-8">
            <div className="mb-7">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FCEEF3] text-2xl text-[#A83F60]">
                ♡
              </div>
              <h3 className="mt-4 text-xl font-bold text-[#713247]">
                Personal Information
              </h3>
              <p className="mt-1 text-sm text-[#987684]">
                Update only the information you want to change. All fields are
                optional.
              </p>
            </div>

            <form onSubmit={saveProfile} className="space-y-5">
              <div className="grid gap-5 md:grid-cols-2">
                <label className="block text-sm font-semibold text-[#795563]">
                  Full Name
                  <input
                    name="full_name"
                    value={donor?.full_name || ""}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Enter your full name"
                  />
                </label>

                <label className="block text-sm font-semibold text-[#795563]">
                  Phone Number
                  <input
                    name="phone"
                    value={donor?.phone || ""}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Enter your phone number"
                  />
                </label>

                <label className="block text-sm font-semibold text-[#795563]">
                  City
                  <input
                    name="city"
                    value={donor?.city || ""}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Enter your city"
                  />
                </label>

                <label className="block text-sm font-semibold text-[#795563]">
                  Date of Birth
                  <input
                    type="date"
                    name="date_of_birth"
                    value={donor?.date_of_birth || ""}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </label>

                <label className="block text-sm font-semibold text-[#795563] md:col-span-2">
                  Permanent Address
                  <textarea
                    name="permanent_address"
                    value={donor?.permanent_address || ""}
                    onChange={handleChange}
                    rows={3}
                    className={inputClass}
                    placeholder="Enter your complete permanent address"
                  />
                </label>

                <label className="block text-sm font-semibold text-[#795563] md:col-span-2">
                  Occupation
                  <input
                    name="occupation"
                    value={donor?.occupation || ""}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="e.g. Student, Engineer"
                  />
                </label>
              </div>

              <div className="border-t border-[#F0DDE4] pt-5">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#A83F60] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#87324F] disabled:opacity-50"
                >
                  {saving ? "Saving Changes..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* BLOOD DETAILS PAGE */}
        {activePage === "blood" && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#F0DDE4] bg-white p-7 shadow-sm">
              <h3 className="text-xl font-bold text-[#713247]">
                Your Blood Information
              </h3>
              <p className="mt-1 text-sm text-[#987684]">
                Your registered blood group and donor eligibility.
              </p>

              <div className="mt-7 grid gap-5 sm:grid-cols-2">
                <div className="rounded-2xl bg-[#FFF3F6] p-6">
                  <p className="text-sm font-medium text-[#987684]">
                    Blood Group
                  </p>
                  <p className="mt-3 text-5xl font-bold text-[#A83F60]">
                    {bloodGroup}
                  </p>
                  <p className="mt-3 text-xs text-[#987684]">
                    Registered blood group
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FFF8FA] p-6">
                  <p className="text-sm font-medium text-[#987684]">
                    Eligibility Status
                  </p>
                  <p
                    className={`mt-3 text-2xl font-bold ${
                      donor?.is_eligible === true
                        ? "text-emerald-600"
                        : donor?.is_eligible === false
                          ? "text-red-600"
                          : "text-[#987684]"
                    }`}
                  >
                    {donor?.is_eligible === true
                      ? "Eligible"
                      : donor?.is_eligible === false
                        ? "Not Eligible"
                        : "Not Available"}
                  </p>
                  <p className="mt-3 text-xs text-[#987684]">
                    As recorded in the donor database
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-[#F0DDE4] p-5">
                <p className="text-sm font-semibold text-[#713247]">
                  Last Donation Date
                </p>
                <p className="mt-2 text-sm text-[#987684]">
                  {donor?.last_donation_date ||
                    "No previous donation date recorded."}
                </p>
              </div>
            </section>

            <p className="text-xs leading-5 text-[#987684]">
              Your blood group and eligibility information are managed through
              the donor management system. Contact the blood bank staff if
              these details need correction.
            </p>
          </div>
        )}

        {/* DONATION HISTORY PAGE */}
        {activePage === "history" && (
          <section className="rounded-2xl border border-[#F0DDE4] bg-white p-6 shadow-sm md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-[#713247]">
                  Your Donation History
                </h3>
                <p className="mt-1 text-sm text-[#987684]">
                  View and search your recorded donations.
                </p>
              </div>

              <div className="rounded-xl bg-[#FCEEF3] px-4 py-2">
                <p className="text-xs text-[#987684]">Total Donations</p>
                <p className="text-xl font-bold text-[#A83F60]">
                  {donations.length}
                </p>
              </div>
            </div>

            {donations.length > 0 && (
              <div
                className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-white p-5"
                role="status"
              >
                <div className="flex items-center gap-4">
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-[#A83F60] text-2xl text-white"
                    aria-hidden="true"
                  >
                    ♥
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#A83F60]">
                      BloodLink appreciation
                    </p>
                    <p className="mt-1 font-bold text-[#713247]">
                      Thank you for your voluntary donation.
                    </p>
                    <p className="mt-1 text-sm text-[#987684]">
                      Your donor record has {donations.length}{" "}
                      {donations.length === 1 ? "donation" : "donations"}{" "}
                      recorded. We appreciate your contribution.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCertificate(true)}
                  className="rounded-xl border border-[#A83F60] px-4 py-2.5 text-sm font-semibold text-[#A83F60] hover:bg-[#FFF4F7]"
                >
                  View Appreciation Certificate
                </button>
              </div>
            )}

            {showCertificate && donations.length > 0 && (
              <div className="donor-appreciation-certificate mt-6 rounded-3xl border-4 border-double border-[#A83F60] bg-white p-8 text-center shadow-sm sm:p-12">
                <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#A83F60]">
                  BloodLink
                </p>
                <h4 className="mt-8 text-3xl font-extrabold text-[#102b4c] sm:text-4xl">
                  Certificate of Appreciation
                </h4>
                <p className="mt-7 text-sm text-slate-500">
                  Presented with gratitude to
                </p>
                <p className="mt-2 text-2xl font-bold text-[#A83F60]">
                  {donor?.full_name || "Blood donor"}
                </p>
                <p className="mx-auto mt-5 max-w-xl leading-7 text-[#294361]">
                  In recognition of your voluntary contribution to the
                  community. Your generosity helps support patients in need.
                </p>
                <p className="mt-5 text-sm text-slate-500">
                  {donations.length}{" "}
                  {donations.length === 1 ? "donation" : "donations"} recorded
                  in BloodLink
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  This certificate is a token of appreciation and has no
                  monetary value.
                </p>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="print:hidden mt-8 rounded-xl bg-[#A83F60] px-5 py-3 text-sm font-semibold text-white hover:bg-[#87324F]"
                >
                  Print / Save as PDF
                </button>

                <button
                  type="button"
                  onClick={() => setShowCertificate(false)}
                  className="print:hidden ml-3 mt-8 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            )}

            <div className="relative mt-7">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-[#A18490]">
                ⌕
              </span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by donation date or quantity..."
                className="w-full rounded-xl border border-[#EBD5DD] bg-[#FFFBFC] py-3 pl-11 pr-4 text-sm text-[#713247] outline-none transition focus:border-[#A83F60] focus:ring-2 focus:ring-[#A83F60]/10"
              />
            </div>

            {filteredDonations.length === 0 ? (
              <div className="mt-7 rounded-2xl bg-[#FFF8FA] px-5 py-12 text-center">
                <div className="text-4xl text-[#C17A94]">♡</div>
                <h4 className="mt-3 font-semibold text-[#713247]">
                  {donations.length === 0
                    ? "No donations yet"
                    : "No matching donations"}
                </h4>
                <p className="mt-2 text-sm text-[#987684]">
                  {donations.length === 0
                    ? "Your donation records will appear here once they are added."
                    : "Try searching with another date or quantity."}
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {filteredDonations.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#F0DDE4] p-5 transition hover:bg-[#FFF8FA]"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FCEEF3] text-xl text-[#A83F60]">
                        ♡
                      </div>
                      <div>
                        <p className="font-semibold text-[#713247]">
                          Blood Donation
                        </p>
                        <p className="mt-1 text-xs text-[#987684]">
                          {item.donation_date || "Date unavailable"}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="font-bold text-[#A83F60]">
                        {item.quantity_units ?? "—"} units
                      </p>
                      <p className="mt-1 text-xs text-[#987684]">
                        Recorded quantity
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <footer className="mt-10 border-t border-[#F0DDE4] pt-5 text-center">
          <p className="text-xs text-[#A18490]">
            BloodLink · Together, we make a difference ♡
          </p>
        </footer>
      </main>
    </div>
  );
}

// APPLICATION ROUTES
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Homepage />} />

          <Route path="/login" element={<LoginChooser />} />
          <Route path="/login/donor" element={<Login audience="donor" />} />
          <Route path="/login/staff" element={<Login audience="staff" />} />
          <Route path="/register" element={<RegisterDonor />} />
          {/* <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} /> */}

          {/* Admin and Staff Routes */}
          <Route element={<ProtectedRoute roles={["admin", "staff"]} />}>
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/requests" element={<App />} />
              <Route path="/donors" element={<Donors />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/transportation" element={<Transportation />} />
              <Route path="/reports" element={<Reports />} />
            </Route>
          </Route>

          {/* Donor Route */}
          <Route element={<ProtectedRoute roles={["donor"]} />}>
            <Route path="/donor-request" element={<DonorRequest />} />
            <Route
              path="/donor/dashboard"
              element={<DonorDashboard />}
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);

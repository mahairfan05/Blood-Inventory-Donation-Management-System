
const express = require("express");
const cors = require("cors");
const { randomUUID } = require("crypto");
require("dotenv").config();

const { supabase, createPublicSupabase, createUserSupabase } = require("./supabase");
const { requireAuth, requireRole } = require("./middleware/auth");
const { validateDonorRequest } = require("./donorRequestValidation");

const app = express();

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "BloodLink Backend is running!",
    port: 5000
  });
});

const PORT = process.env.PORT || 5000;

// Validate UUID
function isValidUUID(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

app.use(cors());
app.use(express.json());

app.use("/api/blood-requests", requireAuth, requireRole("admin", "staff"));
app.use("/api/inventory", requireAuth, requireRole("admin", "staff"));
app.use("/api/donors", requireAuth);
app.use("/api/transportation", requireAuth, requireRole("admin", "staff"));

// Login role verification uses the role stored in profiles, never user metadata.
app.post("/api/auth/verify-role", requireAuth, (req, res) => {
  const { audience } = req.body || {};
  const allowed = audience === "donor"
    ? req.user.role === "donor"
    : audience === "staff" && ["staff", "admin"].includes(req.user.role);

  if (!allowed) {
    return res.status(403).json({
      error: audience === "donor"
        ? "This account is not registered as a donor. Use Staff / Admin Login if appropriate."
        : "This account is not registered as staff or admin. Use Donor Login if appropriate.",
    });
  }
  return res.json({ role: req.user.role });
});

// MOBILE APP - DONOR ONLY AUTHENTICATION
app.post("/api/mobile/auth/verify-donor", requireAuth, (req, res) => {
  if (req.user.role !== "donor") {
    return res.status(403).json({
      error: "This mobile application is exclusively for registered donors."
    });
  }

  return res.json({
    success: true,
    role: "donor"
  });
});

// PUBLIC DONOR APPLICATION (does not create an Auth user or donor profile)
// DONOR APPLICATION - VERIFIED DONOR ACCOUNT REQUIRED
app.post(
  "/api/donor-requests",
  requireAuth,
  requireRole("donor"),
  async (req, res) => {
    try {
      // Verify that the user's email is confirmed
      const { data: authData, error: authError } =
        await supabase.auth.admin.getUserById(req.user.id);

      if (authError || !authData?.user) {
        return res.status(401).json({
          error: "Unable to verify your account."
        });
      }

      if (!authData.user.email_confirmed_at) {
        return res.status(403).json({
          error: "Please verify your email before submitting your application."
        });
      }

      // The form has no email field: validate using the verified account email.
      const { errors, data: application } =
        validateDonorRequest({ ...req.body, email: authData.user.email });

      if (errors.length) {
        return res.status(400).json({
          error: errors[0],
          details: errors
        });
      }

      // Use the verified account email, not a client-supplied email
      application.email = authData.user.email;

      const { data, error } = await supabase
        .from("donor_requests")
        .insert({
          ...application,
          auth_user_id: req.user.id,
          status: "Pending Staff Screening"
        })
        .select("id, status")
        .single();

      if (error) throw error;

      return res.status(201).json({
        message: "Application submitted successfully.",
        id: data.id,
        status: data.status
      });

    } catch (error) {
      console.error("Donor application error:", error.message);

      return res.status(500).json({
        error: "Unable to submit your application."
      });
    }
  }
);

// Staff and administrators can review applications; applicants and donors cannot.
app.get("/api/donor-requests", requireAuth, requireRole("staff", "admin"), async (req, res) => {
  try {
    const { data, error } = await createUserSupabase(req.accessToken)
      .from("donor_requests")
      .select("id, full_name, email, phone, blood_group, created_at, status, screening_status, screening_comments, forwarded_to_admin_at, admin_decision")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return res.json(data || []);
  } catch (error) {
    console.error("Donor application list error:", error.message);
    return res.status(500).json({ error: "Unable to load donor applications." });
  }
});

app.get("/api/donor-requests/:id", requireAuth, requireRole("staff", "admin"), async (req, res) => {
  try {
    if (!isValidUUID(req.params.id)) return res.status(400).json({ error: "Invalid application ID." });
    const { data, error } = await createUserSupabase(req.accessToken)
      .from("donor_requests")
      .select("*")
      .eq("id", req.params.id)
      .single();
    if (error?.code === "PGRST116") return res.status(404).json({ error: "Donor application not found." });
    if (error) throw error;
    return res.json(data);
  } catch (error) {
    console.error("Donor application detail error:", error.message);
    return res.status(500).json({ error: "Unable to load this application." });
  }
});

// Only staff can record screening. This is not an approval or rejection action.
app.patch("/api/donor-requests/:id/screening", requireAuth, requireRole("staff"), async (req, res) => {
  try {
    const { id } = req.params;
    const screening_status = req.body?.screening_status;
    const screening_comments = typeof req.body?.screening_comments === "string"
      ? req.body.screening_comments.trim()
      : "";
    if (!isValidUUID(id)) return res.status(400).json({ error: "Invalid application ID." });
    if (!["passed", "failed"].includes(screening_status)) {
      return res.status(400).json({ error: "Screening must be marked passed or failed." });
    }
    if (!screening_comments || screening_comments.length > 5000) {
      return res.status(400).json({ error: "Enter screening comments (up to 5000 characters)." });
    }

    const { data: current, error: currentError } = await createUserSupabase(req.accessToken)
      .from("donor_requests")
      .select("id, forwarded_to_admin_at, admin_decision")
      .eq("id", id)
      .maybeSingle();
    if (currentError) throw currentError;
    if (!current) return res.status(404).json({ error: "Donor application not found." });
    if (current.forwarded_to_admin_at || current.admin_decision !== "pending") {
      return res.status(409).json({ error: "Screening cannot be changed after forwarding to Admin." });
    }

    const { data, error } = await createUserSupabase(req.accessToken)
      .from("donor_requests")
      .update({
        screening_status,
        screening_comments,
        screened_by: req.user.id,
        screened_at: new Date().toISOString(),
        status: screening_status === "passed" ? "Staff Screening Passed" : "Staff Screening Failed",
      })
      .eq("id", id)
      .is("forwarded_to_admin_at", null)
      .select("id, status, screening_status, screening_comments, screened_by, screened_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(409).json({ error: "This application has already been forwarded." });
    return res.json(data);
  } catch (error) {
    console.error("Donor screening update error:", error.message);
    return res.status(500).json({ error: "Unable to save screening results." });
  }
});

// Forwarding is a distinct step and is allowed only after a passed screening.
app.post("/api/donor-requests/:id/forward", requireAuth, requireRole("staff"), async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidUUID(id)) return res.status(400).json({ error: "Invalid application ID." });
    const forwarded_at = new Date().toISOString();
    const { data, error } = await createUserSupabase(req.accessToken)
      .from("donor_requests")
      .update({ forwarded_to_admin_at: forwarded_at, forwarded_by: req.user.id, status: "Pending Admin Decision" })
      .eq("id", id)
      .eq("screening_status", "passed")
      .eq("admin_decision", "pending")
      .is("forwarded_to_admin_at", null)
      .select("id, status, screening_status, forwarded_to_admin_at, admin_decision")
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(409).json({ error: "Only a passed, unforwarded application can be forwarded to Admin." });
    return res.json(data);
  } catch (error) {
    console.error("Donor application forwarding error:", error.message);
    return res.status(500).json({ error: "Unable to forward this application." });
  }
});

// Creates the donors row (linked by profile_id) for a donor whose application was approved.
// Safe to call many times: it does nothing if the donor record already exists.
async function ensureDonorRecord(authUserId) {
  const { data: existing, error: existingError } = await supabase
    .from("donors")
    .select("id")
    .eq("profile_id", authUserId)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existing) return { created: false };

  const { data: request, error: requestError } = await supabase
    .from("donor_requests")
    .select("full_name, phone, city, date_of_birth, blood_group")
    .eq("auth_user_id", authUserId)
    .eq("admin_decision", "approved")
    .order("decided_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (requestError) throw requestError;
  if (!request) return { created: false, reason: "no_approved_application" };
  if (!request.blood_group) return { created: false, reason: "application_has_no_blood_group" };

  const { data: group, error: groupError } = await supabase
    .from("blood_groups")
    .select("id")
    .eq("name", request.blood_group)
    .maybeSingle();
  if (groupError) throw groupError;
  if (!group) return { created: false, reason: "blood_group_not_found" };

  const { error: insertError } = await supabase.from("donors").insert({
    profile_id: authUserId,
    full_name: request.full_name,
    phone: request.phone,
    city: request.city,
    date_of_birth: request.date_of_birth,
    blood_group_id: group.id,
    is_eligible: true,
  });
  if (insertError) throw insertError;
  return { created: true };
}

// Only Admin can make the final approve/reject decision.
app.patch("/api/donor-requests/:id/decision", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const { id } = req.params;
    const decision = req.body?.decision;
    const decision_comments = typeof req.body?.decision_comments === "string"
      ? req.body.decision_comments.trim()
      : "";
    if (!isValidUUID(id)) return res.status(400).json({ error: "Invalid application ID." });
    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({ error: "Final decision must be approved or rejected." });
    }
    if (decision_comments.length > 5000) return res.status(400).json({ error: "Decision comments must be 5000 characters or fewer." });

    const { data, error } = await createUserSupabase(req.accessToken)
      .from("donor_requests")
      .update({
        admin_decision: decision,
        decision_comments: decision_comments || null,
        decided_by: req.user.id,
        decided_at: new Date().toISOString(),
        status: decision === "approved" ? "Approved" : "Rejected",
      })
      .eq("id", id)
      .eq("screening_status", "passed")
      .eq("admin_decision", "pending")
      .not("forwarded_to_admin_at", "is", null)
      .select("id, status, admin_decision, decision_comments, decided_by, decided_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(409).json({ error: "Only an application forwarded after passing staff screening can receive a final decision." });

    // On approval, give the applicant a donor record so the Donor Portal works for them.
    let donorSetup = { created: false };
    if (decision === "approved") {
      try {
        const { data: requestRow } = await supabase
          .from("donor_requests")
          .select("auth_user_id")
          .eq("id", id)
          .maybeSingle();
        if (requestRow?.auth_user_id) {
          donorSetup = await ensureDonorRecord(requestRow.auth_user_id);
        }
      } catch (setupError) {
        console.error("Donor record creation error:", setupError.message);
        donorSetup = { created: false, reason: "error" };
      }
    }
    return res.json({ ...data, donor_record_created: donorSetup.created, donor_record_note: donorSetup.reason || null });
  } catch (error) {
    console.error("Donor application decision error:", error.message);
    return res.status(500).json({ error: "Unable to save the final decision." });
  }
});

// ===============================
// PUBLIC DONOR REGISTRATION
// ===============================


// ===============================
// HOME
// ===============================


// GET: Fetch logged-in donor's own profile and donation history
app.get("/api/donors/me", requireAuth, requireRole("donor"), async (req, res) => {
  try {
    try {
      await ensureDonorRecord(req.user.id);
    } catch (setupError) {
      console.error("Donor record setup error:", setupError.message);
    }

    const { data, error } = await supabase
      .from("donors")
      .select(`
        id,
        full_name,
        phone,
        city,
        permanent_address,
        occupation,
        date_of_birth,
        blood_group_id,
        is_eligible,
        last_donation_date,
        blood_groups ( name ),
        donations (
          id,
          donation_date,
          quantity_units
        )
      `)
      .eq("profile_id", req.user.id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return res.status(404).json({
          error: "No donor record found for this account."
        });
      }
      throw error;
    }

    res.json({
      ...data,
      blood_group: data.blood_groups?.name || "Unknown",
      donations: data.donations || []
    });

  } catch (error) {
    console.error("Donor portal fetch error:", error.message);
    res.status(500).json({ error: error.message });
  }
});


// PUT: Update logged-in donor's own profile details
app.put("/api/donors/me", requireAuth, requireRole("donor"), async (req, res) => {
  try {
    const {
      full_name,
      phone,
      city,
      permanent_address,
      occupation,
      date_of_birth
    } = req.body;

    const updates = {};

    // Full Name
    if (full_name !== undefined) {
      if (typeof full_name !== "string" || !full_name.trim()) {
        return res.status(400).json({
          error: "Name cannot be empty."
        });
      }

      updates.full_name = full_name.trim();
    }

    // Optional editable fields
    const optionalFields = [
      "phone",
      "city",
      "permanent_address",
      "occupation"
    ];

    for (const field of optionalFields) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== "string") {
          return res.status(400).json({
            error: `${field} must be a text value.`
          });
        }

        updates[field] = req.body[field].trim() || null;
      }
    }

    // Date of birth
    if (date_of_birth !== undefined) {
      updates.date_of_birth = date_of_birth || null;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: "No valid profile details provided."
      });
    }

    // Update donor's own record only
    const { data, error } = await supabase
      .from("donors")
      .update(updates)
      .eq("profile_id", req.user.id)
      .select(`
        id,
        full_name,
        phone,
        city,
        permanent_address,
        occupation,
        date_of_birth,
        blood_group_id,
        is_eligible,
        last_donation_date,
        blood_groups ( name )
      `)
      .single();

    if (error) throw error;

    // Keep the name in the profiles table synchronized
    if (updates.full_name !== undefined) {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ full_name: updates.full_name })
        .eq("id", req.user.id);

      if (profileError) {
        console.error("Profile name synchronization error:", profileError.message);

        return res.status(500).json({
          error: "Donor details were updated, but the account name could not be synchronized. Please try again."
        });
      }
    }

    res.json({
      message: "Your profile was updated successfully.",
      donor: {
        ...data,
        blood_group: data.blood_groups?.name || "Unknown"
      }
    });

  } catch (error) {
    console.error("Donor profile update error:", error.message);
    res.status(500).json({ error: error.message });
  }
});


// ===============================
// DONOR MANAGEMENT (STAFF/ADMIN)
// ===============================

// GET: Fetch all donors
app.get("/api/donors", requireRole("admin", "staff"), async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("donors")
      .select(`
        id,
        full_name,
        phone,
        city,
        date_of_birth,
        blood_group_id,
        is_eligible,
        last_donation_date,
        created_at,
        blood_groups ( name )
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const donors = data.map((donor) => ({
      ...donor,
      blood_group: donor.blood_groups?.name || "Unknown"
    }));

    res.status(200).json(donors);
  } catch (error) {
    console.error("Failed to fetch donors:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// POST: Register a new donor (staff/admin registration)
app.post("/api/donors", requireRole("admin", "staff"), async (req, res) => {
  try {
    const {
      full_name,
      phone,
      city,
      date_of_birth,
      blood_group_id
    } = req.body;

    if (
      !full_name?.trim() ||
      !Number.isInteger(Number(blood_group_id)) ||
      Number(blood_group_id) < 1
    ) {
      return res.status(400).json({
        error: "Please provide a valid name and blood group."
      });
    }

    const { data, error } = await supabase
      .from("donors")
      .insert({
        full_name: full_name.trim(),
        phone: phone || null,
        city: city || null,
        date_of_birth: date_of_birth || null,
        blood_group_id: Number(blood_group_id)
      })
      .select(`
        id,
        full_name,
        phone,
        city,
        date_of_birth,
        blood_group_id,
        is_eligible,
        last_donation_date,
        created_at,
        blood_groups ( name )
      `)
      .single();

    if (error) throw error;

    res.status(201).json({
      message: "Donor registered successfully.",
      donor: data
    });
  } catch (error) {
    console.error("Donor registration error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// Record a donation confirmed by blood-bank staff for an existing donor.
app.post("/api/donors/:id/donations", requireRole("admin", "staff"), async (req, res) => {
  try {
    const { id } = req.params;
    const { donation_date, quantity_units } = req.body || {};
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const parsedDate = typeof donation_date === "string" && datePattern.test(donation_date)
      ? new Date(`${donation_date}T00:00:00.000Z`)
      : null;
    const validDate = parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === donation_date;
    const today = new Date().toISOString().slice(0, 10);

    if (!isValidUUID(id)) return res.status(400).json({ error: "Invalid donor ID." });
    if (!validDate || donation_date > today) return res.status(400).json({ error: "Enter a valid donation date that is not in the future." });
    if (!Number.isInteger(Number(quantity_units)) || Number(quantity_units) < 1) {
      return res.status(400).json({ error: "Enter a valid donation quantity." });
    }

    const { data: donor, error: donorError } = await supabase
      .from("donors")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (donorError) throw donorError;
    if (!donor) return res.status(404).json({ error: "Donor not found." });

    const { data, error } = await supabase
      .from("donations")
      .insert({ donor_id: id, donation_date, quantity_units: Number(quantity_units) })
      .select("id, donor_id, donation_date, quantity_units")
      .single();
    if (error) throw error;

    const { error: donorUpdateError } = await supabase
      .from("donors")
      .update({ last_donation_date: donation_date })
      .eq("id", id);
    if (donorUpdateError) console.error("Could not update donor last donation date:", donorUpdateError.message);

    return res.status(201).json({ message: "Donation recorded successfully.", donation: data });
  } catch (error) {
    console.error("Donation record error:", error.message);
    return res.status(500).json({ error: "Unable to record this donation." });
  }
});

// GET: Fetch a single donor by ID
app.get("/api/donors/:id", requireRole("admin", "staff"), async (req, res) => {
  try {
    if (!isValidUUID(req.params.id)) {
      return res.status(400).json({
        error: "Invalid donor ID."
      });
    }

    const { data, error } = await supabase
      .from("donors")
      .select(`
        id,
        full_name,
        phone,
        city,
        date_of_birth,
        blood_group_id,
        is_eligible,
        last_donation_date,
        created_at,
        blood_groups ( name ),
        donations (
          id,
          donation_date,
          quantity_units
        )
      `)
      .eq("id", req.params.id)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return res.status(404).json({
          error: "Donor not found."
        });
      }
      throw error;
    }

    res.status(200).json(data);
  } catch (error) {
    console.error("Failed to fetch donor:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// PUT: Update donor details
app.put("/api/donors/:id", requireRole("admin", "staff"), async (req, res) => {
  try {
    if (!isValidUUID(req.params.id)) {
      return res.status(400).json({
        error: "Invalid donor ID."
      });
    }

    const {
      full_name,
      phone,
      city,
      date_of_birth,
      blood_group_id,
      is_eligible
    } = req.body;

    const updates = {};

    if (full_name !== undefined) {
      if (typeof full_name !== "string" || !full_name.trim()) {
        return res.status(400).json({
          error: "Donor name cannot be empty."
        });
      }
      updates.full_name = full_name.trim();
    }

    if (phone !== undefined) updates.phone = phone || null;
    if (city !== undefined) updates.city = city || null;

    if (date_of_birth !== undefined) {
      updates.date_of_birth = date_of_birth || null;
    }

    if (blood_group_id !== undefined) {
      if (
        !Number.isInteger(Number(blood_group_id)) ||
        Number(blood_group_id) < 1
      ) {
        return res.status(400).json({
          error: "Invalid blood group."
        });
      }
      updates.blood_group_id = Number(blood_group_id);
    }

    if (is_eligible !== undefined) {
      if (typeof is_eligible !== "boolean") {
        return res.status(400).json({
          error: "Eligibility must be true or false."
        });
      }
      updates.is_eligible = is_eligible;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: "No fields provided to update."
      });
    }

    const { data, error } = await supabase
      .from("donors")
      .update(updates)
      .eq("id", req.params.id)
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return res.status(404).json({
          error: "Donor not found."
        });
      }
      throw error;
    }

    res.status(200).json({
      message: "Donor updated successfully.",
      donor: data
    });

  } catch (error) {
    console.error("Donor update error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ===============================
// DONOR NOTIFICATIONS
// ===============================

// GET: Fetch notifications for the logged-in donor
app.get(
  "/api/donors/me/notifications",
  requireAuth,
  requireRole("donor"),
  async (req, res) => {
    try {
      const { data: donor, error: donorError } = await supabase
        .from("donors")
        .select("id, blood_group_id, is_eligible")
        .eq("profile_id", req.user.id)
        .single();

      if (donorError || !donor) {
        return res.status(404).json({
          error: "Donor record not found."
        });
      }

      if (!donor.is_eligible) {
        return res.json([]);
      }

      const { data, error } = await supabase
        .from("donor_request_responses")
        .select(`
          id,
          request_id,
          response_status,
          created_at,
          selected_time_slot,
          blood_requests!inner (
            id,
            patient_name,
            blood_group_id,
            units_required,
            urgency,
            required_date,
            status,
            hospitals (
              name,
              city
            ),
            blood_groups (
              name
            ),
            blood_request_details (
              diagnosis,
              case_description,
              time_slots
            )
          )
        `)
        .eq("donor_id", donor.id)
        .eq("response_status", "pending")
        .eq("blood_requests.status", "approved")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const notifications = data.map((item) => {
        const request = item.blood_requests;
        const details = Array.isArray(request.blood_request_details)
          ? request.blood_request_details[0]
          : request.blood_request_details;

        return {
          response_id: item.id,
          request_id: request.id,
          response_status: item.response_status,
          selected_time_slot: item.selected_time_slot || null,
          created_at: item.created_at,

          patient_name: request.patient_name,
          blood_group: request.blood_groups?.name || "Unknown",
          units_required: request.units_required,
          urgency: request.urgency,
          required_date: request.required_date,

          hospital: request.hospitals?.name || "Unknown Hospital",
          hospital_city: request.hospitals?.city || "",

          diagnosis: details?.diagnosis || "Not provided",
          case_description: details?.case_description || "",
          time_slots: details?.time_slots || []
        };
      });

      res.json(notifications);

    } catch (error) {
      console.error("Donor notifications error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

// POST: Accept a donor request and create transportation record
app.post(
  "/api/donors/me/notifications/:responseId/accept",
  requireAuth,
  requireRole("donor"),
  async (req, res) => {
    try {
      const { responseId } = req.params;
      const { current_location, selected_time_slot } = req.body;

      if (!isValidUUID(responseId)) {
        return res.status(400).json({
          error: "Invalid notification ID."
        });
      }

      if (
        typeof current_location !== "string" ||
        !current_location.trim()
      ) {
        return res.status(400).json({
          error: "Please provide your current location."
        });
      }

      const { data: donor, error: donorError } = await supabase
        .from("donors")
        .select("id, is_eligible")
        .eq("profile_id", req.user.id)
        .single();

      if (donorError || !donor) {
        return res.status(404).json({
          error: "Donor record not found."
        });
      }

      if (!donor.is_eligible) {
        return res.status(403).json({
          error: "You are currently not eligible to donate."
        });
      }

      const { data: response, error: responseError } = await supabase
        .from("donor_request_responses")
        .select(`
          id,
          response_status,
          blood_requests (
            status,
            blood_request_details ( time_slots ),
            hospitals (
              name,
              city
            )
          )
        `)
        .eq("id", responseId)
        .eq("donor_id", donor.id)
        .single();

      if (responseError || !response) {
        return res.status(404).json({
          error: "Notification not found."
        });
      }

      if (response.response_status !== "pending") {
        return res.status(409).json({
          error: "You have already responded to this request."
        });
      }

      if (response.blood_requests?.status !== "approved") {
        return res.status(409).json({
          error: "This blood request is no longer active."
        });
      }

      const requestDetails = Array.isArray(response.blood_requests?.blood_request_details)
        ? response.blood_requests.blood_request_details[0]
        : response.blood_requests?.blood_request_details;
      const requestedSlots = requestDetails?.time_slots || [];
      if (requestedSlots.length && (typeof selected_time_slot !== "string" || !requestedSlots.includes(selected_time_slot.trim()))) {
        return res.status(400).json({ error: "That time is not available for this request. Refresh and choose a listed time." });
      }

      const { data: updated, error: updateError } = await supabase
        .from("donor_request_responses")
        .update({
          response_status: "accepted",
          current_location: current_location.trim(),
          selected_time_slot: typeof selected_time_slot === "string" && selected_time_slot.trim()
            ? selected_time_slot.trim()
            : null,
          responded_at: new Date().toISOString()
        })
        .eq("id", responseId)
        .eq("donor_id", donor.id)
        .eq("response_status", "pending")
        .select()
        .maybeSingle();

      if (updateError) throw updateError;

      if (!updated) {
        return res.status(409).json({
          error: "This request has already been responded to."
        });
      }

      const hospital = response.blood_requests?.hospitals;

      const destination = hospital
        ? [hospital.name, hospital.city].filter(Boolean).join(", ")
        : null;

      const { error: transportationError } = await supabase
        .from("transportation")
        .upsert(
          {
            response_id: responseId,
            provider: "inDrive",
            pickup_location: current_location.trim(),
            destination_address: destination,
            status: "pending",
            updated_at: new Date().toISOString()
          },
          {
            onConflict: "response_id"
          }
        );

      if (transportationError) {
        console.error(
          "Transportation creation error:",
          transportationError.message
        );

        return res.status(500).json({
          error: "Request accepted, but transportation could not be created. Please contact the administrator."
        });
      }

      res.json({
        message: "You have accepted the donation request. Transportation is now pending.",
        response: updated
      });

    } catch (error) {
      console.error("Accept request error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

// POST: Decline a donor request
app.post(
  "/api/donors/me/notifications/:responseId/decline",
  requireAuth,
  requireRole("donor"),
  async (req, res) => {
    try {
      const { responseId } = req.params;

      if (!isValidUUID(responseId)) {
        return res.status(400).json({
          error: "Invalid notification ID."
        });
      }

      const { data: donor, error: donorError } = await supabase
        .from("donors")
        .select("id")
        .eq("profile_id", req.user.id)
        .single();

      if (donorError || !donor) {
        return res.status(404).json({
          error: "Donor record not found."
        });
      }

      const { data: updated, error } = await supabase
        .from("donor_request_responses")
        .update({
          response_status: "declined",
          current_location: null,
          responded_at: new Date().toISOString()
        })
        .eq("id", responseId)
        .eq("donor_id", donor.id)
        .eq("response_status", "pending")
        .select()
        .maybeSingle();

      if (error) throw error;

      if (!updated) {
        return res.status(409).json({
          error: "Notification not found or already responded to."
        });
      }

      res.json({
        message: "You have declined this request.",
        response: updated
      });

    } catch (error) {
      console.error("Decline request error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

// ===============================
// DONOR TRANSPORTATION
// ===============================

// GET: Fetch logged-in donor's transportation records
app.get(
  "/api/donors/me/transportation",
  requireAuth,
  requireRole("donor"),
  async (req, res) => {
    try {
      const { data: donor, error: donorError } = await supabase
        .from("donors")
        .select("id")
        .eq("profile_id", req.user.id)
        .single();

      if (donorError || !donor) {
        return res.status(404).json({
          error: "Donor record not found."
        });
      }

      const { data, error } = await supabase
        .from("transportation")
        .select(`
          id,
          provider,
          ride_link,
          pickup_location,
          destination_address,
          driver_name,
          driver_phone,
          vehicle_details,
          ride_reference,
          estimated_arrival,
          status,
          admin_notes,
          created_at,
          updated_at,
          donor_request_responses!inner (
            id,
            donor_id,
            request_id,
            blood_requests (
              patient_name,
              hospitals (
                name,
                city
              )
            )
          )
        `)
        .eq("donor_request_responses.donor_id", donor.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      res.json(data);

    } catch (error) {
      console.error("Donor transportation fetch error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);


// PATCH: Donor updates their own journey status
app.patch(
  "/api/donors/me/transportation/:id/status",
  requireAuth,
  requireRole("donor"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!isValidUUID(id)) {
        return res.status(400).json({
          error: "Invalid transportation ID."
        });
      }

      if (!["on_the_way", "completed"].includes(status)) {
        return res.status(400).json({
          error: "Invalid journey status."
        });
      }

      // Find the logged-in donor
      const { data: donor, error: donorError } = await supabase
        .from("donors")
        .select("id")
        .eq("profile_id", req.user.id)
        .single();

      if (donorError || !donor) {
        return res.status(404).json({
          error: "Donor record not found."
        });
      }

      // Find the transportation record
      const { data: ride, error: rideError } = await supabase
        .from("transportation")
        .select("id, response_id, status, ride_link")
        .eq("id", id)
        .maybeSingle();

      if (rideError) throw rideError;

      if (!ride) {
        return res.status(404).json({
          error: "Transportation record not found."
        });
      }

      // Verify that this ride belongs to the logged-in donor
      const { data: response, error: responseError } = await supabase
        .from("donor_request_responses")
        .select("id")
        .eq("id", ride.response_id)
        .eq("donor_id", donor.id)
        .maybeSingle();

      if (responseError) throw responseError;

      if (!response) {
        return res.status(403).json({
          error: "You are not authorized to update this ride."
        });
      }

      // Allow only the next step in the journey
      const allowedTransition =
        (ride.status === "arranged" && status === "on_the_way") ||
        (ride.status === "on_the_way" && status === "completed");

      if (!allowedTransition) {
        return res.status(400).json({
          error: "This journey status update is not allowed."
        });
      }

      if (status === "on_the_way" && !ride.ride_link) {
        return res.status(400).json({
          error: "Your ride link has not been added yet."
        });
      }

      const { data: updatedRide, error: updateError } = await supabase
        .from("transportation")
        .update({
          status,
          updated_at: new Date().toISOString()
        })
        .eq("id", id)
        .eq("status", ride.status)
        .select()
        .maybeSingle();

      if (updateError) throw updateError;

      if (!updatedRide) {
        return res.status(409).json({
          error: "The ride status has changed. Please refresh and try again."
        });
      }

      res.json(updatedRide);

    } catch (error) {
      console.error("Donor journey status update error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);


// ===============================
// TRANSPORTATION MANAGEMENT
// ===============================

// GET: Admin/staff fetch all transportation records
app.get(
  "/api/donors/me/transportation",
  requireAuth,
  requireRole("donor"),
  async (req, res) => {
    try {
      const { data, error } = await supabase
        .from("transportation")
        .select(`
          id,
          response_id,
          provider,
          ride_link,
          pickup_location,
          destination_address,
          driver_name,
          driver_phone,
          vehicle_details,
          ride_reference,
          estimated_arrival,
          status,
          admin_notes,
          created_at,
          updated_at,
          donor_request_responses (
            id,
            request_id,
            response_status,
            donors (
              id,
              full_name,
              phone,
              city
            ),
            blood_requests (
              id,
              patient_name,
              hospitals (
                name,
                city
              )
            )
          )
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;

      res.json(data);

    } catch (error) {
      console.error("Transportation fetch error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);


// GET: Admin/staff fetch all transportation records
app.get("/api/transportation", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("transportation")
      .select(`
        id,
        response_id,
        provider,
        ride_link,
        pickup_location,
        destination_address,
        driver_name,
        driver_phone,
        vehicle_details,
        ride_reference,
        estimated_arrival,
        status,
        admin_notes,
        created_at,
        updated_at,
        donor_request_responses (
          id,
          request_id,
          response_status,
          donors (
            id,
            full_name,
            phone,
            city
          ),
          blood_requests (
            id,
            patient_name,
            hospitals (
              name,
              city
            )
          )
        )
      `)
      .order("created_at", { ascending: false });

    if (error) throw error;

    res.json(data || []);
  } catch (error) {
    console.error("Admin transportation fetch error:", error.message);
    res.status(500).json({ error: error.message });
  }
});


// PATCH: Admin/staff update ride details and status
app.patch(
  "/api/transportation/:id",
  requireRole("admin", "staff"),
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!isValidUUID(id)) {
        return res.status(400).json({
          error: "Invalid transportation ID."
        });
      }

      const {
        ride_link,
        driver_name,
        driver_phone,
        vehicle_details,
        ride_reference,
        estimated_arrival,
        status,
        admin_notes
      } = req.body;

      const updates = {};

      if (ride_link !== undefined) {
        if (
          ride_link !== null &&
          typeof ride_link !== "string"
        ) {
          return res.status(400).json({
            error: "Invalid ride link."
          });
        }

        updates.ride_link = ride_link?.trim() || null;
      }

      if (driver_name !== undefined) {
        updates.driver_name = driver_name?.trim() || null;
      }

      if (driver_phone !== undefined) {
        updates.driver_phone = driver_phone?.trim() || null;
      }

      if (vehicle_details !== undefined) {
        updates.vehicle_details = vehicle_details?.trim() || null;
      }

      if (ride_reference !== undefined) {
        updates.ride_reference = ride_reference?.trim() || null;
      }

      if (estimated_arrival !== undefined) {
        if (
          estimated_arrival !== null &&
          Number.isNaN(Date.parse(estimated_arrival))
        ) {
          return res.status(400).json({
            error: "Invalid estimated arrival date."
          });
        }

        updates.estimated_arrival = estimated_arrival || null;
      }

      const allowedStatuses = [
        "pending",
        "arranged",
        "on_the_way",
        "completed",
        "cancelled"
      ];

      if (status !== undefined) {
        if (!allowedStatuses.includes(status)) {
          return res.status(400).json({
            error: "Invalid transportation status."
          });
        }

        updates.status = status;
      }

      if (admin_notes !== undefined) {
        updates.admin_notes = admin_notes?.trim() || null;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: "No transportation details provided."
        });
      }

      updates.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from("transportation")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) {
        if (error.code === "PGRST116") {
          return res.status(404).json({
            error: "Transportation record not found."
          });
        }

        throw error;
      }

      res.json({
        message: "Transportation details updated successfully.",
        transportation: data
      });

    } catch (error) {
      console.error("Transportation update error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

// DELETE: Remove a donor
app.delete("/api/donors/:id", requireRole("admin", "staff"), async (req, res) => {
  try {
    if (!isValidUUID(req.params.id)) {
      return res.status(400).json({
        error: "Invalid donor ID."
      });
    }

    const { data, error } = await supabase
      .from("donors")
      .delete()
      .eq("id", req.params.id)
      .select("id, full_name")
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return res.status(404).json({
          error: "Donor not found."
        });
      }
      throw error;
    }

    res.status(200).json({
      message: "Donor deleted successfully.",
      donor: data
    });

  } catch (error) {
    console.error("Donor deletion error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ===============================
// BLOOD REQUESTS
// ===============================

// GET: Fetch blood requests
app.get("/api/blood-requests", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("blood_requests")
      .select(`
        id,
        patient_name,
        units_required,
        urgency,
        required_date,
        status,
        hospitals ( name ),
        blood_groups ( name )
      `)
      .order("request_date", { ascending: false });

    if (error) throw error;

    const requests = data.map((request) => ({
      id: request.id,
      patient: request.patient_name,
      hospital: request.hospitals?.name || "Unknown Hospital",
      bloodGroup: request.blood_groups?.name || "Unknown",
      units: request.units_required,
      urgency:
        request.urgency === "critical"
          ? "Emergency"
          : request.urgency.charAt(0).toUpperCase() +
          request.urgency.slice(1),
      requiredDate: request.required_date || "",
      status:
        request.status.charAt(0).toUpperCase() +
        request.status.slice(1)
    }));

    res.json(requests);
  } catch (error) {
    console.error("Failed to fetch blood requests:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// POST: Create blood request
app.post("/api/blood-requests", async (req, res) => {
  try {
    const {
      patient_name,
      hospital_name,
      hospital_city,
      blood_group_name,
      units_required,
      urgency,
      required_date,
      diagnosis,
      case_description,
      time_slots
    } = req.body;

    if (
      !patient_name?.trim() ||
      !hospital_name?.trim() ||
      !blood_group_name ||
      !required_date ||
      !Number.isInteger(Number(units_required)) ||
      Number(units_required) < 1
    ) {
      return res.status(400).json({
        error: "Please provide valid request details."
      });
    }

    if (
      time_slots !== undefined &&
      (!Array.isArray(time_slots) ||
        !time_slots.every(slot => typeof slot === "string"))
    ) {
      return res.status(400).json({
        error: "Time slots must be an array of text values."
      });
    }

    const cleanHospitalName = hospital_name.trim();
    const cleanHospitalCity =
      typeof hospital_city === "string"
        ? hospital_city.trim()
        : "";

    // Find existing hospital
    let { data: hospital, error: hospitalError } = await supabase
      .from("hospitals")
      .select("id, name, city")
      .ilike("name", cleanHospitalName)
      .limit(1)
      .maybeSingle();

    if (hospitalError) throw hospitalError;

    // Create hospital if it does not exist
    if (!hospital) {
      if (!cleanHospitalCity) {
        return res.status(400).json({
          error: "Please provide the hospital city."
        });
      }

      const { data: newHospital, error: newHospitalError } =
        await supabase
          .from("hospitals")
          .insert({
            name: cleanHospitalName,
            city: cleanHospitalCity
          })
          .select("id, name, city")
          .single();

      if (newHospitalError) throw newHospitalError;

      hospital = newHospital;
    } else {
      // Fill the city if this hospital does not have one yet
      if (!hospital.city) {
        if (!cleanHospitalCity) {
          return res.status(400).json({
            error: "Please provide the city for this hospital."
          });
        }

        const { data: updatedHospital, error: updateHospitalError } =
          await supabase
            .from("hospitals")
            .update({ city: cleanHospitalCity })
            .eq("id", hospital.id)
            .select("id, name, city")
            .single();

        if (updateHospitalError) throw updateHospitalError;

        hospital = updatedHospital;
      }
    }

    // Find blood group
    const { data: bloodGroup, error: bloodGroupError } =
      await supabase
        .from("blood_groups")
        .select("id")
        .eq("name", blood_group_name)
        .single();

    if (bloodGroupError || !bloodGroup) {
      return res.status(400).json({
        error: "Blood group not found in the database."
      });
    }

    const urgencyValue = {
      Normal: "normal",
      Urgent: "urgent",
      Emergency: "critical"
    }[urgency];

    if (!urgencyValue) {
      return res.status(400).json({
        error: "Invalid urgency value."
      });
    }

    // Create blood request
    const { data, error } = await supabase
      .from("blood_requests")
      .insert({
        patient_name: patient_name.trim(),
        hospital_id: hospital.id,
        blood_group_id: bloodGroup.id,
        units_required: Number(units_required),
        urgency: urgencyValue,
        required_date,
        status: "pending"
      })
      .select(`
        id,
        patient_name,
        units_required,
        urgency,
        required_date,
        status,
        hospitals ( name, city ),
        blood_groups ( name )
      `)
      .single();

    if (error) throw error;

    // Save additional request details
    if (
      diagnosis?.trim() ||
      case_description?.trim() ||
      (time_slots || []).length > 0
    ) {
      const { error: detailsError } = await supabase
        .from("blood_request_details")
        .insert({
          request_id: data.id,
          diagnosis: diagnosis?.trim() || "Not provided",
          case_description: case_description?.trim() || null,
          time_slots: time_slots || []
        });

      if (detailsError) {
        await supabase
          .from("blood_requests")
          .delete()
          .eq("id", data.id);

        throw detailsError;
      }
    }
    res.status(201).json({
      id: data.id,
      patient: data.patient_name,
      hospital: data.hospitals?.name || "Unknown Hospital",
      hospitalCity: data.hospitals?.city || "",
      bloodGroup: data.blood_groups?.name || "Unknown",
      units: data.units_required,
      urgency:
        data.urgency === "critical"
          ? "Emergency"
          : data.urgency.charAt(0).toUpperCase() +
          data.urgency.slice(1),
      requiredDate: data.required_date || "",
      status:
        data.status.charAt(0).toUpperCase() +
        data.status.slice(1)
    });

  } catch (error) {
    console.error("Failed to create blood request:", error.message);

    res.status(500).json({
      error: error.message
    });
  }
});
// PATCH: Approve or issue blood request
// PATCH: Approve or issue blood request
app.patch(
  "/api/blood-requests/:id",
  requireRole("admin", "staff"),
  async (req, res) => {
    try {
      const requestId = req.params.id;

      if (!isValidUUID(requestId)) {
        return res.status(400).json({
          error: "Invalid request ID."
        });
      }

      // =====================================
      // APPROVE REQUEST AND NOTIFY DONORS
      // =====================================

      if (req.body.status === "Approved") {

        // First retrieve the request and hospital city
        const { data: existingRequest, error: fetchError } =
          await supabase
            .from("blood_requests")
            .select(`
              id,
              status,
              blood_group_id,
              hospital_id,
              hospitals (
                name,
                city
              )
            `)
            .eq("id", requestId)
            .single();

        if (fetchError) throw fetchError;

        const hospitalCity =
          existingRequest.hospitals?.city?.trim();

        if (!hospitalCity) {
          return res.status(400).json({
            error: "This hospital does not have a registered city. Please update its city before approving the request."
          });
        }

        // Update request status
        const { data: request, error: requestError } =
          await supabase
            .from("blood_requests")
            .update({ status: "approved" })
            .eq("id", requestId)
            .select("id, status, blood_group_id")
            .single();

        if (requestError) throw requestError;

        // Find eligible donors with the same blood group
        const { data: donors, error: donorsError } =
          await supabase
            .from("donors")
            .select("id, city")
            .eq("blood_group_id", request.blood_group_id)
            .eq("is_eligible", true);

        if (donorsError) throw donorsError;

        // Match donor city with hospital city
        const normalizedHospitalCity =
          hospitalCity.toLowerCase().trim();

        const matchingDonors = (donors || []).filter((donor) => {
          const donorCity = (donor.city || "")
            .toLowerCase()
            .trim();

          return donorCity === normalizedHospitalCity;
        });

        // Create notifications only for matching donors
        if (matchingDonors.length > 0) {
          const notifications = matchingDonors.map((donor) => ({
            request_id: requestId,
            donor_id: donor.id,
            response_status: "pending"
          }));

          const { error: notificationError } = await supabase
            .from("donor_request_responses")
            .upsert(notifications, {
              onConflict: "request_id,donor_id",
              ignoreDuplicates: true
            });

          if (notificationError) throw notificationError;
        }

        return res.json({
          id: request.id,
          status: "Approved",
          notificationsCreated: matchingDonors.length,
          hospitalCity
        });
      }

      // =====================================
      // ISSUE BLOOD
      // =====================================

      if (req.body.status === "Issued") {
        const { data, error } = await supabase.rpc(
          "issue_blood_request",
          {
            p_request_id: requestId,
            p_issued_by: req.user.id
          }
        );

        if (error) {
          return res.status(400).json({
            error: error.message
          });
        }

        return res.json({
          id: data.request_id,
          status: "Issued",
          unitsIssued: data.units_issued
        });
      }

      return res.status(400).json({
        error: "Invalid status."
      });

    } catch (error) {
      console.error("Failed to update request:", error.message);

      res.status(500).json({
        error: error.message
      });
    }
  }
);
// GET: Admin/staff view donor responses for a blood request
app.patch("/api/donor-responses/:id/crossmatch", requireAuth, requireRole("staff", "admin"), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    if (!isValidUUID(id)) return res.status(400).json({ error: "Invalid donor response ID." });
    if (!["pending", "compatible", "incompatible"].includes(status)) {
      return res.status(400).json({ error: "Cross-match result must be pending, compatible, or incompatible." });
    }

    const { data, error } = await supabase
      .from("donor_request_responses")
      .update({
        crossmatch_status: status,
        crossmatch_tested_by: status === "pending" ? null : req.user.id,
        crossmatch_tested_at: status === "pending" ? null : new Date().toISOString(),
      })
      .eq("id", id)
      .select("id, crossmatch_status, crossmatch_tested_by, crossmatch_tested_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Donor response not found." });
    return res.json(data);
  } catch (error) {
    console.error("Cross-match result update error:", error.message);
    return res.status(500).json({ error: "Unable to save the cross-match result." });
  }
});

app.patch("/api/donor-responses/:id/infection-screening", requireAuth, requireRole("staff", "admin"), async (req, res) => {
  try {
    const { id } = req.params;
    const results = req.body?.results;
    const markers = ["hiv", "hepatitis_b", "hepatitis_c", "syphilis", "malaria"];
    if (!isValidUUID(id)) return res.status(400).json({ error: "Invalid donor response ID." });
    if (!results || typeof results !== "object" || Array.isArray(results) || markers.some((marker) => !["non_reactive", "reactive", "indeterminate"].includes(results[marker]))) {
      return res.status(400).json({ error: "Enter a valid lab result for every required screening marker." });
    }

    const screeningStatus = Object.values(results).some((value) => value !== "non_reactive") ? "hold" : "cleared";
    const { data, error } = await supabase
      .from("donor_request_responses")
      .update({
        infection_screening: results,
        infection_screening_status: screeningStatus,
        infection_screened_by: req.user.id,
        infection_screened_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id, infection_screening, infection_screening_status, infection_screened_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Donor response not found." });
    return res.json(data);
  } catch (error) {
    console.error("Infection screening update error:", error.message);
    return res.status(500).json({ error: "Unable to save infection screening results." });
  }
});

app.get(
  "/api/blood-requests/:id/donor-responses",
  requireRole("admin", "staff"),
  async (req, res) => {
    try {
      const requestId = req.params.id;

      if (!isValidUUID(requestId)) {
        return res.status(400).json({
          error: "Invalid request ID."
        });
      }

      const { data, error } = await supabase
        .from("donor_request_responses")
        .select(`
          id,
          response_status,
          current_location,
          selected_time_slot,
          crossmatch_status,
          crossmatch_tested_at,
          infection_screening,
          infection_screening_status,
          infection_screened_at,
          created_at,
          responded_at,
          donors (
            id,
            full_name,
            phone,
            city,
            blood_groups (
              name
            )
          )
        `)
        .eq("request_id", requestId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      res.json(data.map((item) => ({
        response_id: item.id,
        response_status: item.response_status,
        current_location: item.current_location,
        selected_time_slot: item.selected_time_slot || null,
        crossmatch_status: item.crossmatch_status || "pending",
        crossmatch_tested_at: item.crossmatch_tested_at || null,
        infection_screening: item.infection_screening || {},
        infection_screening_status: item.infection_screening_status || "pending",
        infection_screened_at: item.infection_screened_at || null,
        created_at: item.created_at,
        responded_at: item.responded_at,
        donor: {
          id: item.donors?.id,
          name: item.donors?.full_name,
          phone: item.donors?.phone,
          city: item.donors?.city,
          blood_group: item.donors?.blood_groups?.name || "Unknown"
        }
      })));

    } catch (error) {
      console.error("Failed to fetch donor responses:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

// ===============================
// HOSPITAL DIRECTORY
// ===============================

// GET: Fetch hospitals and their cities
app.get(
  "/api/hospitals",
  requireAuth,
  requireRole("admin", "staff"),
  async (req, res) => {
    try {
      const { data, error } = await supabase
        .from("hospitals")
        .select("id, name, city, phone")
        .order("name", { ascending: true });

      if (error) throw error;

      res.json(data || []);
    } catch (error) {
      console.error("Hospital fetch error:", error.message);
      res.status(500).json({
        error: "Unable to load hospitals."
      });
    }
  }
);

// ===============================
// INVENTORY
// ===============================

// GET: Fetch blood inventory
app.get("/api/inventory", async (req, res) => {
  try {
    const { data: groups, error: groupError } = await supabase
      .from("blood_groups")
      .select("id, name")
      .order("id");

    if (groupError) throw groupError;

    const { data: records, error: inventoryError } =
      await supabase
        .from("blood_inventory")
        .select(`
          id,
          blood_group_id,
          units,
          collected_date,
          expiry_date,
          status,
          created_at,
          blood_groups ( name )
        `)
        .order("expiry_date", { ascending: true });

    if (inventoryError) throw inventoryError;

    const today = new Date().toISOString().slice(0, 10);
    const sevenDaysLater = new Date();
    sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);
    const warningDate = sevenDaysLater.toISOString().slice(0, 10);

    const summary = groups.map((group) => {
      const groupRecords = records.filter(
        (record) => record.blood_group_id === group.id
      );

      const available = groupRecords.filter(
        (record) =>
          record.status === "available" &&
          record.expiry_date >= today
      );

      return {
        id: group.id,
        name: group.name,
        units: available.reduce(
          (total, record) => total + record.units,
          0
        ),
        expiringSoon: available
          .filter((record) => record.expiry_date <= warningDate)
          .reduce((total, record) => total + record.units, 0)
      };
    });

    res.json({ summary, records });
  } catch (error) {
    console.error("Inventory fetch error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// POST: Add blood stock
app.post(
  "/api/inventory",
  requireRole("admin", "staff"),
  async (req, res) => {
    try {
      const {
        blood_group_id,
        units,
        collected_date,
        expiry_date
      } = req.body;

      const today = new Date().toISOString().slice(0, 10);

      if (
        !Number.isInteger(Number(blood_group_id)) ||
        !Number.isInteger(Number(units)) ||
        Number(units) < 1 ||
        !collected_date ||
        !expiry_date ||
        expiry_date <= collected_date ||
        expiry_date < today
      ) {
        return res.status(400).json({
          error: "Please enter valid stock details and expiry date."
        });
      }

      const { data, error } = await supabase
        .from("blood_inventory")
        .insert({
          blood_group_id: Number(blood_group_id),
          units: Number(units),
          collected_date,
          expiry_date,
          status: "available",
          created_by: req.user.id
        })
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        message: "Blood stock added successfully.",
        record: data
      });
    } catch (error) {
      console.error("Add inventory error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);

// INVENTORY CHECK
app.get("/api/inventory-check", (req, res) => {
  res.json({
    success: true,
    message: "Inventory route is working!"
  });
});

// ===============================
// START SERVER
// ===============================

app.listen(PORT, (err) => {
  if (err) {
    console.error(`Could not start server on port ${PORT}:`, err.message);
    process.exit(1);
  }
  console.log(`Server running on http://localhost:${PORT}`);
});

const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { supabase } = require("./supabase");
const { requireAuth, requireRole } = require("./middleware/auth");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use("/api/blood-requests", requireAuth);
app.use("/api/inventory", requireAuth);

app.get("/", (req, res) => {
  res.json({ message: "Blood Donation Management System API is running!" });
});

app.get("/api/test-db", async (req, res) => {
  const { data, error } = await supabase
    .from("blood_groups")
    .select("*")
    .limit(1);

  if (error) {
    console.error("Supabase test failed:", error.message);
    return res.status(500).json({ error: error.message });
  }

  res.json({ message: "Supabase connected successfully!", data });
});

app.get("/api/blood-requests", async (req, res) => {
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

  if (error) {
    console.error("Failed to fetch blood requests:", error.message);
    return res.status(500).json({ error: error.message });
  }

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
      request.status.slice(1),
  }));

  res.json(requests);
});

app.post("/api/blood-requests", async (req, res) => {
  try {
    const {
      patient_name,
      hospital_name,
      blood_group_name,
      units_required,
      urgency,
      required_date,
    } = req.body;

    if (
      !patient_name ||
      !hospital_name ||
      !blood_group_name ||
      !required_date ||
      !Number.isInteger(Number(units_required)) ||
      Number(units_required) < 1
    ) {
      return res.status(400).json({
        error: "Please provide valid request details.",
      });
    }

    // Find the hospital ID
        // Find the hospital ID (case-insensitive). If it does not exist, create it.
    const cleanHospitalName = hospital_name.trim();

    let { data: hospital } = await supabase
      .from("hospitals")
      .select("id")
      .ilike("name", cleanHospitalName)
      .limit(1)
      .maybeSingle();

    if (!hospital) {
      const { data: newHospital, error: newHospitalError } = await supabase
        .from("hospitals")
        .insert({ name: cleanHospitalName })
        .select("id")
        .single();

      if (newHospitalError || !newHospital) {
        return res.status(400).json({
          error:
            "Could not add the hospital: " +
            (newHospitalError?.message || "unknown error"),
        });
      }
      hospital = newHospital;
    }
    // Find the blood group ID
    const { data: bloodGroup, error: bloodGroupError } =
      await supabase
        .from("blood_groups")
        .select("id")
        .eq("name", blood_group_name)
        .single();

    if (bloodGroupError || !bloodGroup) {
      return res.status(400).json({
        error: "Blood group not found in the database.",
      });
    }

    // Save the request
    const urgencyValue = {
      Normal: "normal",
      Urgent: "urgent",
      Emergency: "critical",
    }[urgency];

    if (!urgencyValue) {
      return res.status(400).json({
        error: "Invalid urgency value.",
      });
    }

    const { data, error } = await supabase
      .from("blood_requests")
      .insert({
        patient_name,
        hospital_id: hospital.id,
        blood_group_id: bloodGroup.id,
        units_required: Number(units_required),
        urgency: urgencyValue,
        required_date,
        status: "pending",
      })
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
      .single();

    if (error) throw error;

    res.status(201).json({
      id: data.id,
      patient: data.patient_name,
      hospital: data.hospitals?.name || "Unknown Hospital",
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
        data.status.slice(1),
    });
  } catch (error) {
    console.error("Failed to create blood request:", error.message);
    res.status(500).json({ error: error.message });
  }
});



app.patch("/api/blood-requests/:id", requireRole("admin", "staff"), async (req, res) => {
  try {
    // APPROVE: Only update request status
    if (req.body.status === "Approved") {
      const { data, error } = await supabase
        .from("blood_requests")
        .update({ status: "approved" })
        .eq("id", req.params.id)
        .select("id, status")
        .single();

      if (error) throw error;

      return res.json({
        id: data.id,
        status: "Approved",
      });
    }

    // ISSUE: Deduct stock and create issue records
    if (req.body.status === "Issued") {
      const { data, error } = await supabase.rpc(
        "issue_blood_request",
        {
          p_request_id: req.params.id,
          p_issued_by: req.user.id,
        }
      );

      if (error) {
        return res.status(400).json({ error: error.message });
      }

      return res.json({
        id: data.request_id,
        status: "Issued",
        unitsIssued: data.units_issued,
      });
    }

    return res.status(400).json({ error: "Invalid status." });

  } catch (error) {
    console.error("Failed to update request:", error.message);
    res.status(500).json({ error: error.message });
  }
});



// GET: Fetch blood inventory and stock summary
app.get("/api/inventory", async (req, res) => {
  try {
    const { data: groups, error: groupError } = await supabase
      .from("blood_groups")
      .select("id, name")
      .order("id");

    if (groupError) throw groupError;

    const { data: records, error: inventoryError } = await supabase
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
          (total, record) => total + record.units, 0
        ),
        expiringSoon: available
          .filter((record) => record.expiry_date <= warningDate)
          .reduce((total, record) => total + record.units, 0),
      };
    });

    res.json({ summary, records });
  } catch (error) {
    console.error("Inventory fetch error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// POST: Add new blood stock
app.post(
  "/api/inventory",
  requireRole("admin", "staff"),
  async (req, res) => {
    try {
      const {
        blood_group_id,
        units,
        collected_date,
        expiry_date,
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
          error: "Please enter valid stock details and expiry date.",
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
          created_by: req.user.id,
        })
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        message: "Blood stock added successfully.",
        record: data,
      });
    } catch (error) {
      console.error("Add inventory error:", error.message);
      res.status(500).json({ error: error.message });
    }
  }
);
app.get("/api/inventory-check", (req, res) => {
  res.json({
    success: true,
    message: "Inventory route is working!"
  });
});
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
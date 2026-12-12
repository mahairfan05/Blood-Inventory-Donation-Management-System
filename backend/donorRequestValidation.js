const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+\d()\s.-]{7,30}$/;
const BLOOD_GROUPS = new Set(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]);
const GENDERS = new Set(["female", "male", "non_binary", "prefer_not_to_say"]);

function isValidPastDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value < new Date().toISOString().slice(0, 10);
}

function cleanString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function validateDonorRequest(body = {}) {
  const full_name = cleanString(body.full_name);
  const email = cleanString(body.email).toLowerCase();
  const phone = cleanString(body.phone);
  const date_of_birth = cleanString(body.date_of_birth);
  const gender = cleanString(body.gender);
  const blood_group = cleanString(body.blood_group);
  const city = cleanString(body.city);
  const address = cleanString(body.address);
  const medical_history = cleanString(body.medical_history);
  const previous_donation_history = cleanString(body.previous_donation_history);
  const previous_donation_details = cleanString(body.previous_donation_details);
  const errors = [];

  if (full_name.length < 2 || full_name.length > 120) errors.push("Enter a name between 2 and 120 characters.");
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) errors.push("Enter a valid email address.");
  if (!PHONE_PATTERN.test(phone) || phone.replace(/\D/g, "").length < 7) errors.push("Enter a valid phone number.");
  if (!isValidPastDate(date_of_birth)) errors.push("Enter a valid date of birth in the past.");
  if (!GENDERS.has(gender)) errors.push("Select a valid gender option.");
  if (blood_group && !BLOOD_GROUPS.has(blood_group)) errors.push("Select a valid blood group or leave it blank.");
  if (city.length < 2 || city.length > 120) errors.push("Enter a city between 2 and 120 characters.");
  if (address.length < 5 || address.length > 500) errors.push("Enter an address between 5 and 500 characters.");
  if (!medical_history || medical_history.length > 3000) errors.push("Enter medical history or ‘None’ (up to 3000 characters).");
  if (!["yes", "no"].includes(previous_donation_history)) errors.push("Select whether you have donated blood before.");
  if (previous_donation_details.length > 1500) errors.push("Previous donation details must be 1500 characters or fewer.");
  if (body.consent !== true) errors.push("Consent for screening and contact is required.");

  return {
    errors,
    data: {
      full_name,
      email,
      phone,
      date_of_birth,
      gender,
      blood_group: blood_group || null,
      city,
      address,
      medical_history,
      previous_donation_history,
      previous_donation_details: previous_donation_history === "yes" ? previous_donation_details || null : null,
      consent: body.consent === true,
    },
  };
}

module.exports = { validateDonorRequest };

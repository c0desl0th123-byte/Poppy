// Fails production builds that would ship without a working Privacy Policy
// link (App Review Guideline 3.1.2). Runs on EAS as the eas-build-pre-install
// hook; run it locally with `npm run check:privacy-policy`.
//
// Note: .env files are gitignored, so EAS does not upload them. Put the URL in
// config/legal.json, or set EXPO_PUBLIC_PRIVACY_POLICY_URL as an EAS
// environment variable for the production environment.

const path = require("path");
const legal = require(path.join(__dirname, "..", "config", "legal.json"));

function isHttpsUrl(value) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

const profile = process.env.EAS_BUILD_PROFILE;
const onEas = process.env.EAS_BUILD === "true";
if (onEas && profile !== "production") {
  process.exit(0);
}

const envUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL;
if (isHttpsUrl(envUrl) || isHttpsUrl(legal.privacyPolicyUrl)) {
  console.log("Privacy Policy URL is set.");
  process.exit(0);
}

console.error(
  [
    "",
    "No valid HTTPS Privacy Policy URL is configured.",
    "Apple requires a working privacy policy link on the paywall (Guideline 3.1.2).",
    "Set privacyPolicyUrl in frontend/config/legal.json, or set",
    "EXPO_PUBLIC_PRIVACY_POLICY_URL in the EAS production environment.",
    "",
  ].join("\n"),
);
process.exit(1);

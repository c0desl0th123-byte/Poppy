import { Alert } from "react-native";
import * as WebBrowser from "expo-web-browser";
import legal from "../config/legal.json";

// Apple requires a working privacy policy link next to subscriptions
// (App Review Guideline 3.1.2). The default lives in config/legal.json so the
// link works in every build; EXPO_PUBLIC_PRIVACY_POLICY_URL can override it.
// scripts/check-privacy-policy-url.js fails production EAS builds without one.

function toHttpsUrl(value) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && parsed.hostname
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

export function getPrivacyPolicyUrl() {
  return (
    toHttpsUrl(process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL) ??
    toHttpsUrl(legal.privacyPolicyUrl)
  );
}

export async function openPrivacyPolicy() {
  const policyUrl = getPrivacyPolicyUrl();
  if (!policyUrl) {
    Alert.alert(
      "Privacy Policy not available",
      __DEV__
        ? "Set privacyPolicyUrl in config/legal.json (or EXPO_PUBLIC_PRIVACY_POLICY_URL) to your published HTTPS policy URL."
        : "Please try again later.",
    );
    return;
  }

  try {
    await WebBrowser.openBrowserAsync(policyUrl);
  } catch (error) {
    console.error("Unable to open the Privacy Policy.", error);
    Alert.alert(
      "Unable to open Privacy Policy",
      "Please try again later.",
    );
  }
}

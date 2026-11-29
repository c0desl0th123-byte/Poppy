import { Alert } from "react-native";
import * as WebBrowser from "expo-web-browser";

export async function openPrivacyPolicy() {
  const configuredUrl = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim();
  if (!configuredUrl) {
    Alert.alert(
      "Privacy Policy not available",
      "Set EXPO_PUBLIC_PRIVACY_POLICY_URL to your published HTTPS policy URL.",
    );
    return;
  }

  let policyUrl;
  try {
    policyUrl = new URL(configuredUrl);
  } catch {
    Alert.alert(
      "Invalid Privacy Policy URL",
      "Set EXPO_PUBLIC_PRIVACY_POLICY_URL to a valid HTTPS URL.",
    );
    return;
  }

  if (policyUrl.protocol !== "https:" || !policyUrl.hostname) {
    Alert.alert(
      "Invalid Privacy Policy URL",
      "The Privacy Policy URL must use HTTPS.",
    );
    return;
  }

  try {
    await WebBrowser.openBrowserAsync(policyUrl.toString());
  } catch (error) {
    console.error("Unable to open the Privacy Policy.", error);
    Alert.alert(
      "Unable to open Privacy Policy",
      "Please try again later.",
    );
  }
}

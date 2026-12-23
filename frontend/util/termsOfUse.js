import { Alert } from "react-native";
import * as WebBrowser from "expo-web-browser";

// Apple's standard EULA applies when the app doesn't publish its own terms.
const APPLE_STANDARD_EULA =
  "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

export async function openTermsOfUse() {
  const configuredUrl = process.env.EXPO_PUBLIC_TERMS_URL?.trim();
  let termsUrl = APPLE_STANDARD_EULA;

  if (configuredUrl) {
    try {
      const parsed = new URL(configuredUrl);
      if (parsed.protocol === "https:" && parsed.hostname) {
        termsUrl = parsed.toString();
      }
    } catch {
      // Fall back to Apple's standard EULA.
    }
  }

  try {
    await WebBrowser.openBrowserAsync(termsUrl);
  } catch (error) {
    console.error("Unable to open the Terms of Use.", error);
    Alert.alert("Unable to open Terms of Use", "Please try again later.");
  }
}

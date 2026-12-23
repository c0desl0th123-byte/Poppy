import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { OAuthProvider, signInWithCredential } from "firebase/auth";
import { useAuth } from "../context/AuthContext";
import { setProfileHints } from "../util/userProfile";

export default function AppleSignInButton({
  disabled,
  busy,
  containerStyle,
  textStyle,
  iconStyle,
  onStart,
  onFinish,
  onError,
}) {
  const { auth } = useAuth();
  const [isAvailable, setIsAvailable] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    AppleAuthentication.isAvailableAsync().then((available) => {
      if (isCurrent) setIsAvailable(available);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  async function handleAppleSignIn() {
    if (disabled) return;

    onStart();
    try {
      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        rawNonce,
      );
      const appleCredential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        ],
        nonce: hashedNonce,
      });
      if (!appleCredential.identityToken) {
        throw new Error("Apple did not return an identity token.");
      }

      // Apple shares the user's name only on the first sign-in.
      setProfileHints({
        firstName: appleCredential.fullName?.givenName ?? undefined,
        lastName: appleCredential.fullName?.familyName ?? undefined,
      });

      const provider = new OAuthProvider("apple.com");
      const firebaseCredential = provider.credential({
        idToken: appleCredential.identityToken,
        rawNonce,
      });
      await signInWithCredential(auth, firebaseCredential);
    } catch (error) {
      if (error?.code !== "ERR_REQUEST_CANCELED") onError(error);
    } finally {
      onFinish();
    }
  }

  if (!isAvailable) {
    return (
      <Text style={styles.setupHint}>
        Apple sign-in is available on supported Apple devices.
      </Text>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.button, containerStyle]}
      onPress={handleAppleSignIn}
      disabled={disabled}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel="Continue with Apple"
    >
      {busy ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <>
          <MaterialCommunityIcons
            name="apple"
            size={26}
            color="#FFFFFF"
            style={iconStyle}
          />
          <Text style={[styles.text, textStyle]} numberOfLines={1}>
            Continue with Apple
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    borderRadius: 14,
    backgroundColor: "#121212",
  },
  text: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  setupHint: {
    color: "#B3B3B3",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
});

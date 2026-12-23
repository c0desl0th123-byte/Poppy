import { useState } from "react";
import {
  Image,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { FontAwesome5, MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../theme/ThemeContext";
import AppleSignInButton from "../components/AppleSignInButton";
import GoogleSignInButton, {
  hasGoogleConfiguration,
} from "../components/GoogleSignInButton";
import FacebookSignInButton from "../components/FacebookSignInButton";
import PrivacyPolicyLink from "../components/PrivacyPolicyLink";
import friendlyAuthError from "../util/friendlyAuthError";

export default function LoginScreen({ navigation }) {
  const { width, height } = useWindowDimensions();
  const { theme } = useTheme();
  const { authError, isFirebaseConfigured } = useAuth();
  const [isBusyGoogle, setIsBusyGoogle] = useState(false);
  const [isBusyFacebook, setIsBusyFacebook] = useState(false);
  const [isBusyApple, setIsBusyApple] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const isBusy = isBusyGoogle || isBusyFacebook || isBusyApple;
  const titleFontSize = Math.min(42, Math.max(32, width * 0.102));
  const compactLayout = height < 750;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.flex}>
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.welcomeBackButton}
            onPress={() => {
              setErrorMessage(null);
              navigation.goBack();
            }}
            disabled={isBusy}
            accessibilityRole="button"
            accessibilityLabel="Back to welcome screen"
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={24}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>
        <View style={[styles.content, compactLayout && styles.compactContent]}>
          <View style={styles.formContent}>
            <View
              style={[styles.heading, compactLayout && styles.compactHeading]}
            >
              <Image
                source={require("../assets/images/masot/poppy_loadingscreen.png")}
                style={[
                  styles.brandIcon,
                  compactLayout && styles.compactBrandIcon,
                ]}
                resizeMode="cover"
                accessible={false}
              />
              <Text
                style={[
                  styles.title,
                  {
                    color: "#FFFFFF",
                    fontFamily: "Inter_700Bold",
                    fontSize: 36,
                    lineHeight: titleFontSize * 1.1,
                  },
                ]}
              >
                Welcome back
              </Text>

              {!isFirebaseConfigured ? (
                <View style={styles.configurationNotice}>
                  <Text style={styles.configurationText}>
                    Firebase is not configured. Add the Firebase values from
                    your project to frontend/.env before signing in.
                  </Text>
                </View>
              ) : null}
              {authError ? (
                <Text style={[styles.error, { color: theme.colors.danger }]}>
                  {authError}
                </Text>
              ) : null}
              {errorMessage ? (
                <Text style={[styles.error, { color: theme.colors.danger }]}>
                  {errorMessage}
                </Text>
              ) : null}
            </View>

            <View style={styles.formActions}>
              <TouchableOpacity
                style={[
                  styles.emailButton,
                  compactLayout && styles.compactButton,
                  { backgroundColor: theme.colors.primary },
                  isBusy && styles.disabledButton,
                ]}
                onPress={() => navigation.navigate("LoginWithEmail")}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityLabel="Continue with email"
              >
                <MaterialCommunityIcons
                  name="email-outline"
                  size={35}
                  color={theme.colors.primaryText}
                  style={styles.emailButtonIcon}
                />
                <Text
                  style={[
                    styles.emailButtonText,
                    { color: theme.colors.primaryText },
                  ]}
                >
                  Continue with email
                </Text>
              </TouchableOpacity>

              {hasGoogleConfiguration ? (
                <GoogleSignInButton
                  disabled={!isFirebaseConfigured || isBusy}
                  busy={isBusyGoogle}
                  containerStyle={[
                    styles.googleProviderButton,
                    compactLayout && styles.compactButton,
                  ]}
                  textStyle={[
                    styles.providerButtonText,
                    styles.googleProviderButtonText,
                  ]}
                  icon={
                    <Image
                      source={require("../assets/images/google-logo.png")}
                      style={styles.providerGoogleIcon}
                      resizeMode="contain"
                    />
                  }
                  onStart={() => {
                    setErrorMessage(null);
                    setIsBusyGoogle(true);
                  }}
                  onFinish={() => setIsBusyGoogle(false)}
                  onError={(error) => setErrorMessage(friendlyAuthError(error))}
                />
              ) : __DEV__ ? (
                <Text style={styles.providerSetupHint}>
                  Add the Google OAuth client IDs to enable Google sign-in.
                </Text>
              ) : null}

              <FacebookSignInButton
                disabled={!isFirebaseConfigured || isBusy}
                busy={isBusyFacebook}
                containerStyle={[
                  styles.facebookProviderButton,
                  compactLayout && styles.compactProviderButton,
                  (!isFirebaseConfigured || isBusy) && styles.disabledButton,
                ]}
                textStyle={[
                  styles.providerButtonText,
                  styles.facebookProviderButtonText,
                ]}
                icon={
                  <View style={styles.providerFacebookIcon}>
                    <FontAwesome5
                      name="facebook-f"
                      brand
                      size={18}
                      color="#FFFFFF"
                    />
                  </View>
                }
                onStart={() => {
                  setErrorMessage(null);
                  setIsBusyFacebook(true);
                }}
                onFinish={() => setIsBusyFacebook(false)}
                onError={(error) => setErrorMessage(friendlyAuthError(error))}
              />

              {Platform.OS === "ios" && isFirebaseConfigured ? (
                <AppleSignInButton
                  disabled={!isFirebaseConfigured || isBusy}
                  busy={isBusyApple}
                  containerStyle={[
                    styles.appleButton,
                    compactLayout && styles.compactProviderButton,
                    isBusy && styles.disabledButton,
                  ]}
                  textStyle={styles.providerButtonText}
                  iconStyle={styles.providerIcon}
                  onStart={() => {
                    setErrorMessage(null);
                    setIsBusyApple(true);
                  }}
                  onFinish={() => setIsBusyApple(false)}
                  onError={(error) => setErrorMessage(friendlyAuthError(error))}
                />
              ) : null}

              <View style={styles.signUpPrompt}>
                <Text style={styles.signUpPromptText}>
                  Don't have an account?
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate("OnboardingLearningLanguageScreen")
                  }
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Sign up and create an account"
                >
                  <Text
                    style={[styles.signUpLink, { color: theme.colors.primary }]}
                  >
                    Sign up
                  </Text>
                </TouchableOpacity>
              </View>
              <PrivacyPolicyLink
                color="#B3B3B3"
                style={{ marginTop: 20 }}
              />
            </View>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#121212" },
  flex: { flex: 1 },
  topBar: {
    width: "100%",
    maxWidth: 460,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  welcomeBackButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "transparent",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  compactContent: { paddingVertical: 4 },
  formContent: {
    width: "100%",
    maxWidth: 460,
  },
  heading: {
    width: "100%",
    alignItems: "center",
    marginBottom: 24,
  },
  compactHeading: { marginBottom: 8 },
  formActions: { width: "100%" },
  emailButton: {
    width: "100%",
    minHeight: 66,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    borderRadius: 999,
    marginBottom: 16,
  },
  emailButtonIcon: {
    position: "absolute",
    left: 20,
    top: "25%",
  },
  emailButtonText: {
    width: "100%",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  brandIcon: {
    width: 200,
    height: 200,
    borderRadius: 100,
    marginBottom: 18,
  },
  compactBrandIcon: {
    width: 200,
    height: 200,
    borderRadius: 100,
    marginBottom: 14,
  },
  title: {
    marginBottom: 10,
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: -1,
    includeFontPadding: false,
    textAlign: "center",
  },
  configurationNotice: {
    width: "100%",
    marginBottom: 18,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#535353",
    backgroundColor: "#242424",
  },
  configurationText: { color: "#FFFFFF", fontSize: 13, lineHeight: 19 },
  error: { marginTop: 12, marginBottom: 12, fontSize: 13, lineHeight: 19 },
  compactButton: { minHeight: 48, borderRadius: 999 },
  disabledButton: { opacity: 0.5 },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 28,
    marginBottom: 16,
  },
  compactDividerRow: { marginTop: 12, marginBottom: 8 },
  divider: { flex: 1, height: 1, backgroundColor: "#535353" },
  orText: {
    marginHorizontal: 10,
    color: "#B3B3B3",
    fontSize: 10,
    fontWeight: "800",
  },
  providerSetupHint: {
    color: "#B3B3B3",
    marginVertical: 0,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  googleProviderButton: {
    minHeight: 66,
    position: "relative",
    marginBottom: 0,
    borderWidth: 1,
    borderColor: "#535353",
    borderRadius: 999,
    backgroundColor: "#121212",
  },
  facebookProviderButton: {
    minHeight: 66,
    position: "relative",
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#535353",
    borderRadius: 999,
    backgroundColor: "#121212",
  },
  compactProviderButton: { minHeight: 48, marginTop: 8 },
  providerButtonText: {
    width: "100%",
    marginLeft: 0,
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  googleProviderButtonText: {
    paddingHorizontal: 50,
  },
  facebookProviderButtonText: {
    paddingHorizontal: 50,
    textAlign: "center",
  },
  providerIcon: {
    position: "absolute",
    left: 15,
    fontSize: 40,
  },
  providerGoogleIcon: {
    position: "absolute",
    left: 18,
    width: 28,
    height: 28,
  },
  providerFacebookIcon: {
    position: "absolute",
    left: 18,
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1877F2",
    borderRadius: 14,
  },
  appleButton: {
    width: "100%",
    minHeight: 66,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    marginTop: 16,
    borderWidth: 1,
    borderColor: "#535353",
    borderRadius: 999,
    backgroundColor: "#121212",
  },
  signUpPrompt: {
    alignItems: "center",
    marginTop: 28,
  },
  signUpPromptText: {
    color: "#FFFFFF",
    fontSize: 17,
  },
  signUpLink: {
    marginTop: 14,
    fontSize: 18,
    fontWeight: "700",
  },
});

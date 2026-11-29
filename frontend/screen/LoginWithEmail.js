import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../theme/ThemeContext";
import PrivacyPolicyLink from "../components/PrivacyPolicyLink";
import friendlyAuthError from "../util/friendlyAuthError";

export default function LoginWithEmail({ navigation }) {
  const { width, height } = useWindowDimensions();
  const { theme } = useTheme();
  const {
    authError,
    isFirebaseConfigured,
    signInWithEmail,
    sendPasswordReset,
  } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const titleFontSize = Math.min(42, Math.max(32, width * 0.102));
  const compactLayout = height < 750;
  const screenTransition = useRef(new Animated.Value(1)).current;
  const transitionDirection = useRef(1);
  const transitionAnimation = useRef(null);
  const resetInProgress = useRef(false);

  async function handleEmailSubmit() {
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage("Enter your email and password.");
      return;
    }

    setIsBusy(true);
    try {
      await signInWithEmail(email, password);
      transitionDirection.current = 0;
      screenTransition.setValue(1);
      transitionAnimation.current = Animated.timing(screenTransition, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      });
      transitionAnimation.current.start();
    } catch (error) {
      setErrorMessage(friendlyAuthError(error));
    } finally {
      setIsBusy(false);
    }
  }

  async function handlePasswordReset() {
    if (resetInProgress.current || !isFirebaseConfigured) return;
    setErrorMessage(null);
    if (!email.trim()) {
      setErrorMessage("Enter your email address.");
      return;
    }
    resetInProgress.current = true;
    setIsBusy(true);
    const showConfirmation = () => {
      Keyboard.dismiss();
      Alert.alert(
        "Check your email",
        "If an account exists for this email, you may receive a password reset link. Check your spam folder too.",
      );
    };
    try {
      await sendPasswordReset(email);
      showConfirmation();
    } catch (error) {
      if (error?.code === "auth/user-not-found") {
        showConfirmation();
      } else {
        setErrorMessage(friendlyAuthError(error));
      }
    } finally {
      resetInProgress.current = false;
      setIsBusy(false);
    }
  }

  function returnToSignIn() {
    Keyboard.dismiss();
    setErrorMessage(null);
    setShowPasswordReset(false);
  }

  const transitionStyle = {
    opacity: screenTransition.interpolate({
      inputRange: [0, 1],
      outputRange: [0.6, 1],
    }),
    transform: [
      {
        translateX: screenTransition.interpolate({
          inputRange: [0, 1],
          outputRange: [transitionDirection.current * 24, 0],
        }),
      },
    ],
  };

  if (showPasswordReset) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={returnToSignIn}
              disabled={isBusy}
              accessibilityRole="button"
              accessibilityLabel="Back to sign in"
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={24}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
          <View style={styles.content}>
            <View style={styles.formContent}>
              <Text
                style={[
                  styles.title,
                  {
                    fontSize: titleFontSize,
                    lineHeight: titleFontSize * 1.1,
                  },
                ]}
              >
                Reset password
              </Text>
              <Text style={styles.resetDescription}>
                Enter your email address and we&apos;ll send you a link to reset
                your password.
              </Text>
              <View style={styles.inputRow}>
                <MaterialCommunityIcons
                  name="email-outline"
                  size={24}
                  color="#FFFFFF"
                />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email address"
                  placeholderTextColor="#B3B3B3"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="send"
                  onSubmitEditing={handlePasswordReset}
                  editable={true}
                  accessibilityLabel="Email address"
                />
              </View>
              {errorMessage ? (
                <Text
                  accessibilityRole="alert"
                  style={[styles.error, { color: theme.colors.danger }]}
                >
                  {errorMessage}
                </Text>
              ) : null}
              {!isFirebaseConfigured ? (
                <Text style={[styles.error, { color: theme.colors.danger }]}>
                  Firebase is not configured. Configure it before resetting your
                  password.
                </Text>
              ) : null}
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { backgroundColor: theme.colors.primary },
                  (!isFirebaseConfigured || isBusy) && styles.disabledButton,
                ]}
                onPress={handlePasswordReset}
                disabled={!isFirebaseConfigured || isBusy}
                accessibilityRole="button"
                accessibilityLabel="Send password reset link"
              >
                {isBusy ? (
                  <ActivityIndicator color={theme.colors.primaryText} />
                ) : (
                  <Text
                    style={[
                      styles.primaryButtonText,
                      { color: theme.colors.primaryText },
                    ]}
                  >
                    Send reset link
                  </Text>
                )}
              </TouchableOpacity>
            </View>
            <PrivacyPolicyLink
              color="#B3B3B3"
              style={{ marginTop: 20 }}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Animated.View style={[styles.transitionLayer, transitionStyle]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => {
                Keyboard.dismiss();
                setErrorMessage(null);
                navigation.goBack();
              }}
              disabled={isBusy}
              accessibilityRole="button"
              accessibilityLabel="Back to sign-in options"
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={24}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
          <View
            style={[styles.content, compactLayout && styles.compactContent]}
          >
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
                      fontSize: titleFontSize,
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
              </View>

              <View style={styles.form}>
                <View
                  style={[
                    styles.inputRow,
                    compactLayout && styles.compactInputRow,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="email-outline"
                    size={24}
                    color="#FFFFFF"
                  />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="Email address"
                    placeholderTextColor="#B3B3B3"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    editable={true}
                    accessibilityLabel="Email address"
                  />
                </View>

                <View
                  style={[
                    styles.inputRow,
                    compactLayout && styles.compactInputRow,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="lock-outline"
                    size={24}
                    color="#FFFFFF"
                  />
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password"
                    placeholderTextColor="#B3B3B3"
                    secureTextEntry={!isPasswordVisible}
                    autoComplete="current-password"
                    textContentType="password"
                    editable={true}
                    accessibilityLabel="Password"
                  />
                  <TouchableOpacity
                    onPress={() =>
                      setIsPasswordVisible((visible) => !visible)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={
                      isPasswordVisible ? "Hide password" : "Show password"
                    }
                  >
                    <MaterialCommunityIcons
                      name={
                        isPasswordVisible ? "eye-off-outline" : "eye-outline"
                      }
                      size={24}
                      color="#FFFFFF"
                    />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.forgotButton}
                  onPress={() => {
                    Keyboard.dismiss();
                    setErrorMessage(null);
                    setShowPasswordReset(true);
                  }}
                  disabled={!isFirebaseConfigured || isBusy}
                  accessibilityRole="button"
                >
                  <Text style={styles.link}>Forgot password?</Text>
                </TouchableOpacity>

                {errorMessage ? (
                  <Text style={[styles.error, { color: theme.colors.danger }]}>
                    {errorMessage}
                  </Text>
                ) : null}

                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    compactLayout && styles.compactButton,
                    { backgroundColor: theme.colors.primary },
                    (!isFirebaseConfigured || isBusy) && styles.disabledButton,
                  ]}
                  onPress={handleEmailSubmit}
                  disabled={!isFirebaseConfigured || isBusy}
                  accessibilityRole="button"
                >
                  {isBusy ? (
                    <ActivityIndicator color={theme.colors.primaryText} />
                  ) : (
                    <Text
                      style={[
                        styles.primaryButtonText,
                        { color: theme.colors.primaryText },
                      ]}
                    >
                      Sign in
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
              <PrivacyPolicyLink
                color="#B3B3B3"
                style={{ marginTop: compactLayout ? 12 : 20 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#121212" },
  flex: { flex: 1 },
  transitionLayer: { flex: 1 },
  topBar: {
    width: "100%",
    maxWidth: 460,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  backButton: {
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
  brandIcon: {
    width: 72,
    height: 72,
    marginBottom: 18,
    borderRadius: 36,
  },
  compactBrandIcon: {
    width: 56,
    height: 56,
    marginBottom: 14,
    borderRadius: 28,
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
  resetDescription: {
    color: "#B3B3B3",
    fontSize: 16,
    lineHeight: 23,
    marginBottom: 24,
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
  form: { width: "100%" },
  inputRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#535353",
    borderRadius: 16,
    backgroundColor: "#181818",
  },
  compactInputRow: { marginBottom: 6 },
  input: {
    flex: 1,
    minHeight: 54,
    paddingHorizontal: 14,
    color: "#FFFFFF",
    fontSize: 16,
  },
  forgotButton: { alignSelf: "flex-end", marginTop: -4, marginBottom: 17 },
  link: { color: "#1ED760", fontSize: 16, fontWeight: "700" },
  error: { marginTop: 12, marginBottom: 12, fontSize: 13, lineHeight: 19 },
  primaryButton: {
    minHeight: 60,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    borderRadius: 999,
  },
  compactButton: { minHeight: 48, borderRadius: 999 },
  disabledButton: { opacity: 0.5 },
  primaryButtonText: { fontSize: 18, fontWeight: "700" },
});

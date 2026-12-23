import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { revokeAccessToken } from "firebase/auth";
import {
  cancelAccountDeletion,
  getAccountDeletionStatus,
  requestAccountDeletion,
} from "../util/http";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../theme/ThemeContext";

export default function DeleteAccountScreen({ navigation }) {
  const { theme, isDarkMode } = useTheme();
  const { auth, user } = useAuth();
  const [deletionRequest, setDeletionRequest] = useState(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const cardColor = isDarkMode ? "#1F2937" : "#FFF4E6";
  const textColor = isDarkMode ? "#FFFFFF" : "#000000";
  const mutedColor = isDarkMode ? "#CBD5E1" : "#6B5B45";

  useEffect(() => {
    let isActive = true;

    if (!user) {
      setDeletionRequest(null);
      setIsLoadingStatus(false);
      return () => {
        isActive = false;
      };
    }

    setIsLoadingStatus(true);
    getAccountDeletionStatus(user)
      .then((status) => {
        if (isActive) setDeletionRequest(status);
      })
      .catch((error) => {
        if (isActive) setErrorMessage(error.message);
      })
      .finally(() => {
        if (isActive) setIsLoadingStatus(false);
      });

    return () => {
      isActive = false;
    };
  }, [user]);

  // Apple requires apps to revoke Sign in with Apple tokens when an account is
  // deleted. Returns false if the user dismissed the Apple prompt.
  async function revokeAppleSignIn() {
    const usesApple = user?.providerData?.some(
      (provider) => provider.providerId === "apple.com",
    );
    if (!usesApple || Platform.OS !== "ios") return true;

    let credential;
    try {
      credential = await AppleAuthentication.signInAsync({
        requestedScopes: [],
      });
    } catch (error) {
      if (error?.code === "ERR_REQUEST_CANCELED") return false;
      throw error;
    }
    if (!credential.authorizationCode) {
      throw new Error("Apple did not return an authorization code.");
    }
    await revokeAccessToken(auth, credential.authorizationCode);
    return true;
  }

  async function submitDeletionRequest() {
    setIsWorking(true);
    setErrorMessage("");
    try {
      if (!(await revokeAppleSignIn())) {
        setErrorMessage(
          "Confirm with Apple to delete an account that uses Sign in with Apple.",
        );
        return;
      }
      setDeletionRequest(await requestAccountDeletion(user));
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsWorking(false);
    }
  }

  async function cancelDeletionRequest() {
    setIsWorking(true);
    setErrorMessage("");
    try {
      await cancelAccountDeletion(user);
      setDeletionRequest({ scheduled: false });
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsWorking(false);
    }
  }

  function confirmDeletionRequest() {
    Alert.alert(
      "Schedule account deletion?",
      "Your account and associated data will be permanently deleted 7 days after you submit this request. You can continue using your account and cancel during that period.",
      [
        { text: "Keep Account", style: "cancel" },
        {
          text: "Schedule Deletion",
          style: "destructive",
          onPress: () => {
            void submitDeletionRequest();
          },
        },
      ],
    );
  }

  function confirmCancelDeletion() {
    Alert.alert(
      "Cancel deletion request?",
      "Your account will remain active and will not be deleted.",
      [
        { text: "Keep Request", style: "cancel" },
        {
          text: "Cancel Deletion",
          onPress: () => {
            void cancelDeletionRequest();
          },
        },
      ],
    );
  }

  const scheduledFor = deletionRequest?.scheduledFor
    ? new Date(deletionRequest.scheduledFor).toLocaleString()
    : null;
  const canCancel = deletionRequest?.status === "PENDING";

  return (
    <ImageBackground
      source={
        isDarkMode
          ? require("../assets/images/masot/backgroundimagequestion_darkmode.png")
          : require("../assets/images/masot/backgroundimagequestion.png")
      }
      style={styles.background}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Back to settings"
            >
              <Text style={[styles.back, { color: theme.colors.text }]}>‹</Text>
            </TouchableOpacity>
            <Text style={[styles.title, { color: theme.colors.text }]}>
              Delete account
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={[styles.card, { backgroundColor: cardColor }]}>
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={32}
              color={theme.colors.danger}
            />
            <Text style={[styles.heading, { color: textColor }]}>
              Before you delete your account
            </Text>
            <Text style={[styles.body, { color: mutedColor }]}>
              After you submit a request, your account and associated data will
              be permanently deleted 7 days later. You can continue using your
              account and cancel the request during that period.
            </Text>
            <Text style={[styles.body, { color: mutedColor }]}>
              Deleting your account will not cancel an Apple subscription.
              Manage your subscription separately to avoid future charges.
            </Text>
          </View>
          {deletionRequest?.scheduled && (
            <View style={[styles.statusCard, { backgroundColor: cardColor }]}>
              <Text style={[styles.heading, { color: textColor }]}>
                {canCancel ? "Deletion scheduled" : "Deletion in progress"}
              </Text>
              <Text style={[styles.body, { color: mutedColor }]}>
                {scheduledFor
                  ? `Your account is scheduled for deletion after ${scheduledFor}.`
                  : "Your account is scheduled for permanent deletion."}
              </Text>
            </View>
          )}
          {errorMessage ? (
            <Text style={[styles.error, { color: theme.colors.danger }]}>
              {errorMessage}
            </Text>
          ) : null}
          {isLoadingStatus ? (
            <ActivityIndicator
              accessibilityLabel="Loading deletion request status"
              color={theme.colors.text}
              style={styles.loading}
            />
          ) : null}
          <View>
            {!deletionRequest?.scheduled && (
              <TouchableOpacity
                style={[
                  styles.startButton,
                  (isLoadingStatus || isWorking || !user) && styles.disabledButton,
                ]}
                onPress={confirmDeletionRequest}
                disabled={isLoadingStatus || isWorking || !user}
                accessibilityRole="button"
              >
                {isWorking ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={[styles.startButtonText, { color: "#FFFFFF" }]}>
                    Delete Account
                  </Text>
                )}
              </TouchableOpacity>
            )}
            {deletionRequest?.scheduled && canCancel && (
              <TouchableOpacity
                style={[
                  styles.startButton,
                  (isWorking || !user) && styles.disabledButton,
                ]}
                onPress={confirmCancelDeletion}
                disabled={isWorking || !user}
                accessibilityRole="button"
              >
                {isWorking ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={[styles.startButtonText, { color: "#FFFFFF" }]}>
                    Cancel Deletion Request
                  </Text>
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.startButton}
              onPress={() => {
                // Handle account deletion request
              }}
            >
              <Text style={[styles.startButtonText, { color: "#FFFFFF" }]}>
                Cancel Subscription
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  content: {
    padding: 20,
    paddingBottom: 28,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  back: {
    fontSize: 32,
    lineHeight: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
  },
  headerSpacer: {
    width: 24,
  },
  card: {
    borderRadius: 16,
    padding: 20,
  },
  statusCard: {
    borderRadius: 16,
    padding: 20,
    marginTop: 16,
  },
  heading: {
    marginTop: 12,
    fontSize: 20,
    fontWeight: "900",
  },
  body: {
    marginTop: 14,
    fontSize: 16,
    lineHeight: 24,
  },
  notice: {
    marginTop: 18,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
  },
  error: {
    marginTop: 16,
    fontSize: 15,
    lineHeight: 22,
  },
  loading: {
    marginTop: 16,
  },
  startButton: {
    minHeight: 56,
    marginTop: 16,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "red",
  },
  disabledButton: {
    opacity: 0.6,
  },
  startButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});

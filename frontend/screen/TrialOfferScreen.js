import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  PACKAGE_TYPE,
} from "react-native-purchases";
import { useAuth } from "../context/AuthContext";
import {
  getCurrentOffering,
  hasPremium,
  purchase,
  restore,
} from "../util/purchases";
import { openPrivacyPolicy } from "../util/privacyPolicy";
import { openTermsOfUse } from "../util/termsOfUse";

const DAY_MS = 24 * 60 * 60 * 1000;
const UNIT_DAYS = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
const REMINDER_DAYS_BEFORE_END = 2;

// Days of free trial offered on this product, or 0 when there is none
// (or Apple says the user already used it).
function freeTrialDays(product, eligibility) {
  const intro = product?.introPrice;
  if (!intro || intro.price !== 0) return 0;
  if (
    eligibility ===
    INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE
  ) {
    return 0;
  }
  const days =
    (UNIT_DAYS[intro.periodUnit] ?? 0) * (intro.periodNumberOfUnits ?? 0);
  return days * Math.max(intro.cycles ?? 1, 1);
}

function formatDate(daysFromNow) {
  return new Date(Date.now() + daysFromNow * DAY_MS).toLocaleDateString(
    undefined,
    { month: "long", day: "numeric" },
  );
}

function buildPlans(offering) {
  const plans = [];
  const annual =
    offering.annual ??
    offering.availablePackages.find(
      (pkg) => pkg.packageType === PACKAGE_TYPE.ANNUAL,
    );
  const monthly =
    offering.monthly ??
    offering.availablePackages.find(
      (pkg) => pkg.packageType === PACKAGE_TYPE.MONTHLY,
    );
  if (annual) plans.push({ id: "annual", name: "Annual", period: "year", pkg: annual });
  if (monthly) plans.push({ id: "monthly", name: "Monthly", period: "month", pkg: monthly });
  return plans;
}

function buildSteps(plan, trialDays) {
  const { priceString } = plan.pkg.product;
  const unlock = {
    icon: "lock-open-outline",
    title: "Today",
    description: "Unlock every story, word translation and flashcard",
  };
  if (trialDays > 0) {
    const steps = [unlock];
    if (trialDays > REMINDER_DAYS_BEFORE_END) {
      steps.push({
        icon: "bell-outline",
        title: `In ${trialDays - REMINDER_DAYS_BEFORE_END} days`,
        description:
          "If notifications are on, we’ll remind you that your trial is ending soon.",
      });
    }
    steps.push({
      icon: "star",
      title: `In ${trialDays} days`,
      description: `You'll be charged ${priceString} on ${formatDate(
        trialDays,
      )}, cancel anytime before that date`,
    });
    return steps;
  }
  return [
    unlock,
    {
      icon: "star",
      title: `Every ${plan.period}`,
      description: `You'll be charged ${priceString} each ${plan.period}, cancel anytime`,
    },
  ];
}

async function scheduleTrialEndingReminder(trialDays) {
  if (trialDays <= REMINDER_DAYS_BEFORE_END) return;
  try {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.status !== "granted") return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Your Poppy trial ends soon",
        body: `Your free trial ends in ${REMINDER_DAYS_BEFORE_END} days. You can manage your subscription in your App Store settings.`,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(
          Date.now() + (trialDays - REMINDER_DAYS_BEFORE_END) * DAY_MS,
        ),
      },
    });
  } catch (error) {
    console.warn("Unable to schedule the trial reminder:", error);
  }
}

export default function TrialOfferScreen({ navigation }) {
  const { user, signOut } = useAuth();
  const [plans, setPlans] = useState([]);
  const [eligibility, setEligibility] = useState({});
  const [selectedPlan, setSelectedPlan] = useState("annual");
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user) return undefined;
    let current = true;
    setStatus("loading");
    setLoadError(null);
    (async () => {
      try {
        const offering = await getCurrentOffering(user.uid);
        const nextPlans = buildPlans(offering);
        if (nextPlans.length === 0) {
          throw new Error(
            "Subscription options are not available right now. Please try again later.",
          );
        }
        let nextEligibility = {};
        try {
          nextEligibility =
            await Purchases.checkTrialOrIntroductoryPriceEligibility(
              nextPlans.map((plan) => plan.pkg.product.identifier),
            );
        } catch (error) {
          console.warn("Unable to check free trial eligibility:", error);
        }
        if (!current) return;
        setPlans(nextPlans);
        setEligibility(nextEligibility);
        setSelectedPlan((id) =>
          nextPlans.some((plan) => plan.id === id) ? id : nextPlans[0].id,
        );
        setStatus("ready");
      } catch (error) {
        console.warn("Unable to load subscription options:", error);
        if (!current) return;
        setLoadError(
          error.message || "Unable to load subscription options.",
        );
        setStatus("error");
      }
    })();
    return () => {
      current = false;
    };
  }, [user, attempt]);

  const plan = plans.find((item) => item.id === selectedPlan) ?? plans[0];
  const trialDays = plan
    ? freeTrialDays(
        plan.pkg.product,
        eligibility[plan.pkg.product.identifier]?.status,
      )
    : 0;
  const trialSteps = useMemo(
    () => (plan ? buildSteps(plan, trialDays) : []),
    [plan, trialDays],
  );

  const enterApp = useCallback(
    (startedTrialDays) => {
      if (startedTrialDays > 0) {
        navigation.replace("TrialStarted", { trialDays: startedTrialDays });
      } else {
        navigation.replace("Home");
      }
    },
    [navigation],
  );

  async function handleSubscribe() {
    if (!plan || busy || !user) return;
    setBusy(true);
    try {
      const result = await purchase(user.uid, plan.pkg);
      if (result.cancelled) return;
      if (!hasPremium(result.customerInfo)) {
        Alert.alert(
          "Purchase pending",
          "Your purchase hasn't completed yet. If it was approved, tap Restore Purchases in a moment.",
        );
        return;
      }
      await scheduleTrialEndingReminder(trialDays);
      enterApp(trialDays);
    } catch (error) {
      console.warn("Purchase failed:", error);
      Alert.alert(
        "Purchase failed",
        error?.message || "The purchase could not be completed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore() {
    if (busy || !user) return;
    setBusy(true);
    try {
      const customerInfo = await restore(user.uid);
      if (hasPremium(customerInfo)) {
        enterApp(0);
      } else {
        Alert.alert(
          "No subscription found",
          "We couldn't find an active Poppy subscription for your Apple ID.",
        );
      }
    } catch (error) {
      console.warn("Restore failed:", error);
      Alert.alert(
        "Restore failed",
        error?.message || "Unable to restore purchases. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    if (busy) return;
    setBusy(true);
    try {
      await signOut();
    } catch (error) {
      setBusy(false);
      Alert.alert("Unable to sign out", error?.message || "Please try again.");
    }
  }

  const product = plan?.pkg.product;
  let priceSummary = null;
  if (product) {
    const billed = `${product.priceString}/${plan.period}`;
    const perMonth =
      plan.id === "annual" && product.pricePerMonthString
        ? ` (${product.pricePerMonthString}/month)`
        : "";
    priceSummary =
      trialDays > 0
        ? `First ${trialDays} days free, then ${billed}${perMonth}`
        : `${billed}${perMonth}`;
  }

  return (
    <ImageBackground
      source={require("../assets/images/masot/paywall_background.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleSignOut}
            style={styles.signOutButton}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <MaterialCommunityIcons name="logout" size={18} color="#203B32" />
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.scrollContent}
        >
          <Text style={styles.title}>
            {trialDays > 0 ? "How your trial works" : "Unlock Poppy Premium"}
          </Text>

          {status === "loading" ? (
            <ActivityIndicator size="large" color="#203B32" />
          ) : status === "error" ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{loadError}</Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={() => setAttempt((value) => value + 1)}
                accessibilityRole="button"
              >
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.subtitle}>{priceSummary}</Text>

              {plans.length > 1 ? (
                <View style={styles.plansContainer}>
                  {plans.map((item) => {
                    const isSelected = selectedPlan === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[
                          styles.planButton,
                          isSelected && styles.planButtonActive,
                        ]}
                        onPress={() => setSelectedPlan(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${item.name} plan`}
                        accessibilityState={{ selected: isSelected }}
                      >
                        <Text
                          style={[
                            styles.planName,
                            isSelected && styles.planNameActive,
                          ]}
                        >
                          {item.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}

              <View style={styles.stepsContainer}>
                {trialSteps.map((step, index) => (
                  <View key={index} style={styles.stepRow}>
                    <View style={styles.stepIconContainer}>
                      <View style={styles.stepIcon}>
                        <MaterialCommunityIcons
                          name={step.icon}
                          size={24}
                          color="#FFFFFF"
                        />
                      </View>
                      <View
                        style={[
                          styles.stepConnector,
                          index === trialSteps.length - 1 &&
                            styles.lastStepConnector,
                        ]}
                      >
                        {index === trialSteps.length - 1 ? (
                          <>
                            <View style={styles.lastConnectorTop} />
                            <View style={styles.lastConnectorMiddle} />
                            <View style={styles.lastConnectorBottom} />
                          </>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.stepContent}>
                      <Text style={styles.stepTitle}>{step.title}</Text>
                      <Text style={styles.stepDescription}>
                        {step.description.split("cancel anytime")[0]}
                        {step.description.includes("cancel anytime") ? (
                          <>
                            {"\n"}
                            <Text style={styles.stepDescriptionStrong}>
                              cancel anytime
                            </Text>
                          </>
                        ) : null}
                        {step.description.split("cancel anytime")[1]}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.startButton,
              { backgroundColor: "#2F80ED" },
              (busy || status !== "ready") && styles.startButtonDisabled,
            ]}
            onPress={handleSubscribe}
            disabled={busy || status !== "ready"}
            accessibilityRole="button"
            accessibilityLabel={
              trialDays > 0 ? "Start my free trial" : "Subscribe"
            }
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.startButtonText}>
                {trialDays > 0 ? "Start my free trial" : "Subscribe"}
              </Text>
            )}
          </TouchableOpacity>

          <Text style={styles.legalText}>
            {trialDays > 0
              ? "Payment is charged to your Apple ID when the free trial ends. "
              : "Payment is charged to your Apple ID at confirmation of purchase. "}
            The subscription renews automatically at the same price unless it is
            canceled at least 24 hours before the end of the current period.
            Manage or cancel anytime in your App Store account settings.
          </Text>

          <View style={styles.linksRow}>
            <TouchableOpacity
              onPress={handleRestore}
              disabled={busy}
              accessibilityRole="button"
            >
              <Text style={styles.linkText}>Restore Purchases</Text>
            </TouchableOpacity>
            <Text style={styles.linkSeparator}>·</Text>
            <TouchableOpacity
              onPress={() => void openTermsOfUse()}
              accessibilityRole="link"
            >
              <Text style={styles.linkText}>Terms of Use</Text>
            </TouchableOpacity>
            <Text style={styles.linkSeparator}>·</Text>
            <TouchableOpacity
              onPress={() => void openPrivacyPolicy()}
              accessibilityRole="link"
            >
              <Text style={styles.linkText}>Privacy Policy</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "transparent" },
  background: { flex: 1 },
  content: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  signOutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.72)",
  },
  signOutText: { fontSize: 15, fontWeight: "600", color: "#203B32" },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 12,
    marginBottom: 18,
  },
  title: {
    fontSize: 28,
    lineHeight: 33,
    fontWeight: "800",
    color: "#20242B",
    textAlign: "center",
    marginTop: "30%",
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 20,
    color: "#3D414A",
    textAlign: "center",
    marginBottom: 20,
    fontWeight: "500",
  },
  plansContainer: {
    flexDirection: "row",
    alignSelf: "center",
    width: "76%",
    padding: 4,
    marginBottom: 20,
    borderRadius: 30,
    backgroundColor: "rgba(255, 255, 255, 0.78)",
  },
  planButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 26,
  },
  planButtonActive: { backgroundColor: "#FFD044" },
  planName: {
    fontSize: 17,
    fontWeight: "700",
    color: "#30343B",
  },
  planNameActive: { color: "#20242B" },
  stepsContainer: { marginBottom: 4 },
  stepRow: {
    flexDirection: "row",
    marginBottom: 18,
  },
  stepIconContainer: {
    alignItems: "center",
    width: 52,
    marginRight: 8,
    paddingTop: 2,
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FF8A1F",
    alignItems: "center",
    justifyContent: "center",
  },
  stepConnector: {
    width: 2,
    flex: 1,
    minHeight: 40,
    backgroundColor: "#F2C98E",
    marginTop: 6,
  },
  lastStepConnector: {
    flex: 0,
    height: 55,
    backgroundColor: "transparent",
  },
  lastConnectorTop: {
    flex: 1,
    backgroundColor: "#BFE7A5",
  },
  lastConnectorMiddle: {
    flex: 1,
    backgroundColor: "#BFE7A5",
    opacity: 0.55,
  },
  lastConnectorBottom: {
    flex: 1,
    backgroundColor: "#BFE7A5",
    opacity: 0.2,
  },
  stepContent: { flex: 1, justifyContent: "center" },
  stepTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#20242B",
    marginBottom: 1,
  },
  stepDescription: {
    fontSize: 14,
    color: "#626875",
    lineHeight: 19,
  },
  stepDescriptionStrong: { fontWeight: "800" },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 8,
    paddingTop: 2,
    backgroundColor: "transparent",
  },
  startButton: {
    minHeight: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  startButtonText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  startButtonDisabled: { opacity: 0.6 },
  legalText: {
    fontSize: 11,
    lineHeight: 15,
    color: "#3D414A",
    textAlign: "center",
    marginTop: 10,
  },
  linksRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 8,
  },
  linkText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#203B32",
    paddingVertical: 6,
  },
  linkSeparator: { marginHorizontal: 8, color: "#3D414A" },
  errorBox: { alignItems: "center", paddingHorizontal: 12 },
  errorText: {
    fontSize: 15,
    color: "#B42318",
    textAlign: "center",
    marginBottom: 12,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.78)",
  },
  retryText: { fontSize: 15, fontWeight: "700", color: "#203B32" },
});

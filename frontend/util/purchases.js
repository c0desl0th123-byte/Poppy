import { Linking, Platform } from "react-native";
import Purchases, { LOG_LEVEL } from "react-native-purchases";

export const ENTITLEMENT_ID = "premium";

let configured = false;
let identityQueue = Promise.resolve();

function getApiKey() {
  const apiKey = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
  if (!apiKey || !apiKey.startsWith("appl_")) {
    throw new Error(
      "Subscriptions are not available right now. Please try again later.",
    );
  }
  return apiKey;
}

// Configures RevenueCat once and makes sure the SDK's customer is the signed-in
// Firebase user. Calls are serialized so concurrent screens can't race logIn.
export function identifyUser(uid) {
  const operation = identityQueue.then(async () => {
    if (!configured) {
      const apiKey = getApiKey();
      if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.DEBUG);
      Purchases.configure({ apiKey, appUserID: uid });
      configured = true;
    } else if ((await Purchases.getAppUserID()) !== uid) {
      await Purchases.logIn(uid);
    }
    return Purchases.getCustomerInfo();
  });
  identityQueue = operation.catch(() => {});
  return operation;
}

export function hasPremium(customerInfo) {
  return Boolean(customerInfo?.entitlements?.active?.[ENTITLEMENT_ID]);
}

export async function getCustomerInfo(uid) {
  return identifyUser(uid);
}

export async function getCurrentOffering(uid) {
  await identifyUser(uid);
  const offerings = await Purchases.getOfferings();
  const offering = offerings.current;
  if (!offering || offering.availablePackages.length === 0) {
    throw new Error(
      "Subscription options are not available right now. Please try again later.",
    );
  }
  return offering;
}

// Returns { cancelled: true } when the user closes the App Store sheet.
export async function purchase(uid, pkg) {
  await identifyUser(uid);
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { cancelled: false, customerInfo };
  } catch (error) {
    if (error?.userCancelled) return { cancelled: true, customerInfo: null };
    throw error;
  }
}

export async function restore(uid) {
  await identifyUser(uid);
  return Purchases.restorePurchases();
}

// Subscriptions are sold through the App Store only, so management is offered
// on iOS only.
export const canManageSubscription = Platform.OS === "ios";

// Opens wherever the user's subscription can be changed or cancelled.
// Returns "sheet" (App Store sheet), "url" (store page opened in the browser)
// or "promotional" (premium granted by Poppy, nothing for the user to manage).
export async function manageSubscription(uid) {
  const customerInfo = await identifyUser(uid);
  const store = customerInfo?.entitlements?.active?.[ENTITLEMENT_ID]?.store;

  if (store === "PROMOTIONAL") return "promotional";

  // The App Store sheet lists App Store subscriptions only, including expired
  // ones the user can resubscribe to.
  if (!store || store === "APP_STORE" || store === "MAC_APP_STORE") {
    await Purchases.showManageSubscriptions();
    return "sheet";
  }

  if (customerInfo.managementURL) {
    await Linking.openURL(customerInfo.managementURL);
    return "url";
  }
  throw new Error(
    "This subscription can't be managed from this device. Please manage it where you bought it.",
  );
}

export async function logOutPurchases() {
  if (!configured) return;
  const operation = identityQueue.then(async () => {
    try {
      if (!(await Purchases.isAnonymous())) await Purchases.logOut();
    } catch (error) {
      console.warn("Unable to log out of RevenueCat:", error);
    }
  });
  identityQueue = operation.catch(() => {});
  return operation;
}

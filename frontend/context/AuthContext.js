import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "../firebase";
import { MOCK_SUBSCRIPTIONS } from "../mocks/mockSubscriptions";
import {
  getCustomerInfo,
  hasPremium,
  logOutPurchases,
} from "../util/purchases";
import { cancelPracticeReminder } from "../util/practiceReminder";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    if (!auth) return undefined;

    return onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setAuthError(null);
        setIsLoading(false);
      },
      (error) => {
        setUser(null);
        setAuthError(error.message);
        setIsLoading(false);
      },
    );
  }, []);

  const value = useMemo(
    () => ({
      auth,
      user,
      isLoading,
      authError,
      isFirebaseConfigured,
      signInWithEmail: (email, password) => {
        if (!auth) throw new Error("Firebase is not configured.");
        return signInWithEmailAndPassword(auth, email.trim(), password);
      },
      createAccount: (email, password) => {
        if (!auth) throw new Error("Firebase is not configured.");
        return createUserWithEmailAndPassword(auth, email.trim(), password);
      },
      sendPasswordReset: (email) => {
        if (!auth) throw new Error("Firebase is not configured.");
        return sendPasswordResetEmail(auth, email.trim());
      },
      signOut: async () => {
        if (!auth) throw new Error("Firebase is not configured.");
        await logOutPurchases();
        await cancelPracticeReminder();
        return firebaseSignOut(auth);
      },
      checkSubscriptionStatus: async () => {
        if (!user) return { hasActiveSubscription: false };

        if (__DEV__ && user.uid in MOCK_SUBSCRIPTIONS) {
          const mock = MOCK_SUBSCRIPTIONS[user.uid];
          if (!mock) return { hasActiveSubscription: false, source: "mock" };
          const subscriptionExpiry = mock.expiryDate();
          const hasActiveSubscription =
            new Date(subscriptionExpiry).getTime() > Date.now();
          return {
            hasActiveSubscription,
            subscriptionExpiry,
            subscriptionPlan: mock.plan,
            isExpired: !hasActiveSubscription,
            source: "mock",
          };
        }

        // RevenueCat is the source of truth for App Store subscriptions.
        const customerInfo = await getCustomerInfo(user.uid);
        return {
          hasActiveSubscription: hasPremium(customerInfo),
          source: "revenuecat",
        };
      },
    }),
    [user, isLoading, authError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}

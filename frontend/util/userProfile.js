import {
  createUserProfile,
  createUserSettings,
  getUserProfileByFirebaseUid,
} from "./http";

// Details known only at sign-up time (names from the form or from Apple, which
// sends the name only on the first sign-in, and the onboarding choices). Set
// them before signing in; the next profile creation uses and clears them.
let pendingHints = {};

export function setProfileHints(hints) {
  pendingHints = { ...pendingHints, ...hints };
}

export function clearProfileHints() {
  pendingHints = {};
}

function statusOf(error) {
  return error?.cause?.response?.status ?? error?.response?.status;
}

function splitDisplayName(displayName) {
  const parts = (displayName ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: null, lastName: null };
  return {
    firstName: parts[0],
    lastName: parts.length > 1 ? parts.slice(1).join(" ") : null,
  };
}

function formatDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

async function createProfileAndSettings(firebaseUser) {
  const hints = pendingHints;
  const fromProvider = splitDisplayName(firebaseUser.displayName);
  const dateOfBirth = formatDate(hints.dateOfBirth);

  let profile;
  try {
    profile = await createUserProfile({
      firebaseUid: firebaseUser.uid,
      email: hints.email ?? firebaseUser.email ?? null,
      firstName: hints.firstName || fromProvider.firstName,
      lastName: hints.lastName || fromProvider.lastName,
      dateOfBirth,
    });
  } catch (error) {
    // Another screen created it first.
    if (statusOf(error) !== 409) throw error;
    profile = await getUserProfileByFirebaseUid(firebaseUser.uid);
  }
  if (!profile?.id) {
    throw new Error("The user profile was created without a database ID.");
  }

  await createUserSettings({
    user_id: profile.id,
    darkmode: false,
    nativelanguageid: hints.nativeLanguage?.id ?? 0,
    targetlanguageid: hints.selectedLearningLanguage?.id ?? 0,
    dailyReadingGoal: hints.dailyReadingGoal ?? null,
    dailyListeningGoal: hints.dailyListeningGoal ?? null,
    dateOfBirth,
    practiceRemindersEnabled: hints.practiceRemindersEnabled ?? false,
  });
  clearProfileHints();
  return profile;
}

const inflight = new Map();

// Returns the backend profile for the signed-in user, creating it (and its
// settings) the first time. Every sign-in method goes through here, so Apple,
// Google and Facebook users get a profile just like email users.
export function ensureUserProfile(firebaseUser) {
  if (!firebaseUser?.uid) {
    return Promise.reject(new Error("You must be signed in."));
  }
  const uid = firebaseUser.uid;
  if (inflight.has(uid)) return inflight.get(uid);

  const operation = (async () => {
    try {
      return await getUserProfileByFirebaseUid(uid);
    } catch (error) {
      if (statusOf(error) !== 404) throw error;
      return createProfileAndSettings(firebaseUser);
    }
  })();

  inflight.set(uid, operation);
  // Keep the settled result only while it succeeds; retry after failures.
  operation.catch(() => inflight.delete(uid));
  return operation;
}

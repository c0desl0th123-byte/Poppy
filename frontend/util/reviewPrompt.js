import AsyncStorage from "@react-native-async-storage/async-storage";
import * as StoreReview from "expo-store-review";

// Asks for an App Store rating after a good moment: the third story finished,
// or reaching a streak milestone. Apple shows the sheet at most three times a
// year whatever we do; this keeps Poppy well under that and never asks twice
// within DAYS_BETWEEN_ASKS.
const STORAGE_KEY = "@poppy/store-review";
const DAYS_BETWEEN_ASKS = 120;
const STORIES_BEFORE_ASKING = 3;
const STREAK_MILESTONES = [7, 30, 100, 365];
const ASK_DELAY_MS = 1500;
const DAY_MS = 24 * 60 * 60 * 1000;

async function readState() {
  try {
    const stored = JSON.parse(await AsyncStorage.getItem(STORAGE_KEY));
    return {
      storiesFinished: Number(stored?.storiesFinished) || 0,
      lastAskedAt: Number(stored?.lastAskedAt) || 0,
    };
  } catch {
    return { storiesFinished: 0, lastAskedAt: 0 };
  }
}

async function writeState(state) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

async function askIfDue(state) {
  if (Date.now() - state.lastAskedAt < DAYS_BETWEEN_ASKS * DAY_MS) return;
  if (!(await StoreReview.isAvailableAsync())) return;
  if (!(await StoreReview.hasAction())) return;

  await writeState({ ...state, lastAskedAt: Date.now() });
  // Let the moment land before the system sheet appears.
  setTimeout(() => {
    StoreReview.requestReview().catch((error) =>
      console.warn("Unable to show the review prompt:", error),
    );
  }, ASK_DELAY_MS);
}

export async function noteStoryFinished() {
  try {
    const state = await readState();
    const next = { ...state, storiesFinished: state.storiesFinished + 1 };
    await writeState(next);
    if (next.storiesFinished >= STORIES_BEFORE_ASKING) await askIfDue(next);
  } catch (error) {
    console.warn("Unable to update the review prompt:", error);
  }
}

export async function noteStreak(currentStreak) {
  if (!STREAK_MILESTONES.includes(currentStreak)) return;
  try {
    await askIfDue(await readState());
  } catch (error) {
    console.warn("Unable to update the review prompt:", error);
  }
}

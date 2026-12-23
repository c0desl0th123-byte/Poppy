import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

const REMINDER_ID = "daily-practice-reminder";
const CHANNEL_ID = "practice-reminders";
const TIME_STORAGE_KEY = "practiceReminderTime";

export const DEFAULT_REMINDER_TIME = { hour: 19, minute: 0 };

// The reminder time lives on the device, like the scheduled notification
// itself. The on/off choice is stored with the user's settings on the backend.
export async function getPracticeReminderTime() {
  try {
    const stored = JSON.parse(await AsyncStorage.getItem(TIME_STORAGE_KEY));
    if (isValidTime(stored)) return stored;
  } catch (error) {
    console.warn("Unable to read the practice reminder time:", error);
  }
  return DEFAULT_REMINDER_TIME;
}

export async function setPracticeReminderTime(time) {
  if (!isValidTime(time)) return;
  try {
    await AsyncStorage.setItem(
      TIME_STORAGE_KEY,
      JSON.stringify({ hour: time.hour, minute: time.minute }),
    );
  } catch (error) {
    console.warn("Unable to save the practice reminder time:", error);
  }
}

export function formatReminderTime({ hour, minute }) {
  const period = hour < 12 ? "AM" : "PM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${period}`;
}

// Android 13+ shows the permission prompt only once a channel exists, so this
// runs before asking for permission as well as before scheduling.
async function ensureReminderChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Practice reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

// Returns the resulting permission, asking only if the system still allows it.
export async function requestReminderPermission() {
  await ensureReminderChannel();
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== "granted" && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
  }
  return permission;
}

// Keeps the daily practice reminder in step with the user's choice, the saved
// time and the system notification permission. Safe to call on every launch.
export async function syncPracticeReminder(enabled) {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const existing = scheduled.find(
      (notification) => notification.identifier === REMINDER_ID,
    );

    const permission = await Notifications.getPermissionsAsync();
    const shouldSchedule = Boolean(enabled) && permission.status === "granted";

    if (!shouldSchedule) {
      if (existing) {
        await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
      }
      return;
    }

    const time = await getPracticeReminderTime();
    const timeKey = `${time.hour}:${time.minute}`;
    if (existing?.content?.data?.time === timeKey) return;
    if (existing) {
      await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
    }

    await ensureReminderChannel();
    await Notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: {
        title: "Time to practice with Poppy",
        body: "A few minutes of reading or listening keeps your streak going.",
        data: { time: timeKey },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: time.hour,
        minute: time.minute,
        channelId: CHANNEL_ID,
      },
    });
  } catch (error) {
    console.warn("Unable to update the practice reminder:", error);
  }
}

// Used on sign-out: stops the reminder and forgets this device's chosen time,
// so the next person to sign in here starts from the default.
export async function cancelPracticeReminder() {
  try {
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
    await AsyncStorage.removeItem(TIME_STORAGE_KEY);
  } catch (error) {
    console.warn("Unable to cancel the practice reminder:", error);
  }
}

function isValidTime(time) {
  return (
    Number.isInteger(time?.hour) &&
    Number.isInteger(time?.minute) &&
    time.hour >= 0 &&
    time.hour < 24 &&
    time.minute >= 0 &&
    time.minute < 60
  );
}

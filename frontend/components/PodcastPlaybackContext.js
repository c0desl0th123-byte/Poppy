import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { APP_AUDIO_MODE, lockScreenMetadata } from "../util/audioMode";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../theme/ThemeContext";
import { recordListeningTime } from "../util/http";
import { localDateString } from "../util/reviewQueue";

const PodcastPlaybackContext = createContext(null);
const STORAGE_KEY_PREFIX = "@poppy/podcast-mini-player/";
const PROGRESS_KEY_PREFIX = "@poppy/podcast-progress/";
let storageWrites = Promise.resolve();
// Listening time is sent in batches: every FLUSH_AFTER_MS of play, and
// whenever playback pauses or the app leaves the foreground.
const FLUSH_AFTER_MS = 30 * 1000;
// Status updates arrive every 500 ms while playing; a longer gap means the
// app was suspended, and only this much of it is counted.
const MAX_TICK_MS = 2000;
const MAX_REPORT_SECONDS = 3600;

function progressKey(userId, episodeUrl) {
  return `${PROGRESS_KEY_PREFIX}${encodeURIComponent(userId)}/${encodeURIComponent(episodeUrl)}`;
}

function queueStorageWrite(operation, description = "podcast mini player") {
  storageWrites = storageWrites.then(operation).catch((error) => {
    console.warn(`Unable to save ${description}:`, error);
  });
}

export function PodcastPlaybackProvider({ children }) {
  const { user } = useAuth();
  const { backendUserId } = useTheme();
  const userId = user?.uid;
  const backendUserIdRef = useRef(backendUserId);
  backendUserIdRef.current = backendUserId;
  const listeningRef = useRef({ sample: null, pendingMs: 0, day: null });
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const currentAudioUrlRef = useRef(null);
  const changeRef = useRef(0);
  const statusRef = useRef(status);
  statusRef.current = status;
  const replacedStatusRef = useRef(null);
  const progressRef = useRef(null);
  const lastProgressWriteRef = useRef({ time: 0, progress: null });
  const [savedPodcast, setSavedPodcast] = useState(null);
  const currentPodcast =
    savedPodcast && savedPodcast.userId === userId
      ? savedPodcast.podcast
      : null;

  const saveProgress = useCallback((progress) => {
    if (!progress) return;
    lastProgressWriteRef.current = { time: Date.now(), progress };
    queueStorageWrite(() =>
      AsyncStorage.setItem(
        progressKey(progress.userId, progress.episodeUrl),
        JSON.stringify({
          position: progress.position,
          duration: progress.duration,
        }),
      ),
      "podcast progress",
    );
  }, []);

  // Sends the listening time gathered so far. On failure it is kept and sent
  // with the next batch, as long as it is still the same day.
  const flushListening = useCallback((accountId = backendUserIdRef.current) => {
    const listening = listeningRef.current;
    const backendId = accountId;
    const seconds = Math.min(
      MAX_REPORT_SECONDS,
      Math.floor(listening.pendingMs / 1000),
    );
    if (!backendId || !listening.day || seconds < 1) return;

    const day = listening.day;
    listening.pendingMs -= seconds * 1000;
    recordListeningTime(backendId, day, seconds).catch((error) => {
      console.warn("Unable to save listening time:", error);
      // Only put it back if this is still the same account's tracker.
      if (listeningRef.current === listening && listening.day === day) {
        listening.pendingMs += seconds * 1000;
      }
    });
  }, []);

  const getSavedProgress = useCallback(async (episodeUrls) => {
    if (!userId) throw new Error("Sign in to view podcast progress.");
    await storageWrites;
    const values = await AsyncStorage.multiGet(
      episodeUrls.map((url) => progressKey(userId, url)),
    );
    const progress = Object.create(null);
    values.forEach(([, value], index) => {
      if (!value) return;
      const saved = JSON.parse(value);
      if (
        !Number.isFinite(saved?.position) ||
        saved.position < 0 ||
        !Number.isFinite(saved?.duration) ||
        saved.duration <= 0
      ) {
        throw new Error("Saved podcast progress is invalid.");
      }
      progress[episodeUrls[index]] = saved;
    });
    return progress;
  }, [userId]);

  useEffect(() => {
    let isCurrent = true;
    const change = ++changeRef.current;
    currentAudioUrlRef.current = null;
    setSavedPodcast(null);
    player.pause();
    player.clearLockScreenControls();

    if (userId) {
      async function restoreEpisode() {
        try {
          await storageWrites;
          const value = await AsyncStorage.getItem(STORAGE_KEY_PREFIX + userId);
          if (!isCurrent || changeRef.current !== change || !value) return;

          const podcast = JSON.parse(value);
          if (
            typeof podcast?.episode?.episodeUrl !== "string" ||
            !podcast.episode.episodeUrl
          ) {
            throw new Error("The saved podcast episode is invalid.");
          }

          replacedStatusRef.current = statusRef.current;
          player.replace(podcast.episode.episodeUrl);
          player.setActiveForLockScreen(
            true,
            lockScreenMetadata(podcast.channel, podcast.episode),
          );
          currentAudioUrlRef.current = podcast.episode.episodeUrl;
          setSavedPodcast({ userId, podcast });
          setAudioModeAsync(APP_AUDIO_MODE).catch((error) => {
            console.warn("Unable to configure podcast audio playback:", error);
          });
        } catch (error) {
          console.warn("Unable to restore the podcast mini player:", error);
        }
      }

      restoreEpisode();
    }

    return () => {
      saveProgress(progressRef.current);
      progressRef.current = null;
      isCurrent = false;
    };
  }, [player, userId, saveProgress]);

  const duration = Number.isFinite(status.duration) ? status.duration : 0;
  const position = status.didJustFinish ? duration : status.currentTime;
  const currentProgress =
    currentPodcast &&
    currentAudioUrlRef.current === currentPodcast.episode?.episodeUrl &&
    status !== replacedStatusRef.current &&
    status.isLoaded &&
    duration > 0 &&
    Number.isFinite(position) &&
    position >= 0 &&
    (status.playing ||
      status.didJustFinish ||
      position > 0 ||
      progressRef.current?.episodeUrl === currentPodcast.episode.episodeUrl)
      ? {
          userId,
          episodeUrl: currentPodcast.episode.episodeUrl,
          position: Math.min(position, duration),
          duration,
        }
      : null;

  useEffect(() => {
    if (!currentProgress) return;
    progressRef.current = currentProgress;
    const last = lastProgressWriteRef.current;
    const changed =
      last.progress?.userId !== currentProgress.userId ||
      last.progress?.episodeUrl !== currentProgress.episodeUrl ||
      last.progress?.position !== currentProgress.position ||
      last.progress?.duration !== currentProgress.duration;
    if (changed && (Date.now() - last.time >= 5000 || !status.playing || status.didJustFinish)) {
      saveProgress(currentProgress);
    }
  }, [currentProgress, status.playing, status.didJustFinish, saveProgress]);

  // Counts real playing time: wall-clock time between status updates while
  // the audio is playing and its position moves forward. Seeking or a paused
  // player adds nothing.
  useEffect(() => {
    const listening = listeningRef.current;
    const now = Date.now();
    const url = currentAudioUrlRef.current;
    const previous = listening.sample;
    listening.sample = {
      time: now,
      playing: status.playing,
      position: status.currentTime,
      url,
    };

    if (
      previous?.playing &&
      status.playing &&
      previous.url === url &&
      status.currentTime > previous.position
    ) {
      const today = localDateString();
      if (listening.day !== today) {
        flushListening();
        listening.day = today;
        listening.pendingMs = 0;
      }
      listening.pendingMs += Math.min(now - previous.time, MAX_TICK_MS);
    }

    if (
      listening.pendingMs >= FLUSH_AFTER_MS ||
      (previous?.playing && !status.playing)
    ) {
      flushListening();
    }
  }, [status, flushListening]);

  // When the account changes, send what the previous account listened to and
  // start a fresh tracker for the next one.
  useEffect(() => {
    const accountId = backendUserId;
    return () => {
      flushListening(accountId);
      listeningRef.current = { sample: null, pendingMs: 0, day: null };
    };
  }, [backendUserId, flushListening]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        saveProgress(progressRef.current);
        flushListening();
      }
    });
    return () => subscription.remove();
  }, [saveProgress, flushListening]);

  const loadEpisode = useCallback(
    (channel, episode) => {
      const audioUrl = episode?.episodeUrl;
      if (!audioUrl) {
        throw new Error("This episode does not provide a playable audio stream.");
      }

      if (!userId) {
        throw new Error("Sign in to play a podcast episode.");
      }

      changeRef.current += 1;
      if (currentAudioUrlRef.current !== audioUrl) {
        saveProgress(progressRef.current);
        progressRef.current = null;
        replacedStatusRef.current = statusRef.current;
        player.replace(audioUrl);
        currentAudioUrlRef.current = audioUrl;
      }
      // Lock-screen and Control Center controls while playing in the background.
      player.setActiveForLockScreen(true, lockScreenMetadata(channel, episode));

      const podcast = { channel, episode };
      setSavedPodcast((current) =>
        current?.userId === userId &&
        current.podcast?.episode?.episodeUrl === audioUrl
          ? current
          : { userId, podcast },
      );
      queueStorageWrite(() =>
        AsyncStorage.setItem(
          STORAGE_KEY_PREFIX + userId,
          JSON.stringify(podcast),
        ),
      );
    },
    [player, userId, saveProgress],
  );

  const clearEpisode = useCallback(() => {
    changeRef.current += 1;
    saveProgress(progressRef.current);
    flushListening();
    progressRef.current = null;
    player.pause();
    player.clearLockScreenControls();
    currentAudioUrlRef.current = null;
    setSavedPodcast(null);
    if (userId) {
      queueStorageWrite(() =>
        AsyncStorage.removeItem(STORAGE_KEY_PREFIX + userId),
      );
    }
  }, [player, userId, saveProgress, flushListening]);

  return (
    <PodcastPlaybackContext.Provider
      value={{ player, status, currentPodcast, currentProgress, getSavedProgress, loadEpisode, clearEpisode }}
    >
      {children}
    </PodcastPlaybackContext.Provider>
  );
}

export function usePodcastPlayback() {
  const context = useContext(PodcastPlaybackContext);
  if (!context) {
    throw new Error(
      "usePodcastPlayback must be used inside PodcastPlaybackProvider.",
    );
  }
  return context;
}

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import { speechLanguage, translateSentence } from "../util/http";

// Translations already fetched this session, so reopening a sentence is instant.
const translationCache = new Map();

const NORMAL_RATE = 0.9;
const SLOW_RATE = 0.6;

// Bottom sheet for one sentence of a story: its translation into the
// learner's native language, and buttons to hear it at normal or slow speed.
export default function SentenceSheet({
  sentence,
  language,
  userId,
  voice,
  isDarkMode,
  onClose,
}) {
  const cacheKey = `${language}|${sentence}`;
  const [result, setResult] = useState(() => translationCache.get(cacheKey));
  const [errorMessage, setErrorMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(!translationCache.has(cacheKey));
  const [playingRate, setPlayingRate] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const speakSession = useRef(0);

  useEffect(() => {
    const cached = translationCache.get(cacheKey);
    if (cached) {
      setResult(cached);
      setIsLoading(false);
      setErrorMessage(null);
      return undefined;
    }

    let active = true;
    setIsLoading(true);
    setErrorMessage(null);
    translateSentence(userId, sentence, language)
      .then((response) => {
        translationCache.set(cacheKey, response);
        if (active) setResult(response);
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cacheKey, sentence, language, userId, attempt]);

  const stopSpeaking = useCallback(() => {
    speakSession.current += 1;
    setPlayingRate(null);
    Speech.stop().catch(() => {});
  }, []);

  // Stop the sentence when the sheet closes or switches to another sentence.
  useEffect(() => stopSpeaking, [sentence, stopSpeaking]);

  async function speak(rate) {
    if (playingRate === rate) {
      stopSpeaking();
      return;
    }
    const session = ++speakSession.current;
    const finish = () => {
      if (speakSession.current === session) setPlayingRate(null);
    };
    setPlayingRate(rate);
    try {
      await Speech.stop();
      Speech.speak(sentence, {
        language: speechLanguage(language),
        voice,
        rate,
        onDone: finish,
        onStopped: finish,
        onError: (error) => {
          console.warn("Failed to read the sentence aloud:", error);
          finish();
        },
      });
    } catch (error) {
      console.warn("Failed to read the sentence aloud:", error);
      finish();
    }
  }

  function close() {
    stopSpeaking();
    onClose();
  }

  const surface = isDarkMode ? "#1F2937" : "#FFFCF5";
  const textColor = isDarkMode ? "#F9FAFB" : "#203B32";
  const mutedColor = isDarkMode ? "#CBD5E1" : "#6B5B45";

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <Pressable
        style={styles.backdrop}
        onPress={close}
        accessibilityLabel="Close sentence translation"
      />
      <View style={[styles.sheet, { backgroundColor: surface }]}>
        <View style={styles.handle} />
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
        >
          <Text style={[styles.sentence, { color: textColor }]} selectable>
            {sentence}
          </Text>

          <View style={styles.divider} />

          <Text style={[styles.label, { color: mutedColor }]}>
            {result?.targetLanguage
              ? `In ${result.targetLanguage}`
              : "Translation"}
          </Text>
          {isLoading ? (
            <ActivityIndicator
              style={styles.loading}
              color={textColor}
              accessibilityLabel="Translating"
            />
          ) : errorMessage ? (
            <View>
              <Text style={styles.error}>{errorMessage}</Text>
              <TouchableOpacity
                onPress={() => setAttempt((value) => value + 1)}
                accessibilityRole="button"
              >
                <Text style={[styles.retry, { color: textColor }]}>
                  Try again
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text
              style={[styles.translation, { color: textColor }]}
              selectable
            >
              {result?.translation}
            </Text>
          )}
        </ScrollView>

        <View style={styles.actions}>
          <SpeakButton
            icon={playingRate === NORMAL_RATE ? "stop" : "volume-high"}
            label={playingRate === NORMAL_RATE ? "Stop" : "Play"}
            onPress={() => speak(NORMAL_RATE)}
          />
          <SpeakButton
            icon={playingRate === SLOW_RATE ? "stop" : "tortoise"}
            label={playingRate === SLOW_RATE ? "Stop" : "Slow"}
            onPress={() => speak(SLOW_RATE)}
          />
          <TouchableOpacity
            style={styles.closeButton}
            onPress={close}
            accessibilityRole="button"
          >
            <Text style={[styles.closeText, { color: mutedColor }]}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function SpeakButton({ icon, label, onPress }) {
  return (
    <TouchableOpacity
      style={styles.speakButton}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        label === "Stop" ? "Stop reading the sentence" : `${label} the sentence`
      }
    >
      <MaterialCommunityIcons name={icon} size={22} color="#203B32" />
      <Text style={styles.speakText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
  },
  sheet: {
    maxHeight: "65%",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  handle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    marginBottom: 14,
    borderRadius: 3,
    backgroundColor: "#D6CBB8",
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    paddingBottom: 8,
  },
  sentence: {
    fontSize: 22,
    lineHeight: 32,
    fontWeight: "600",
  },
  divider: {
    height: 1,
    marginVertical: 14,
    backgroundColor: "rgba(128, 128, 128, 0.3)",
  },
  label: {
    marginBottom: 6,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  translation: {
    fontSize: 18,
    lineHeight: 26,
  },
  loading: {
    alignSelf: "flex-start",
    marginVertical: 6,
  },
  error: {
    color: "#C2410C",
    fontSize: 15,
    lineHeight: 21,
  },
  retry: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: "800",
    textDecorationLine: "underline",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
  },
  speakButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderBottomWidth: 3,
    borderBottomColor: "#DFAE24",
    backgroundColor: "#FFD044",
  },
  speakText: {
    color: "#203B32",
    fontSize: 16,
    fontWeight: "800",
  },
  closeButton: {
    minHeight: 48,
    justifyContent: "center",
    marginLeft: "auto",
    paddingHorizontal: 8,
  },
  closeText: {
    fontSize: 16,
    fontWeight: "700",
  },
});

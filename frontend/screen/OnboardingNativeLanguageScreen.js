import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  ActivityIndicator,
  Image,
  ImageBackground,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { getAllLanguages } from "../util/http";
import useOnboardingSwipeBackToLogin from "../util/useOnboardingSwipeBackToLogin";
import { useTheme } from "../theme/ThemeContext";
import { useOnboardingSelections } from "../context/OnboardingSelectionContext";

export default function OnboardingNativeLanguageScreen({ navigation, route }) {
  const runAllowedNavigation = useOnboardingSwipeBackToLogin(navigation);
  const { theme } = useTheme();
  const { selections, setSelection } = useOnboardingSelections();
  const [languages, setLanguages] = useState([]);
  const [selectedLanguage, setSelectedLanguage] = useState(
    selections.nativeLanguage,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentOffset = useRef(new Animated.Value(20)).current;
  const backPressScale = useRef(new Animated.Value(1)).current;

  useFocusEffect(
    useCallback(() => {
      contentOpacity.setValue(0);
      contentOffset.setValue(20);

      const animation = Animated.parallel([
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(contentOffset, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }),
      ]);

      animation.start();

      return () => animation.stop();
    }, [contentOffset, contentOpacity]),
  );

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setErrorMessage(null);

    getAllLanguages()
      .then((availableLanguages) => {
        if (isCurrent) setLanguages(availableLanguages);
      })
      .catch((error) => {
        if (isCurrent) setErrorMessage(error.message);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [retryCount]);

  function animateBackButton() {
    Animated.sequence([
      Animated.timing(backPressScale, {
        toValue: 0.86,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.timing(backPressScale, {
        toValue: 1,
        duration: 140,
        useNativeDriver: true,
      }),
    ]).start();
  }

  function goBack() {
    if (isTransitioning) return;

    animateBackButton();
    setTimeout(() => runAllowedNavigation(() => navigation.goBack()), 110);
  }

  function continueToSignUp() {
    if (isTransitioning) return;

    setIsTransitioning(true);
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(contentOffset, {
        toValue: -20,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => {
      navigation.navigate("OnboardingDailyReadingGoalScreen", {
        selectedLearningLanguage: route.params?.selectedLearningLanguage,
        nativeLanguage: selectedLanguage,
      });
    });
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.screen}>
        <View style={styles.topBar}>
          <Animated.View style={{ transform: [{ scale: backPressScale }] }}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Back to native language"
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={28}
                color="#203B32"
              />
            </TouchableOpacity>
          </Animated.View>
          <View
            style={[styles.progressTrack]}
            accessibilityRole="progressbar"
            accessibilityLabel="Onboarding step 2 of 7"
            accessibilityValue={{ min: 0, max: 7, now: 2 }}
          >
            <View style={[styles.progressFill, { width: "28.57%" }]} />
          </View>
        </View>

        <View style={styles.prompt}>
          <Image
            source={require("../assets/images/masot/poppy_raincoatquestion.png")}
            style={styles.mascot}
            resizeMode="contain"
            fadeDuration={0}
            accessibilityLabel="Bubbles"
          />
          <Animated.View
            style={[
              styles.speechBubbleAnimated,
              {
                opacity: contentOpacity,
                transform: [{ translateX: contentOffset }],
              },
            ]}
          >
            <View style={styles.speechBubble}>
              <View style={styles.speechBubbleTail} />
              <Text style={styles.speechBubbleText}>
                Which language would you like to learn?
              </Text>
            </View>
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.content,
            {
              opacity: contentOpacity,
              transform: [{ translateX: contentOffset }],
            },
          ]}
        >
          <Text style={styles.heading}>I want to learn...</Text>

          {isLoading ? (
            <View style={styles.messageContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text
                style={[
                  styles.messageText,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Loading languages...
              </Text>
            </View>
          ) : errorMessage ? (
            <View style={styles.messageContainer}>
              <Text
                style={[styles.messageText, { color: theme.colors.danger }]}
              >
                {errorMessage}
              </Text>
              <TouchableOpacity
                onPress={() => setRetryCount((count) => count + 1)}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.retryText,
                    { color: theme.colors.primaryDark },
                  ]}
                >
                  Try again
                </Text>
              </TouchableOpacity>
            </View>
          ) : languages.length === 0 ? (
            <View style={styles.messageContainer}>
              <Text
                style={[
                  styles.messageText,
                  { color: theme.colors.textSecondary },
                ]}
              >
                No languages are available to learn yet.
              </Text>
            </View>
          ) : (
            <ScrollView
              style={styles.languageList}
              contentContainerStyle={styles.languageListContent}
              showsVerticalScrollIndicator={false}
            >
              {languages.map((language) => {
                const isSelected = selectedLanguage?.id === language.id;

                return (
                  <TouchableOpacity
                    key={language.id}
                    style={[
                      styles.languageRow,
                      isSelected && styles.languageRowSelected,
                    ]}
                    onPress={() => {
                      setSelectedLanguage(language);
                      setSelection("nativeLanguage", language);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Select ${language.language} as the language you want to learn`}
                  >
                    <Text style={styles.languageFlag}>
                      {language.countryFlag}
                    </Text>
                    <Text style={styles.languageName}>{language.language}</Text>
                    {isSelected ? (
                      <MaterialCommunityIcons
                        name="check"
                        size={19}
                        color="#203B32"
                        style={styles.selectionCheck}
                      />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </Animated.View>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.continueButton,
              (!selectedLanguage ||
                isLoading ||
                Boolean(errorMessage) ||
                isTransitioning) &&
                styles.continueDisabled,
            ]}
            onPress={continueToSignUp}
            disabled={
              !selectedLanguage ||
              isLoading ||
              Boolean(errorMessage) ||
              isTransitioning
            }
            accessibilityRole="button"
            accessibilityLabel="Continue to create your account"
          >
            <Text style={styles.continueText}>CONTINUE</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#000000" },
  backgroundImage: {
    ...StyleSheet.absoluteFill,
  },
  screen: { flex: 1, backgroundColor: "transparent" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingHorizontal: 24,
    paddingTop: 4,
    paddingBottom: 0,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    borderWidth: 2,
    elevation: 3,
  },
  progressTrack: {
    flex: 1,
    height: 18,
    overflow: "hidden",
    borderRadius: 999,
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  prompt: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 0,
    paddingRight: 12,
    marginTop: 0,
    marginBottom: 8,
    minHeight: 224,
  },
  mascot: {
    width: "40%",
    height: 225,
    marginTop: 10,
  },
  speechBubbleAnimated: {
    flex: 1,
  },
  speechBubble: {
    position: "relative",

    minHeight: 176,
    justifyContent: "center",
    marginLeft: 4,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderWidth: 4,
    borderRadius: 28,
  },
  speechBubbleTail: {
    position: "absolute",
    left: -13,
    top: "48%",
    width: 23,
    height: 23,
    borderLeftWidth: 4,
    borderBottomWidth: 4,
    transform: [{ rotate: "45deg" }],
  },
  speechBubbleText: {
    color: "#203B32",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
  },
  content: {
    flex: 1,
  },
  heading: {
    marginHorizontal: 22,
    marginBottom: 12,
    color: "#18382F",
    fontSize: 22,
    fontWeight: "900",
    textShadowColor: "rgba(255, 252, 245, 0.9)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  languageList: { flex: 1 },
  languageListContent: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    gap: 10,
  },
  languageRow: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: "#EAE4D9",
    borderRadius: 22,
    backgroundColor: "rgba(255, 253, 248, 0.96)",
    shadowColor: "#5B4932",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  languageRowSelected: {
    backgroundColor: "rgba(255, 244, 202, 0.96)",
  },
  languageFlag: {
    width: 58,
    fontSize: 32,
  },
  languageName: {
    flex: 1,
    marginLeft: 10,
    color: "#203B32",
    fontSize: 18,
    fontWeight: "800",
  },
  selectionCheck: {
    width: 34,
    height: 34,
    lineHeight: 34,
    textAlign: "center",
    borderRadius: 17,
    overflow: "hidden",
  },
  messageContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  messageText: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  retryText: {
    marginTop: 16,
    fontSize: 14,
    fontWeight: "800",
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 14,
  },
  continueButton: {
    minHeight: 70,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 25,
    borderBottomWidth: 4,
  },
  continueDisabled: { opacity: 0.45 },
  continueText: {
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 1.3,
  },
});

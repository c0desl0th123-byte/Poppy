import {
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";

export default function WelcomeScreen({ navigation }) {
  const { height } = useWindowDimensions();
  const compactLayout = height < 750;

  return (
    <SafeAreaView style={[styles.safeArea, styles.welcomeSafeArea]}>
      <View style={styles.transitionLayer}>
        <ScrollView contentContainerStyle={styles.welcomeScreen}>
          <View style={styles.welcomeHero}>
            <View style={styles.welcomeImageWrapper}>
              <Image
                source={require("../assets/images/masot/poppy_loadingscreen.png")}
                style={[
                  styles.welcomeHeroImage,
                  compactLayout && styles.compactWelcomeHeroImage,
                ]}
                resizeMode="cover"
                accessible={false}
              />
              <Svg
                width={compactLayout ? 57 : 90}
                height={compactLayout ? 57 : 90}
                viewBox="0 0 90 90"
                style={styles.welcomeScribble}
                pointerEvents="none"
                accessible={false}
              >
                <Path
                  d="M5 25 L25 5 L10 33 L32 9 L15 40 L39 14 L21 47 L45 20 L28 53 L52 27 L35 60 L59 34 L42 67 L66 41 L49 74 L73 48 L56 81 L80 55"
                  fill="none"
                  stroke="#1ED760"
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>
            <Text style={styles.welcomeTitle}>
              Have fun learning.{"\n\n"}
              From your favorite Stories and Podcasts.
            </Text>
          </View>

          <View style={styles.welcomeActions}>
            <TouchableOpacity
              style={styles.welcomePrimaryButton}
              onPress={() =>
                navigation.navigate("OnboardingLearningLanguageScreen")
              }
              accessibilityRole="button"
              accessibilityLabel="Get started and create an account"
            >
              <Text style={styles.welcomePrimaryText}>Get started</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.welcomeSecondaryButton}
              onPress={() => navigation.navigate("Login")}
              accessibilityRole="button"
              accessibilityLabel="I already have an account"
            >
              <Text style={styles.welcomeSecondaryText}>
                I already have an account
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "transparent" },
  welcomeSafeArea: { backgroundColor: "#000000" },
  transitionLayer: { flex: 1 },
  welcomeScreen: {
    flexGrow: 1,
    justifyContent: "space-between",
    paddingHorizontal: 28,
    paddingTop: 24,
    paddingBottom: 28,
  },
  welcomeHero: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
  },
  welcomeImageWrapper: {
    position: "relative",
  },
  welcomeScribble: {
    position: "absolute",
    top: -12,
    right: -18,
  },
  welcomeHeroImage: {
    width: 200,
    height: 200,
    borderRadius: 100,
  },
  compactWelcomeHeroImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  welcomeTitle: {
    maxWidth: 420,
    marginTop: 24,
    color: "#FFFFFF",
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    lineHeight: 38,
    textAlign: "center",
  },
  welcomeActions: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    gap: 12,
  },
  welcomePrimaryButton: {
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "#1ED760",
  },
  welcomePrimaryText: {
    color: "#000000",
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    textAlign: "center",
  },
  welcomeSecondaryButton: {
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999,
    borderColor: "#727272",
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: "transparent",
  },
  welcomeSecondaryText: {
    color: "#FFFFFF",
    fontFamily: "Inter_700Bold",
    fontSize: 16,
    textAlign: "center",
  },
});

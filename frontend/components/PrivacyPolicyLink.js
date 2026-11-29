import { Text, TouchableOpacity } from "react-native";
import { openPrivacyPolicy } from "../util/privacyPolicy";

export default function PrivacyPolicyLink({ color, style }) {
  return (
    <TouchableOpacity
      style={style}
      onPress={() => {
        void openPrivacyPolicy();
      }}
      accessibilityRole="link"
      accessibilityLabel="Privacy Policy"
    >
      <Text style={{ color, textAlign: "center" }}>Privacy Policy</Text>
    </TouchableOpacity>
  );
}

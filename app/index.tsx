import { View } from "react-native";
import LoginScreen from "./auth/sign-in/index";

export default function WelcomeScreen() { // Badilisha jina la component hii
  return (
    <View style={{ flex: 1 }}>
      <LoginScreen />
    </View>
  );
}
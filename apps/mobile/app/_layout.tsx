import "../global.css";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Stack } from "expo-router";

const webClientId = Constants.expoConfig?.extra?.googleWebClientId;
if (webClientId && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) {
  // Expo Go does not include the native Google Sign-In module.
  const { GoogleSignin } = require("@react-native-google-signin/google-signin");
  GoogleSignin.configure({ webClientId });
}

export default function Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

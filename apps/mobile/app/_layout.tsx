import { LogSheetProvider } from "@/modules/problems/components/LogAttempt";
import ProgressProvider from "@/modules/problems/progress";
import "../global.css";
import SignInScreen from "@/modules/auth/screens/SignInScreen";
import colors from "@/modules/common/theme/colors.json";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function Layout() {
  return (
    <SignInScreen>
      <StatusBar style="light" />
      <ProgressProvider>
        <LogSheetProvider>
          <Stack screenOptions={{
            headerStyle: { backgroundColor: colors.canvas },
            headerTintColor: colors.ink,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.canvas },
          }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="problems/[id]" options={{ title: "Problem details" }} />
          </Stack>
        </LogSheetProvider>
      </ProgressProvider>
    </SignInScreen>
  );
}

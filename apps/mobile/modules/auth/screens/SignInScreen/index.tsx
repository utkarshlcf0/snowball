import colors from "@/modules/common/theme/colors.json";
import LoopMark from "@/modules/common/components/LoopMark";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TurboModuleRegistry, View } from "react-native";
import { SessionContext } from "../../session/context";
import { createSession, endSession, restoreSession, type Session } from "../../session";

const webClientId = Constants.expoConfig?.extra?.googleWebClientId;
// The Google package calls getEnforcing at import time. Check the installed binary first.
const google: typeof import("@react-native-google-signin/google-signin") | null =
  webClientId && TurboModuleRegistry.get("RNGoogleSignin")
    ? require("@react-native-google-signin/google-signin")
    : null;
google?.GoogleSignin.configure({ webClientId });

function signInUnavailableMessage() {
  if (isRunningInExpoGo()) return "Google sign-in requires Loop Dev. Open this project in the development app.";
  if (!webClientId) return "Google sign-in isn’t configured for this build.";
  return "This build is missing Google sign-in. Install the latest Loop Dev APK.";
}

export default function SignInScreen({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [startup, setStartup] = useState<"loading" | "ready" | "failed">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (startup !== "loading") return;
    let active = true;
    restoreSession().then(
      restored => {
        if (!active) return;
        setSession(restored);
        setStartup("ready");
      },
      () => {
        if (active) setStartup("failed");
      },
    );
    return () => {
      active = false;
    };
  }, [startup]);

  async function signIn() {
    if (!google || busy) return;
    setBusy(true);
    setError("");
    let message = "Google sign-in failed. Check Google Play services and try again.";
    try {
      await google.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await google.GoogleSignin.signIn();
      if (result.type === "cancelled") return;
      if (!result.data.idToken) {
        setError("Google didn’t return an ID token. Check the Web client ID.");
        return;
      }
      message = __DEV__
        ? "Loop couldn’t sign you in. Check the API and ADB connection, then try again."
        : "Loop couldn’t sign you in. Check your connection and try again.";
      setSession(await createSession(result.data.idToken));
    } catch (cause) {
      if (google.isErrorWithCode(cause) && cause.code === google.statusCodes.SIGN_IN_CANCELLED) return;
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await endSession();
      setSession(null);
    } catch {
      setError("Couldn’t finish signing out. Check your connection and retry.");
      setBusy(false);
      return;
    }

    try {
      await google?.GoogleSignin.signOut();
    } catch {
      setError("Signed out of Loop. Google may remember your account.");
    } finally {
      setBusy(false);
    }
  }

  if (session) {
    return (
      <SessionContext.Provider
        key={session.user.id}
        value={{ session, onSessionChange: setSession, onSignOut: signOut, signingOut: busy, signOutError: error }}
      >
        {children}
      </SessionContext.Provider>
    );
  }

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ flexGrow: 1 }}>
      <StatusBar style="light" />
      <View className="flex-1 items-center justify-center px-6 py-16">
        <LoopMark width={192} />
        <Text className="mt-3 text-center text-lg text-muted">Solve. Revisit. Master.</Text>
        <View className="mt-12 w-full max-w-sm items-center">
          {startup === "loading" ? (
            <ActivityIndicator color={colors.accent} accessibilityLabel="Restoring session" />
          ) : startup === "failed" ? (
            <>
              <Text accessibilityRole="alert" className="text-center text-subtle">
                {__DEV__
                  ? "Couldn’t restore your session. Check the API and ADB connection."
                  : "Couldn’t restore your session. Check your connection."}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setStartup("loading")}
                className="mt-5 rounded-full bg-accent px-8 py-3 active:bg-highlight"
              >
                <Text className="text-base font-semibold text-canvas">Retry</Text>
              </Pressable>
            </>
          ) : google ? (
            <google.GoogleSigninButton
              size={google.GoogleSigninButton.Size.Wide}
              color="light"
              style={{ width: "100%" }}
              disabled={busy}
              onPress={signIn}
            />
          ) : (
            <Text className="text-center text-subtle">
              {signInUnavailableMessage()}
            </Text>
          )}
          {busy && <ActivityIndicator className="mt-5" color={colors.accent} accessibilityLabel="Signing in" />}
          {error && (
            <Text accessibilityRole="alert" className="mt-5 text-center text-rose-300">{error}</Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

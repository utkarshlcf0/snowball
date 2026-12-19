import { Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";

export default function SetupScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-slate-950 px-6">
      <StatusBar style="light" />
      <View className="mb-6 h-16 w-16 items-center justify-center rounded-full bg-sky-300">
        <View className="h-9 w-9 rounded-full bg-white" />
      </View>
      <Text className="text-4xl font-bold tracking-tight text-white">Snowball</Text>
      <Text className="mt-3 text-base text-sky-200">Ready for practice</Text>
    </View>
  );
}

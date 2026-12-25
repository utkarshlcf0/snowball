import colors from "@/modules/common/theme/colors.json";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router/js-tabs";

export default function TabLayout() {
  return (
    <Tabs
      backBehavior="firstRoute"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen name="index" options={{
        title: "Home",
        tabBarIcon: ({ size, focused }) => (
          <Ionicons name={focused ? "home" : "home-outline"} color={focused ? colors.accent : colors.muted} size={size} />
        ),
      }} />
      <Tabs.Screen name="problems" options={{
        title: "Problems",
        tabBarIcon: ({ size, focused }) => <Ionicons name="code-slash" color={focused ? colors.accent : colors.muted} size={size} />,
      }} />
    </Tabs>
  );
}

import colors from "@/modules/common/theme/colors.json";
import { useEffect } from "react";
import { Image, View } from "react-native";
import Animated, {
  cancelAnimation, Easing, type SharedValue, useAnimatedStyle, useReducedMotion,
  useSharedValue, withRepeat, withTiming,
} from "react-native-reanimated";

// Cubic curves from assets/loop.svg, centered and displayed at quarter scale.
const curves = [
  [59, 134, 112, 134, 144, 42, 197, 42],
  [197, 42, 252, 42, 252, 134, 197, 134],
  [197, 134, 144, 134, 112, 42, 59, 42],
  [59, 42, 4, 42, 4, 134, 59, 134],
];

function TrailDot({ progress, index }: { progress: SharedValue<number>; index: number }) {
  const style = useAnimatedStyle(() => {
    const step = (progress.value + curves.length - index * 0.075) % curves.length;
    const segment = Math.floor(step);
    const t = step - segment;
    const u = 1 - t;
    const [x0, y0, x1, y1, x2, y2, x3, y3] = curves[segment];
    const x = u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3;
    const y = u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3;
    return { transform: [{ translateX: (x - 128) / 4 }, { translateY: (y - 88) / 4 }] };
  });
  return (
    <Animated.View style={[{
      position: "absolute", width: 8, height: 8, borderRadius: 4,
      backgroundColor: colors.accent, opacity: 1 - index / 16,
    }, style]} />
  );
}

export default function InfinityLoader() {
  const progress = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    progress.value = withRepeat(withTiming(curves.length, { duration: 1400, easing: Easing.linear }), -1);
    return () => cancelAnimation(progress);
  }, [progress, reducedMotion]);

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading dashboard"
      className="flex-1 items-center justify-center" style={{ minHeight: 80 }}>
      {/* Undo the tilt baked into the logo so the loader sits horizontally. */}
      <Image source={require("../../../../../../assets/loop.png")}
        style={{ width: 64, height: 44, transform: [{ rotate: "16deg" }], tintColor: reducedMotion ? colors.accent : colors.track }} />
      {!reducedMotion && (
        <View style={{ position: "absolute", width: 64, height: 44, alignItems: "center", justifyContent: "center" }}>
          {Array.from({ length: 16 }, (_, index) => (
            <TrailDot key={index} progress={progress} index={index} />
          ))}
        </View>
      )}
    </View>
  );
}

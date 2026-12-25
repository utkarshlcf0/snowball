import { Image } from "react-native";

export default function LoopMark({ width }: { width: number }) {
  return (
    <Image
      accessible
      accessibilityLabel="Loop"
      source={require("../../../../assets/wordmark.png")}
      style={{ width, height: width * 224 / 512 }}
    />
  );
}

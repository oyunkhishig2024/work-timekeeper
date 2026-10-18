import { Component, type ReactNode } from "react";
import { Text, View } from "react-native";
import { mn } from "@/i18n/mn";
import { diag } from "@/platform/runtime";
import { Button, colors } from "@/screens/ui";

type State = { failed: boolean };

/** Catches a crash while drawing a screen and shows a calm screen with a retry button instead of a white screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error) {
    // the diagnostics log is local to the phone; only the error name is written (the message may hold personal data)
    void diag.log(`screen crashed: ${error.name}`);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          padding: 24,
          gap: 12,
          backgroundColor: colors.bg,
        }}
      >
        <Text style={{ fontSize: 20, fontWeight: "600", color: colors.text }}>
          {mn.crash.title}
        </Text>
        <Text style={{ color: colors.muted }}>{mn.crash.body}</Text>
        <Button label={mn.common.retry} onPress={() => this.setState({ failed: false })} />
      </View>
    );
  }
}

import { Redirect } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Body, GhostButton, PrimaryButton, Screen, Title } from "../components/ui";
import { useAuth } from "../lib/AuthProvider";
import { spacing } from "../lib/theme";

export default function ConnectionErrorScreen() {
  const { retryConnection, signOut, connectionError, accountLinked } = useAuth();
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    try {
      await retryConnection();
    } finally {
      setRetrying(false);
    }
  };

  // Reconnected: the entry route works out where they belong.
  if (!connectionError) return <Redirect href="/" />;

  return (
    <Screen>
      <View style={styles.stack}>
        <Title>We couldn&rsquo;t reach The Neighbourhood.</Title>
        <Body muted>{connectionError}</Body>
        <PrimaryButton title="Try again" onPress={() => void retry()} loading={retrying} />
        {/* Never offered to a family with no sign-in attached: signing out
            would lock them out for good over a passing network problem. */}
        {accountLinked ? (
          <GhostButton title="Sign out" onPress={signOut} />
        ) : (
          <Body muted>Your family&rsquo;s record is still safe. Please don&rsquo;t remove the app.</Body>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
});

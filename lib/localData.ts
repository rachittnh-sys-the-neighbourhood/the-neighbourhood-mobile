import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Removes everything this app cached on the device: plans, onboarding
 * answers, one-time flags. Supabase's own session key isn't ours
 * and is cleared by signing out (see clearStoredSession for when it isn't).
 */
export async function clearLocalFamilyData(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((key) => key.startsWith("tn.") || key.startsWith("neighbourhood.")));
}

/**
 * Drops the stored sign-in from this device. supabase.auth.signOut() keeps
 * it whenever the server can't be reached, which would leave a parent signed
 * in after "Sign out", or holding a login for an account just deleted.
 */
export async function clearStoredSession(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((key) => /^sb-.+-auth-token/.test(key)));
}

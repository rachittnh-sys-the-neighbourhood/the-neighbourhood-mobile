/**
 * The one place unexpected errors go. Console-only until a crash-reporting
 * provider is chosen; wire its capture call in here and nothing else has
 * to change. Never pass a child's name, notes or health answers.
 */
export function reportError(error: unknown, where: string): void {
  console.error(`[${where}]`, error);
}

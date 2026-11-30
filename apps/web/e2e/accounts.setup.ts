/** Démarre la pile isolée (apps/api/scripts/e2e-stack.mjs) ; l'arrêt est renvoyé à Playwright. */
export default async function setup(): Promise<() => Promise<void>> {
  const stackUrl = new URL("../../api/scripts/e2e-stack.mjs", import.meta.url).href;
  const { startE2eStack } = (await import(stackUrl)) as { startE2eStack: () => Promise<() => Promise<void>> };
  return startE2eStack();
}

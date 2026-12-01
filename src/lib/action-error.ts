/**
 * For `catch` blocks in server actions: lets Next.js redirects (e.g. an expired
 * session sending you to /login) pass through, and turns real errors into a message.
 */
export function actionError(e: unknown): { error: string } {
  const digest = typeof e === "object" && e !== null && "digest" in e ? String((e as { digest: unknown }).digest) : "";
  if (digest.startsWith("NEXT_REDIRECT")) throw e;
  return { error: e instanceof Error ? e.message : "Something went wrong." };
}

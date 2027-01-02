/**
 * Whether a sign-in notice is about someone else than before. Supabase sends SIGNED_IN each time a tab comes back into
 * view, and another notice each time it renews a token. Neither is a new sign-in, and a page that reloads on them loses
 * the reader's place. `known` is undefined until the first notice, null for nobody.
 */
export function signInChanged(known: string | null | undefined, next: string | null): boolean {
  return known === undefined || known !== next
}

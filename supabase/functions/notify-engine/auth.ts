/** Aceita apenas `Bearer <segredo>` para um dos segredos de servidor configurados. */
export function isAuthorized(header: string | null, secrets: Array<string | undefined>): boolean {
  return secrets.some((secret) => Boolean(secret) && header === `Bearer ${secret}`)
}

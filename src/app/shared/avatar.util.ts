export function resolveAvatarUrl(avatar: unknown): string | null {
  const candidate =
    typeof avatar === 'string'
      ? avatar.trim()
      : avatar && typeof avatar === 'object' && 'url' in avatar && typeof (avatar as { url?: unknown }).url === 'string'
        ? (avatar as { url: string }).url.trim()
        : '';

  if (!candidate) {
    return null;
  }

  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

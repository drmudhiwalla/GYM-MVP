// Shared phone & slug normalization helpers (client + server + CLI safe).

/**
 * Normalizes a phone/WhatsApp string to digits-only international format (defaulting 10-digit numbers to India 91).
 * Examples:
 *   "+91 98765-43210" -> "919876543210"
 *   "09876543210"     -> "919876543210"
 *   "9876543210"      -> "919876543210"
 */
export function normalizePhoneDigits(raw: string): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits.slice(0, 20);
}

/** Converts a gym display name into a URL-safe slug (e.g. "Apex Gym" -> "apex-gym"). */
export function toGymSlug(name: string): string {
  const base = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return base || 'gym';
}

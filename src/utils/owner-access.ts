/**
 * Local owner-entry password for the offline/preview admin dashboard.
 *
 * There is no backend to verify against in offline preview mode, so the
 * owner creates an admin password on first use. Only a salted SHA-256 hash
 * is stored on the device (localStorage) — never the password itself, and
 * never any hardcoded secret in code (the repo is public).
 */

const OWNER_PASS_KEY = 'fekra_owner_pass_hash';

interface StoredOwnerPass {
  salt: string; // hex
  hash: string; // hex SHA-256 of `${salt}:${password}`
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function readStored(): StoredOwnerPass | null {
  try {
    const raw = localStorage.getItem(OWNER_PASS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      parsed.salt.length > 0 &&
      parsed.hash.length > 0
    ) {
      return parsed as StoredOwnerPass;
    }
    return null;
  } catch {
    return null;
  }
}

/** True once the owner has created an admin password on this device. */
export function hasOwnerPassword(): boolean {
  return readStored() !== null;
}

/** Create/replace the admin password. Stores only a salted hash. */
export async function setOwnerPassword(password: string): Promise<void> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const salt = bytesToHex(saltBytes);
  const hash = await sha256Hex(`${salt}:${password}`);
  const stored: StoredOwnerPass = { salt, hash };
  localStorage.setItem(OWNER_PASS_KEY, JSON.stringify(stored));
}

/** Verify a password attempt against the stored salted hash. */
export async function verifyOwnerPassword(password: string): Promise<boolean> {
  const stored = readStored();
  if (!stored) return false;
  const hash = await sha256Hex(`${stored.salt}:${password}`);
  // Constant-time-ish comparison for equal-length hex strings.
  if (hash.length !== stored.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) {
    diff |= hash.charCodeAt(i) ^ stored.hash.charCodeAt(i);
  }
  return diff === 0;
}

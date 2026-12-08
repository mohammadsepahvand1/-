import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

// In-memory runtime fallback key (never hardcoded, never logged)
const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32);
const RUNTIME_SESSION_SECRET = crypto.randomBytes(32);

function getEncryptionKey(): Buffer {
  const envKey = process.env.KASIT_ENCRYPTION_KEY;
  if (envKey && envKey.trim().length >= 16) {
    return crypto.createHash('sha256').update(envKey.trim()).digest();
  }
  return RUNTIME_FALLBACK_SECRET;
}

export function getSessionSecret(): Buffer {
  const envKey = process.env.KASIT_ENCRYPTION_KEY;
  if (envKey && envKey.trim().length >= 16) {
    return crypto.createHash('sha256').update(`session:${envKey.trim()}`).digest();
  }
  return RUNTIME_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function encryptSecret(plaintext: string): string {
  if (!plaintext) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload: string): string {
  if (!payload) return '';
  const parts = payload.split(':');
  if (parts.length !== 3) return '';
  try {
    const [ivHex, tagHex, encHex] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function maskStreamKey(key: string): string {
  if (!key) return '';
  if (key.length <= 6) return '••••••';
  return `${key.slice(0, 3)}••••••••${key.slice(-3)}`;
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function createSignedDownloadToken(resourceId: string, userId: string, ttlSeconds = 300): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${resourceId}.${userId}.${exp}`;
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySignedDownloadToken(token: string, resourceId: string): { valid: boolean; userId?: string } {
  const parts = token.split('.');
  if (parts.length !== 4) return { valid: false };
  const [rid, uid, expStr, sig] = parts;
  if (rid !== resourceId) return { valid: false };
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) return { valid: false };
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${rid}.${uid}.${expStr}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { valid: false };
  return { valid: true, userId: uid };
}

function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.toLowerCase().trim();
  if (cleaned === '::1' || cleaned === '::' || cleaned.startsWith('fc') || cleaned.startsWith('fd') || cleaned.startsWith('fe80')) {
    return true;
  }
  // IPv4-mapped IPv6
  const v4 = cleaned.startsWith('::ffff:') ? cleaned.slice(7) : cleaned;
  if (net.isIPv4(v4)) {
    const octets = v4.split('.').map(Number);
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
  }
  return false;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
]);

export async function validateStreamEndpointUrl(
  rawUrl: string,
  allowedProtocols: Array<'rtmp:' | 'rtmps:' | 'srt:'> = ['rtmp:', 'rtmps:', 'srt:']
): Promise<{ valid: boolean; reason?: string; normalizedUrl?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Invalid URL format' };
  }

  const proto = parsed.protocol.toLowerCase() as 'rtmp:' | 'rtmps:' | 'srt:';
  if (!allowedProtocols.includes(proto)) {
    return { valid: false, reason: `Unsupported protocol: ${parsed.protocol}. Allowed: RTMP, RTMPS, SRT` };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    return { valid: false, reason: 'Internal or loopback hostnames are blocked (SSRF protection)' };
  }

  if (parsed.port) {
    const portNum = Number(parsed.port);
    const allowedWellKnown = new Set([443, 1935, 1936, 9000, 9710]);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      return { valid: false, reason: 'Invalid port number' };
    }
    if (portNum < 1024 && !allowedWellKnown.has(portNum)) {
      return { valid: false, reason: 'Privileged system ports below 1024 (except 443) are blocked' };
    }
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      return { valid: false, reason: 'Private, loopback, or metadata IP addresses are blocked' };
    }
    return { valid: true, normalizedUrl: parsed.toString() };
  }

  // DNS resolution check against DNS rebinding to internal IPs
  try {
    const records = await dns.lookup(host, { all: true });
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { valid: false, reason: 'Target domain resolves to a private or reserved IP address' };
      }
    }
  } catch {
    // Allow syntax-valid public hostnames when DNS is offline in sandboxed dev, while strictly blocking internal patterns
    if (/^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
      return { valid: false, reason: 'Private IP range blocked' };
    }
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export function sanitizeText(input: unknown, maxLen = 500): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

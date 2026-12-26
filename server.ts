import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lazy-initialize Gemini client so server boots fast and never crashes if GEMINI_API_KEY is unset
let aiClient: import('@google/genai').GoogleGenAI | null = null;
async function getGeminiClient() {
  const { GoogleGenAI, Type } = await import('@google/genai');
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY || '',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return { ai: aiClient, Type };
}

// -------------------------------------------------------------
// High-Concurrency In-Memory User Store + Async Atomic Persistence
// -------------------------------------------------------------
let DATA_DIR = path.join(__dirname, 'data');
let USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSION_SECRET = process.env.SESSION_SECRET || 'jungle-escape-3d-session-hmac-key-2026';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  provider: 'email' | 'github';
  passwordHash?: string;
  passwordSalt?: string;
  avatarUrl?: string;
  createdAt: string;
  saveData?: Record<string, unknown>;
}

const usersById = new Map<string, StoredUser>();
const userIdByEmail = new Map<string, string>();
let usersLoaded = false;
let usersDirty = false;
let flushTimer: NodeJS.Timeout | null = null;
let flushInFlight: Promise<void> | null = null;

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(USERS_FILE)) {
      fs.writeFileSync(USERS_FILE, '[]', 'utf-8');
    }
  } catch {
    // Fallback to writable /tmp directory on read-only container filesystems
    DATA_DIR = path.join('/tmp', 'jungle-escape-data');
    USERS_FILE = path.join(DATA_DIR, 'users.json');
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(USERS_FILE)) {
      fs.writeFileSync(USERS_FILE, '[]', 'utf-8');
    }
  }
}

function loadUsersIntoMemory() {
  if (usersLoaded) return;
  usersLoaded = true;
  ensureDataDir();
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const u of parsed as StoredUser[]) {
        if (u && u.id && u.email) {
          usersById.set(u.id, u);
          userIdByEmail.set(u.email.toLowerCase(), u.id);
        }
      }
    }
  } catch {
    // Start with an empty store if file is unreadable
  }
}

function findUserById(id: string): StoredUser | undefined {
  loadUsersIntoMemory();
  return usersById.get(id);
}

function findUserByEmail(email: string): StoredUser | undefined {
  loadUsersIntoMemory();
  const id = userIdByEmail.get(email.toLowerCase());
  return id ? usersById.get(id) : undefined;
}

function upsertUser(user: StoredUser) {
  loadUsersIntoMemory();
  usersById.set(user.id, user);
  userIdByEmail.set(user.email.toLowerCase(), user.id);
  schedulePersistUsers();
}

async function flushUsersAsync(): Promise<void> {
  if (!usersDirty) return;
  if (flushInFlight) {
    await flushInFlight;
    if (!usersDirty) return;
  }
  usersDirty = false;
  ensureDataDir();
  const snapshot = JSON.stringify(Array.from(usersById.values()));
  const tmpFile = `${USERS_FILE}.tmp`;
  flushInFlight = (async () => {
    try {
      await fs.promises.writeFile(tmpFile, snapshot, 'utf-8');
      await fs.promises.rename(tmpFile, USERS_FILE);
    } catch {
      // Mark dirty so next cycle retries
      usersDirty = true;
    } finally {
      flushInFlight = null;
    }
  })();
  await flushInFlight;
}

function schedulePersistUsers() {
  usersDirty = true;
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushUsersAsync();
  }, 3000);
  if (typeof flushTimer.unref === 'function') {
    flushTimer.unref();
  }
}

// Bound concurrent scrypt jobs so auth spikes never starve the libuv threadpool or stall health probes
const MAX_CONCURRENT_SCRYPT = 8;
let activeScryptJobs = 0;
const scryptQueue: Array<() => void> = [];

function runWithScryptSlot<T>(task: () => Promise<T>): Promise<T> {
  if (activeScryptJobs < MAX_CONCURRENT_SCRYPT) {
    activeScryptJobs++;
    return task().finally(() => {
      activeScryptJobs--;
      const next = scryptQueue.shift();
      if (next) next();
    });
  }
  return new Promise<T>((resolve, reject) => {
    scryptQueue.push(() => {
      activeScryptJobs++;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeScryptJobs--;
          const next = scryptQueue.shift();
          if (next) next();
        });
    });
  });
}

function scryptAsync(password: string, salt: string): Promise<string> {
  return runWithScryptSlot(
    () =>
      new Promise((resolve, reject) => {
        crypto.scrypt(password, salt, 64, (err, derivedKey) => {
          if (err) reject(err);
          else resolve(derivedKey.toString('hex'));
        });
      })
  );
}

async function hashPasswordAsync(password: string, salt?: string): Promise<{ hash: string; salt: string }> {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = await scryptAsync(password, usedSalt);
  return { hash, salt: usedSalt };
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createSessionToken(userId: string): string {
  const payload = JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 14 });
  const b64 = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

function verifySessionToken(token?: string): string | null {
  if (!token || !token.includes('.')) return null;
  const [b64, sig] = token.split('.');
  if (!b64 || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(b64).digest('base64url');
  if (!safeEqualHex(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf-8'));
    if (!payload.uid || Date.now() > payload.exp) return null;
    return payload.uid;
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
// Lightweight Rate Limiter & Error-Healer Cache
// -------------------------------------------------------------
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_BUCKETS = 10_000;

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    let bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      if (rateBuckets.size >= MAX_RATE_BUCKETS) {
        // Evict expired entries first, then oldest key so memory stays strictly bounded under flood traffic
        for (const [k, v] of rateBuckets) {
          if (now > v.resetAt) rateBuckets.delete(k);
          if (rateBuckets.size < MAX_RATE_BUCKETS * 0.9) break;
        }
        if (rateBuckets.size >= MAX_RATE_BUCKETS) {
          const oldestKey = rateBuckets.keys().next().value;
          if (oldestKey) rateBuckets.delete(oldestKey);
        }
      }
      bucket = { count: 1, resetAt: now + windowMs };
      rateBuckets.set(key, bucket);
    } else {
      bucket.count++;
    }
    if (bucket.count > maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    next();
  };
}

// Periodically prune expired rate-limit entries so memory stays bounded under high traffic
const rateCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets) {
    if (now > v.resetAt) rateBuckets.delete(k);
  }
}, 60_000);
if (typeof rateCleanupTimer.unref === 'function') {
  rateCleanupTimer.unref();
}

const healerCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
const HEALER_CACHE_TTL_MS = 5 * 60_000;
const HEALER_CACHE_MAX = 200;

function extractTokenFromReq(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map((c) => c.trim());
    const match = cookies.find((c) => c.startsWith('je3d_session='));
    if (match) {
      return decodeURIComponent(match.split('=')[1]);
    }
  }
  return null;
}

function setSessionCookie(res: Response, token: string) {
  res.setHeader(
    'Set-Cookie',
    `je3d_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${60 * 60 * 24 * 14}`
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader('Set-Cookie', 'je3d_session=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0');
}

function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    provider: u.provider,
    avatarUrl: u.avatarUrl,
    createdAt: u.createdAt,
    saveData: u.saveData,
  };
}

function getAppBaseUrl(req: Request): string {
  const fromQuery = typeof req.query.origin === 'string' ? req.query.origin.trim() : '';
  if (fromQuery && (fromQuery.startsWith('https://') || fromQuery.startsWith('http://localhost'))) {
    return fromQuery.replace(/\/$/, '');
  }
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function buildOAuthPopupCallbackHtml(payload: Record<string, unknown>): string {
  const serialized = JSON.stringify(payload).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Authentication Complete</title>
    <style>
      body { background: #09150e; color: #f8fafc; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
      .card { background: #112218; border: 1px solid #f59e0b55; border-radius: 16px; padding: 24px 32px; text-align: center; }
    </style>
  </head>
  <body>
    <div class="card">
      <h3>Authentication Complete</h3>
      <p>Returning to Jungle Escape 3D...</p>
    </div>
    <script>
      (function() {
        var data = ${serialized};
        if (window.opener) {
          window.opener.postMessage(data, '*');
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

async function startServer() {
  loadUsersIntoMemory();
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // Lightweight gzip compression for JSON API responses >= 1KB (zero extra dependencies)
  app.use('/api', (req, res, next) => {
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (!acceptEnc.includes('gzip')) {
      next();
      return;
    }
    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const jsonStr = JSON.stringify(body);
      if (jsonStr.length < 1024) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.send(jsonStr);
      }
      zlib.gzip(Buffer.from(jsonStr, 'utf-8'), (err, compressed) => {
        if (err || res.headersSent) {
          origJson(body);
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.end(compressed);
      });
      return res;
    }) as typeof res.json;
    next();
  });

  const authRateLimit = createRateLimiter(30, 60_000);
  const syncRateLimit = createRateLimiter(60, 60_000);
  const healerRateLimit = createRateLimiter(20, 60_000);

  // Fast health check endpoints for Cloud Run startup/liveness probes
  app.get(['/healthz', '/api/health'], (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // -------------------------------------------------------------
  // 1. Separate Email / Password Registration & Login Routes
  // -------------------------------------------------------------
  app.post('/api/auth/register', authRateLimit, async (req, res) => {
    try {
      const { name, email, password, saveData } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(name || '').trim();
      const rawPassword = String(password || '');

      if (!cleanName || cleanName.length < 2) {
        res.status(400).json({ error: 'Please enter a valid explorer name (at least 2 characters).' });
        return;
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (rawPassword.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        return;
      }

      if (findUserByEmail(cleanEmail)) {
        res.status(409).json({ error: 'An account with this email already exists. Please sign in instead.' });
        return;
      }

      const { hash, salt } = await hashPasswordAsync(rawPassword);
      const newUser: StoredUser = {
        id: `usr_${crypto.randomBytes(8).toString('hex')}`,
        name: cleanName.slice(0, 48),
        email: cleanEmail,
        provider: 'email',
        passwordHash: hash,
        passwordSalt: salt,
        createdAt: new Date().toISOString(),
        saveData: saveData && typeof saveData === 'object' ? saveData : undefined,
      };

      upsertUser(newUser);

      const token = createSessionToken(newUser.id);
      setSessionCookie(res, token);

      res.json({
        token,
        user: sanitizeUser(newUser),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', authRateLimit, async (req, res) => {
    try {
      const { email, password } = req.body || {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      const rawPassword = String(password || '');

      if (!cleanEmail || !rawPassword) {
        res.status(400).json({ error: 'Please enter both email and password.' });
        return;
      }

      const user = findUserByEmail(cleanEmail);
      if (!user || !user.passwordHash || !user.passwordSalt) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const { hash } = await hashPasswordAsync(rawPassword, user.passwordSalt);
      if (!safeEqualHex(hash, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = createSessionToken(user.id);
      setSessionCookie(res, token);

      res.json({
        token,
        user: sanitizeUser(user),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  app.get('/api/auth/me', (req, res) => {
    const token = extractTokenFromReq(req);
    const uid = verifySessionToken(token || undefined);
    if (!uid) {
      res.status(401).json({ user: null });
      return;
    }
    const user = findUserById(uid);
    if (!user) {
      res.status(401).json({ user: null });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/sync', syncRateLimit, (req, res) => {
    const token = extractTokenFromReq(req);
    const uid = verifySessionToken(token || undefined);
    if (!uid) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const { saveData } = req.body || {};
    if (!saveData || typeof saveData !== 'object') {
      res.status(400).json({ error: 'Invalid saveData payload' });
      return;
    }
    const user = findUserById(uid);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    user.saveData = saveData;
    schedulePersistUsers();
    res.json({ synced: true, user: sanitizeUser(user) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ loggedOut: true });
  });

  app.post('/api/auth/oauth-instant', authRateLimit, (req, res) => {
    try {
      const { email, name, saveData } = req.body || {};
      const validProvider = 'github' as const;
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(name || cleanEmail.split('@')[0] || 'Explorer').trim();

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      let user = findUserByEmail(cleanEmail);
      if (!user) {
        user = {
          id: `usr_${validProvider}_${crypto.randomBytes(6).toString('hex')}`,
          name: cleanName.slice(0, 48),
          email: cleanEmail,
          provider: validProvider,
          createdAt: new Date().toISOString(),
          saveData: saveData && typeof saveData === 'object' ? saveData : undefined,
        };
      } else {
        user.provider = validProvider;
        if (cleanName) user.name = cleanName.slice(0, 48);
        if (!user.saveData && saveData && typeof saveData === 'object') {
          user.saveData = saveData;
        }
      }
      upsertUser(user);

      const sessionToken = createSessionToken(user.id);
      setSessionCookie(res, sessionToken);

      res.json({
        token: sessionToken,
        user: sanitizeUser(user),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'GitHub sign-in failed.' });
    }
  });

  // -------------------------------------------------------------
  // 2. GitHub OAuth Popup Flow
  // -------------------------------------------------------------
  app.get('/api/auth/github/url', (req, res) => {
    const baseUrl = getAppBaseUrl(req);
    const redirectUri = `${baseUrl}/auth/github/callback`;
    const clientId = process.env.GITHUB_CLIENT_ID;

    if (!clientId) {
      res.json({
        configured: false,
        provider: 'github',
        redirectUri,
        message: 'GITHUB_CLIENT_ID is not set in environment variables.',
      });
      return;
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'read:user user:email',
      state: Buffer.from(JSON.stringify({ redirectUri })).toString('base64url'),
    });

    res.json({
      configured: true,
      provider: 'github',
      redirectUri,
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
    });
  });

  const githubCallbackHandler = async (req: Request, res: Response) => {
    try {
      const code = String(req.query.code || '');
      const stateStr = String(req.query.state || '');
      let redirectUri = `${getAppBaseUrl(req)}/auth/github/callback`;
      if (stateStr) {
        try {
          const parsedState = JSON.parse(Buffer.from(stateStr, 'base64url').toString('utf-8'));
          if (parsedState.redirectUri) redirectUri = parsedState.redirectUri;
        } catch {
          // keep default redirectUri
        }
      }

      if (!code) {
        res.send(
          buildOAuthPopupCallbackHtml({
            type: 'OAUTH_AUTH_ERROR',
            provider: 'github',
            error: 'Missing authorization code from GitHub.',
          })
        );
        return;
      }

      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          client_id: process.env.GITHUB_CLIENT_ID || '',
          client_secret: process.env.GITHUB_CLIENT_SECRET || '',
          code,
          redirect_uri: redirectUri,
        }),
      });

      const tokenData = (await tokenRes.json()) as { access_token?: string; error_description?: string };
      if (!tokenData.access_token) {
        res.send(
          buildOAuthPopupCallbackHtml({
            type: 'OAUTH_AUTH_ERROR',
            provider: 'github',
            error: tokenData.error_description || 'Failed to exchange GitHub OAuth code.',
          })
        );
        return;
      }

      const profileRes = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'User-Agent': 'Jungle-Escape-3D',
        },
      });
      const profile = (await profileRes.json()) as {
        id?: number;
        login?: string;
        name?: string;
        email?: string;
        avatar_url?: string;
      };

      let email = profile.email;
      if (!email) {
        try {
          const emailsRes = await fetch('https://api.github.com/user/emails', {
            headers: {
              Authorization: `Bearer ${tokenData.access_token}`,
              'User-Agent': 'Jungle-Escape-3D',
            },
          });
          const emails = (await emailsRes.json()) as Array<{ email: string; primary: boolean }>;
          if (Array.isArray(emails) && emails.length > 0) {
            const primary = emails.find((e) => e.primary) || emails[0];
            email = primary.email;
          }
        } catch {
          // fallback below
        }
      }

      const cleanEmail = (email || `${profile.login || profile.id}@users.noreply.github.com`).toLowerCase();
      const displayName = profile.name || profile.login || 'GitHub Explorer';

      let user = findUserByEmail(cleanEmail);
      if (!user) {
        user = {
          id: `usr_github_${profile.id || crypto.randomBytes(6).toString('hex')}`,
          name: displayName,
          email: cleanEmail,
          provider: 'github',
          avatarUrl: profile.avatar_url,
          createdAt: new Date().toISOString(),
        };
      } else {
        user.name = displayName;
        user.avatarUrl = profile.avatar_url || user.avatarUrl;
      }
      upsertUser(user);

      const sessionToken = createSessionToken(user.id);
      setSessionCookie(res, sessionToken);

      res.send(
        buildOAuthPopupCallbackHtml({
          type: 'OAUTH_AUTH_SUCCESS',
          provider: 'github',
          token: sessionToken,
          user: sanitizeUser(user),
        })
      );
    } catch (err) {
      res.send(
        buildOAuthPopupCallbackHtml({
          type: 'OAUTH_AUTH_ERROR',
          provider: 'github',
          error: err instanceof Error ? err.message : 'GitHub OAuth error',
        })
      );
    }
  };

  app.get(['/auth/github/callback', '/auth/github/callback/'], githubCallbackHandler);

  // -------------------------------------------------------------
  // 4. Automatic Error Diagnosis & Self-Healing API Route
  // -------------------------------------------------------------
  app.post('/api/error-healer/analyze', healerRateLimit, async (req, res) => {
    try {
      const { message, stack, context, gameState, saveDataSnapshot } = req.body || {};

      if (!message) {
        res.status(400).json({ error: 'Missing error message payload.' });
        return;
      }

      const cacheKey = String(message).slice(0, 180);
      const cached = healerCache.get(cacheKey);
      if (cached && Date.now() < cached.expiresAt) {
        res.json(cached.payload);
        return;
      }

      const prompt = `You are an automated self-healing engine for the 3D WebGL game "Jungle Escape 3D".
An error was intercepted at runtime. Analyze the error and return a structured automatic remediation plan.

Error Message: ${message}
Stack Trace: ${stack || 'N/A'}
Component / Context: ${context || 'Global Runtime'}
Current Game State: ${gameState || 'UNKNOWN'}
Save Data Snapshot: ${JSON.stringify(saveDataSnapshot || {})}

Choose the most appropriate remediationAction from:
- RESET_SAVE_SCHEMA (if localStorage or save data is corrupted/NaN/null)
- RECOVER_PLAYER_POSITION (if player coordinates, lane, or physics went out of bounds/NaN)
- REBUILD_WEBGL_CONTEXT (if Three.js / WebGL renderer encountered a context or shader error)
- CLEAR_CORRUPTED_STATE (if UI or state machine entered an invalid transition)
- SAFE_CONTINUE (if the error is non-fatal and execution can continue safely)`;

      if (!process.env.GEMINI_API_KEY) {
        res.status(200).json({
          healed: true,
          timestamp: new Date().toISOString(),
          diagnosis: 'AI diagnosis unavailable; local fallback applied.',
          remediationAction: 'SAFE_CONTINUE',
          fixSummary: 'Applied local fallback recovery.',
          recommendedSafeLane: 0,
        });
        return;
      }

      const { ai, Type } = await getGeminiClient();
      const timeoutMs = 8000;
      const response = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a deterministic runtime self-healing controller for a 3D endless runner game. Always respond with valid JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                diagnosis: {
                  type: Type.STRING,
                  description: 'Concise root-cause diagnosis of the runtime error.',
                },
                remediationAction: {
                  type: Type.STRING,
                  description:
                    'One of: RESET_SAVE_SCHEMA, RECOVER_PLAYER_POSITION, REBUILD_WEBGL_CONTEXT, CLEAR_CORRUPTED_STATE, SAFE_CONTINUE',
                },
                fixSummary: {
                  type: Type.STRING,
                  description: 'Short description of the automatic repair that was applied.',
                },
                recommendedSafeLane: {
                  type: Type.INTEGER,
                  description: 'Safe lane index (-1, 0, or 1) to place the player in.',
                },
              },
              required: ['diagnosis', 'remediationAction', 'fixSummary', 'recommendedSafeLane'],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Error analysis timed out')), timeoutMs)
        ),
      ]);

      const text = response.text || '{}';
      const parsed = JSON.parse(text);
      const payload = {
        healed: true,
        timestamp: new Date().toISOString(),
        ...parsed,
      };
      if (healerCache.size >= HEALER_CACHE_MAX) {
        const oldestKey = healerCache.keys().next().value;
        if (oldestKey) healerCache.delete(oldestKey);
      }
      healerCache.set(cacheKey, { expiresAt: Date.now() + HEALER_CACHE_TTL_MS, payload });
      res.json(payload);
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      res.status(500).json({
        healed: false,
        error: errMsg,
        remediationAction: 'SAFE_CONTINUE',
        fixSummary: 'Applied local fallback recovery.',
      });
    }
  });

  const candidateDistPaths = [path.join(__dirname, 'dist'), path.join(process.cwd(), 'dist')];
  const distPath = candidateDistPaths.find((p) => fs.existsSync(path.join(p, 'index.html'))) || '';
  const isDevScript = process.env.npm_lifecycle_event === 'dev' || process.env.NODE_ENV === 'development';
  const shouldServeDist = Boolean(distPath) && !isDevScript;

  if (shouldServeDist) {
    // Zero-dependency bounded in-memory gzip cache for dist/ text bundles (cuts Three.js/app transfer ~70%)
    const GZIP_EXT_MIME: Record<string, string> = {
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.html': 'text/html; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.json': 'application/json; charset=utf-8',
    };
    const MAX_GZIP_CACHE_BYTES = 24 * 1024 * 1024;
    const MAX_GZIP_CACHE_ENTRIES = 100;
    const gzipAssetCache = new Map<string, { buf: Buffer; mtimeMs: number; mime: string; etag: string }>();
    let gzipCacheTotalBytes = 0;

    const getCacheControl = (filePath: string) => {
      if (filePath.endsWith('index.html')) return 'public, max-age=60, must-revalidate';
      if (filePath.includes(`${path.sep}assets${path.sep}aistudio${path.sep}`)) return 'public, max-age=86400';
      if (filePath.includes(`${path.sep}assets${path.sep}`)) return 'public, max-age=31536000, immutable';
      return 'public, max-age=3600';
    };

    const resolvedDist = path.resolve(distPath);
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const acceptEnc = String(req.headers['accept-encoding'] || '');
      if (!acceptEnc.includes('gzip')) {
        next();
        return;
      }
      const reqPath = req.path === '/' ? '/index.html' : req.path;
      const ext = path.extname(reqPath).toLowerCase();
      const mime = GZIP_EXT_MIME[ext];
      if (!mime) {
        next();
        return;
      }
      const targetFile = path.resolve(resolvedDist, `.${reqPath}`);
      if (!targetFile.startsWith(resolvedDist + path.sep)) {
        next();
        return;
      }
      fs.stat(targetFile, (statErr, stat) => {
        if (statErr || !stat.isFile() || stat.size < 1024) {
          next();
          return;
        }
        const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}-gz"`;
        res.setHeader('Cache-Control', getCacheControl(targetFile));
        res.setHeader('Vary', 'Accept-Encoding');
        if (req.headers['if-none-match'] === etag) {
          res.status(304).end();
          return;
        }
        const cached = gzipAssetCache.get(targetFile);
        if (cached && cached.mtimeMs === stat.mtimeMs) {
          res.setHeader('Content-Type', cached.mime);
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('ETag', cached.etag);
          res.end(req.method === 'HEAD' ? undefined : cached.buf);
          return;
        }
        fs.readFile(targetFile, (readErr, raw) => {
          if (readErr) {
            next();
            return;
          }
          zlib.gzip(raw, (gzErr, compressed) => {
            if (gzErr) {
              next();
              return;
            }
            if (compressed.length <= 8 * 1024 * 1024) {
              while (
                gzipAssetCache.size >= MAX_GZIP_CACHE_ENTRIES ||
                gzipCacheTotalBytes + compressed.length > MAX_GZIP_CACHE_BYTES
              ) {
                const oldestKey = gzipAssetCache.keys().next().value;
                if (!oldestKey) break;
                const removed = gzipAssetCache.get(oldestKey);
                gzipAssetCache.delete(oldestKey);
                if (removed) gzipCacheTotalBytes -= removed.buf.length;
              }
              const existing = gzipAssetCache.get(targetFile);
              if (existing) gzipCacheTotalBytes -= existing.buf.length;
              gzipAssetCache.set(targetFile, { buf: compressed, mtimeMs: stat.mtimeMs, mime, etag });
              gzipCacheTotalBytes += compressed.length;
            }
            if (res.headersSent) return;
            res.setHeader('Content-Type', mime);
            res.setHeader('Content-Encoding', 'gzip');
            res.setHeader('ETag', etag);
            res.end(req.method === 'HEAD' ? undefined : compressed);
          });
        });
      });
    });

    app.use(
      express.static(distPath, {
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          res.setHeader('Cache-Control', getCacheControl(filePath));
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=60, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://0.0.0.0:${PORT} (serving dist from ${distPath})`);
    });
    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 66_000;
    server.requestTimeout = 15_000;
    server.maxRequestsPerSocket = 1000;
    const shutdown = () => {
      void flushUsersAsync().finally(() => process.exit(0));
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  } else {
    // Wait gracefully for Vite middleware on any non-health request if startup is still in progress
    let viteMiddleware: express.RequestHandler | null = null;
    const viteInitPromise = import('vite').then(async ({ createServer: createViteServer }) => {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      viteMiddleware = vite.middlewares;
      return vite;
    });

    app.use((req, res, next) => {
      if (viteMiddleware) {
        viteMiddleware(req, res, next);
        return;
      }
      viteInitPromise
        .then(() => {
          if (viteMiddleware) {
            viteMiddleware(req, res, next);
          } else {
            next();
          }
        })
        .catch(next);
    });

    // Bind immediately so Cloud Run / preview startup probes respond 200 OK on /healthz right away
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://0.0.0.0:${PORT} (Vite middleware mode)`);
    });
    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 66_000;
    server.requestTimeout = 15_000;
    server.maxRequestsPerSocket = 1000;
    const shutdown = () => {
      void flushUsersAsync().finally(() => process.exit(0));
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);

    await viteInitPromise;
  }
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});

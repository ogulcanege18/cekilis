import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ParticipantRecord {
  id: string;
  fullName: string;
  username: string;
  passwordHash: string;
  assignedRecipientId: string;
  assignedRecipientName: string;
}

interface DrawData {
  eventDate: string;
  participants: ParticipantRecord[];
}

interface ParticipantRuntimeState {
  hasRevealed: boolean;
  note: string;
  updatedAt: string | null;
}

interface RuntimeStateMap {
  [participantId: string]: ParticipantRuntimeState;
}

interface AdminAuthRecord {
  passwordHash: string;
  claimedAt: string;
}

type TokenRole = 'participant' | 'admin';

const DATA_DIR = path.resolve(__dirname, 'server');
const DRAW_DATA_PATH = path.join(DATA_DIR, 'draw-data.json');
const RUNTIME_STATE_PATH = path.join(DATA_DIR, 'runtime-state.json');
const ADMIN_AUTH_PATH = path.join(DATA_DIR, 'admin-auth.json');

if (!fs.existsSync(DRAW_DATA_PATH)) {
  throw new Error('Secret draw data file is missing at server/draw-data.json');
}

const drawData: DrawData = JSON.parse(fs.readFileSync(DRAW_DATA_PATH, 'utf8'));
const participantById = new Map<string, ParticipantRecord>();
const participantByUsername = new Map<string, ParticipantRecord>();

for (const p of drawData.participants) {
  participantById.set(p.id, p);
  participantByUsername.set(p.username.toLowerCase(), p);
}

function saveDrawData(): void {
  fs.writeFileSync(DRAW_DATA_PATH, JSON.stringify(drawData, null, 2), 'utf8');
}

function loadRuntimeState(): RuntimeStateMap {
  try {
    if (fs.existsSync(RUNTIME_STATE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(RUNTIME_STATE_PATH, 'utf8'));
      if (raw && typeof raw === 'object') {
        return raw as RuntimeStateMap;
      }
    }
  } catch {
    // Fallback to clean initial state if runtime file is unreadable
  }
  return {};
}

const runtimeState: RuntimeStateMap = loadRuntimeState();

function saveRuntimeState(): void {
  try {
    fs.writeFileSync(RUNTIME_STATE_PATH, JSON.stringify(runtimeState, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist runtime state:', err);
  }
}

function getParticipantState(id: string): ParticipantRuntimeState {
  if (!runtimeState[id]) {
    runtimeState[id] = { hasRevealed: false, note: '', updatedAt: null };
  }
  return runtimeState[id];
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function loadClaimedAdminAuth(): AdminAuthRecord | null {
  try {
    if (fs.existsSync(ADMIN_AUTH_PATH)) {
      const raw = JSON.parse(fs.readFileSync(ADMIN_AUTH_PATH, 'utf8')) as Partial<AdminAuthRecord>;
      if (raw && typeof raw.passwordHash === 'string' && raw.passwordHash.includes(':')) {
        return {
          passwordHash: raw.passwordHash,
          claimedAt: typeof raw.claimedAt === 'string' ? raw.claimedAt : '',
        };
      }
    }
  } catch {
    // Ignore unreadable file
  }
  return null;
}

// Ephemeral fallback if SESSION_SECRET is unset
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function signToken(sub: string, role: TokenRole): string {
  const payload = {
    role,
    sub,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyToken(token: string, expectedRole: TokenRole): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const bufProvided = Buffer.from(providedSig, 'utf8');
  const bufExpected = Buffer.from(expectedSig, 'utf8');
  if (bufProvided.length !== bufExpected.length) return null;
  if (!crypto.timingSafeEqual(bufProvided, bufExpected)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      role?: string;
      sub?: string;
      exp?: number;
    };
    if (parsed.role !== expectedRole) return null;
    if (!parsed.sub || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    if (expectedRole === 'participant' && !participantById.has(parsed.sub)) return null;
    if (expectedRole === 'admin' && parsed.sub !== 'admin') return null;
    return parsed.sub;
  } catch {
    return null;
  }
}

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyEnvPasscode(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

// Simple in-memory login throttling to prevent brute-force guessing
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_FAILED_ATTEMPTS = 12;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

function checkThrottle(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry) return true;
  if (now > entry.resetAt) {
    loginAttempts.delete(key);
    return true;
  }
  return entry.count < MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(key: string): void {
  loginAttempts.delete(key);
}

interface AuthenticatedRequest extends Request {
  participant?: ParticipantRecord;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Oturum açmanız gerekiyor.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const participantId = verifyToken(token, 'participant');
  if (!participantId) {
    res.status(401).json({ error: 'Oturum süresi dolmuş veya geçersiz. Lütfen tekrar giriş yapın.' });
    return;
  }
  const participant = participantById.get(participantId);
  if (!participant) {
    res.status(401).json({ error: 'Katılımcı bulunamadı.' });
    return;
  }
  req.participant = participant;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Yönetici oturumu gerekli.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const sub = verifyToken(token, 'admin');
  if (sub !== 'admin') {
    res.status(403).json({ error: 'Bu işlem için yönetici yetkisi gerekiyor.' });
    return;
  }
  next();
}

function buildUserPayload(participant: ParticipantRecord) {
  const myState = getParticipantState(participant.id);
  const recipientState = getParticipantState(participant.assignedRecipientId);
  return {
    id: participant.id,
    fullName: participant.fullName,
    username: participant.username,
    hasRevealed: myState.hasRevealed,
    myNote: myState.note,
    assignment: {
      recipientName: participant.assignedRecipientName,
      recipientNote: recipientState.note,
    },
  };
}

function buildAdminDrawPayload() {
  return {
    eventDate: drawData.eventDate,
    eventDateText: '15 Aralık Salı',
    participants: drawData.participants.map((p) => {
      const state = getParticipantState(p.id);
      return {
        id: p.id,
        fullName: p.fullName,
        username: p.username,
        assignedRecipientId: p.assignedRecipientId,
        assignedRecipientName: p.assignedRecipientName,
        hasRevealed: state.hasRevealed,
        note: state.note,
      };
    }),
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // Block direct HTTP access to server directory in all modes
  app.use('/server', (_req, res) => {
    res.status(404).end();
  });

  // Public overview: never exposes usernames, passwords, or pairings
  app.get('/api/overview', (_req: Request, res: Response) => {
    const participants = drawData.participants.map((p) => {
      const state = getParticipantState(p.id);
      return {
        id: p.id,
        fullName: p.fullName,
        hasRevealed: state.hasRevealed,
        hasNote: state.note.trim().length > 0,
      };
    });

    res.json({
      eventTitle: 'Yılbaşı Hediye Çekilişi 2026',
      eventDateText: '15 Aralık Salı',
      eventDateIso: '2026-12-15T18:00:00+03:00',
      totalCount: participants.length,
      revealedCount: participants.filter((p) => p.hasRevealed).length,
      participants,
    });
  });

  app.post('/api/login', (req: Request, res: Response) => {
    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    if (
      !body ||
      typeof body.username !== 'string' ||
      typeof body.password !== 'string' ||
      body.username.length > 64 ||
      body.password.length > 128
    ) {
      res.status(400).json({ error: 'Lütfen kullanıcı adı ve şifrenizi girin.' });
      return;
    }

    const normalizedUsername = body.username.trim().toLowerCase();
    const password = body.password.trim();
    if (!normalizedUsername || !password) {
      res.status(400).json({ error: 'Kullanıcı adı ve şifre boş bırakılamaz.' });
      return;
    }

    const throttleKey = `${req.ip || 'unknown'}:${normalizedUsername}`;
    if (!checkThrottle(throttleKey)) {
      res.status(429).json({
        error: 'Çok fazla hatalı deneme yaptınız. Lütfen 15 dakika sonra tekrar deneyin.',
      });
      return;
    }

    const participant = participantByUsername.get(normalizedUsername);
    if (!participant || !verifyPassword(password, participant.passwordHash)) {
      recordFailedAttempt(throttleKey);
      res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
      return;
    }

    clearAttempts(throttleKey);
    const token = signToken(participant.id, 'participant');
    res.json({
      token,
      user: buildUserPayload(participant),
    });
  });

  app.get('/api/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (!req.participant) {
      res.status(401).json({ error: 'Yetkisiz erişim.' });
      return;
    }
    res.json({ user: buildUserPayload(req.participant) });
  });

  app.post('/api/me/reveal', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (!req.participant) {
      res.status(401).json({ error: 'Yetkisiz erişim.' });
      return;
    }
    const state = getParticipantState(req.participant.id);
    if (!state.hasRevealed) {
      state.hasRevealed = true;
      state.updatedAt = new Date().toISOString();
      saveRuntimeState();
    }
    res.json({ user: buildUserPayload(req.participant) });
  });

  app.put('/api/me/note', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (!req.participant) {
      res.status(401).json({ error: 'Yetkisiz erişim.' });
      return;
    }
    const body = req.body as { note?: unknown } | undefined;
    if (!body || typeof body.note !== 'string') {
      res.status(400).json({ error: 'Geçersiz not biçimi.' });
      return;
    }
    const sanitized = body.note.trim().slice(0, 280);
    const state = getParticipantState(req.participant.id);
    state.note = sanitized;
    state.updatedAt = new Date().toISOString();
    saveRuntimeState();
    res.json({ user: buildUserPayload(req.participant) });
  });

  // --- Hidden Admin Panel Endpoints ---

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envPasscode = getEnvAdminPasscode();
    if (envPasscode.length > 0) {
      res.json({ configured: true, mode: 'env' });
      return;
    }
    const claimed = loadClaimedAdminAuth();
    if (claimed) {
      res.json({ configured: true, mode: 'claimed' });
      return;
    }
    res.json({ configured: false, mode: 'unclaimed' });
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    if (getEnvAdminPasscode().length > 0 || loadClaimedAdminAuth()) {
      res.status(409).json({
        error: 'Yönetici şifresi zaten tanımlanmış. Mevcut şifreyle giriş yapın.',
      });
      return;
    }

    const body = req.body as { passcode?: unknown } | undefined;
    if (!body || typeof body.passcode !== 'string') {
      res.status(400).json({ error: 'Lütfen geçerli bir yönetici şifresi belirleyin.' });
      return;
    }
    const passcode = body.passcode.trim();
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Yönetici şifresi en az 6 karakter olmalıdır.' });
      return;
    }

    const record: AdminAuthRecord = {
      passwordHash: hashPassword(passcode),
      claimedAt: new Date().toISOString(),
    };

    try {
      // Exclusive write prevents race-condition double setup
      fs.writeFileSync(ADMIN_AUTH_PATH, JSON.stringify(record, null, 2), {
        encoding: 'utf8',
        flag: 'wx',
      });
    } catch {
      res.status(409).json({
        error: 'Yönetici şifresi zaten tanımlanmış. Mevcut şifreyle giriş yapın.',
      });
      return;
    }

    const token = signToken('admin', 'admin');
    res.json({ token, mode: 'claimed' });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const body = req.body as { passcode?: unknown } | undefined;
    if (!body || typeof body.passcode !== 'string' || body.passcode.length > 128) {
      res.status(400).json({ error: 'Lütfen yönetici şifresini girin.' });
      return;
    }
    const passcode = body.passcode.trim();
    if (!passcode) {
      res.status(400).json({ error: 'Yönetici şifresi boş bırakılamaz.' });
      return;
    }

    const throttleKey = `admin:${req.ip || 'unknown'}`;
    if (!checkThrottle(throttleKey)) {
      res.status(429).json({
        error: 'Çok fazla hatalı deneme yaptınız. Lütfen 15 dakika sonra tekrar deneyin.',
      });
      return;
    }

    const envPasscode = getEnvAdminPasscode();
    let valid = false;

    if (envPasscode.length > 0) {
      valid = verifyEnvPasscode(passcode, envPasscode);
    } else {
      const claimed = loadClaimedAdminAuth();
      if (!claimed) {
        res.status(400).json({ error: 'Henüz yönetici şifresi tanımlanmamış.' });
        return;
      }
      valid = verifyPassword(passcode, claimed.passwordHash);
    }

    if (!valid) {
      recordFailedAttempt(throttleKey);
      res.status(401).json({ error: 'Yönetici şifresi hatalı.' });
      return;
    }

    clearAttempts(throttleKey);
    const token = signToken('admin', 'admin');
    res.json({ token });
  });

  app.get('/api/admin/draw', requireAdmin, (_req: Request, res: Response) => {
    res.json(buildAdminDrawPayload());
  });

  app.put('/api/admin/draw', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as
      | { assignments?: unknown; resetRevealed?: unknown }
      | undefined;

    if (!body || !Array.isArray(body.assignments)) {
      res.status(400).json({ error: 'Geçersiz eşleşme listesi.' });
      return;
    }

    if (body.assignments.length !== drawData.participants.length) {
      res.status(400).json({ error: 'Tüm 12 katılımcı için eşleşme belirtilmelidir.' });
      return;
    }

    const seenGivers = new Set<string>();
    const seenRecipients = new Set<string>();
    const validatedPairs: Array<{ giver: ParticipantRecord; recipient: ParticipantRecord }> = [];

    for (const item of body.assignments) {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof (item as { giverId?: unknown }).giverId !== 'string' ||
        typeof (item as { recipientId?: unknown }).recipientId !== 'string'
      ) {
        res.status(400).json({ error: 'Eşleşme biçimi geçersiz.' });
        return;
      }

      const giverId = (item as { giverId: string }).giverId;
      const recipientId = (item as { recipientId: string }).recipientId;

      const giver = participantById.get(giverId);
      const recipient = participantById.get(recipientId);
      if (!giver || !recipient) {
        res.status(400).json({ error: 'Bilinmeyen katılımcı kimliği.' });
        return;
      }

      if (giver.id === recipient.id) {
        res.status(400).json({
          error: `${giver.fullName} kendi adını çekemez. Lütfen farklı bir kişi seçin.`,
        });
        return;
      }

      if (seenGivers.has(giver.id)) {
        res.status(400).json({ error: `${giver.fullName} birden fazla kez hediye veren olarak eklenmiş.` });
        return;
      }
      if (seenRecipients.has(recipient.id)) {
        res.status(400).json({
          error: `${recipient.fullName} birden fazla kişiye eşleştirilemez.`,
        });
        return;
      }

      seenGivers.add(giver.id);
      seenRecipients.add(recipient.id);
      validatedPairs.push({ giver, recipient });
    }

    for (const { giver, recipient } of validatedPairs) {
      giver.assignedRecipientId = recipient.id;
      giver.assignedRecipientName = recipient.fullName;
    }

    saveDrawData();

    if (body.resetRevealed === true) {
      for (const p of drawData.participants) {
        const st = getParticipantState(p.id);
        st.hasRevealed = false;
        st.updatedAt = new Date().toISOString();
      }
      saveRuntimeState();
    }

    res.json(buildAdminDrawPayload());
  });

  app.post('/api/admin/draw/reshuffle', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as { resetRevealed?: unknown } | undefined;
    const count = drawData.participants.length;
    const indices = drawData.participants.map((_, i) => i);

    // Sattolo single-cycle derangement: guarantees no self-matches and no 2-person loops
    for (let i = count - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i);
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    for (let i = 0; i < count; i++) {
      const giver = drawData.participants[i];
      const recipient = drawData.participants[indices[i]];
      giver.assignedRecipientId = recipient.id;
      giver.assignedRecipientName = recipient.fullName;
    }

    saveDrawData();

    if (body?.resetRevealed === true) {
      for (const p of drawData.participants) {
        const st = getParticipantState(p.id);
        st.hasRevealed = false;
        st.updatedAt = new Date().toISOString();
      }
      saveRuntimeState();
    }

    res.json(buildAdminDrawPayload());
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Bulunamadı.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});

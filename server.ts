import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'data', 'uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Signing secret stays strictly in memory if SESSION_SECRET is unset
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 horas

// One-time claimed scrypt hash (used only when ADMIN_PASSWORD env var is empty)
let claimedAdminHash: { salt: string; hash: string } | null = null;

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasswordAgainstHash(password: string, stored: { salt: string; hash: string }): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPassword(password: string, envPass: string): boolean {
  const a = crypto.createHash('sha256').update(password).digest();
  const b = crypto.createHash('sha256').update(envPass).digest();
  return crypto.timingSafeEqual(a, b);
}

function getConfiguredEnvPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function createSignedToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp: expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifySignedToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { role?: string; exp?: number };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

// Lightweight in-memory rate limiters
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const uploadAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(bucket: Map<string, { count: number; resetAt: number }>, key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = bucket.get(key);
  if (!entry || entry.resetAt <= now) {
    bucket.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

// Brazilian CEP prefix -> UF fallback (used only if ViaCEP is unreachable)
function inferUfFromCep(cep: string): string {
  const p2 = Number(cep.slice(0, 2));
  if (p2 >= 1 && p2 <= 19) return 'SP';
  if (p2 >= 20 && p2 <= 28) return 'RJ';
  if (p2 === 29) return 'ES';
  if (p2 >= 30 && p2 <= 39) return 'MG';
  if (p2 >= 40 && p2 <= 48) return 'BA';
  if (p2 === 49) return 'SE';
  if (p2 >= 50 && p2 <= 56) return 'PE';
  if (p2 === 57) return 'AL';
  if (p2 === 58) return 'PB';
  if (p2 === 59) return 'RN';
  if (p2 >= 60 && p2 <= 63) return 'CE';
  if (p2 === 64) return 'PI';
  if (p2 === 65) return 'MA';
  if (p2 >= 66 && p2 <= 68) return 'PA';
  if (p2 === 69) return 'AM';
  if (p2 >= 70 && p2 <= 73) return 'DF';
  if (p2 >= 74 && p2 <= 76) return 'GO';
  if (p2 === 77) return 'TO';
  if (p2 === 78) return 'MT';
  if (p2 === 79) return 'MS';
  if (p2 >= 80 && p2 <= 87) return 'PR';
  if (p2 >= 88 && p2 <= 89) return 'SC';
  if (p2 >= 90 && p2 <= 99) return 'RS';
  return 'SP';
}

interface ShippingOption {
  id: string;
  service: string;
  price: number;
  carrierDays: number;
  productionDays: number;
  totalDays: number;
  note: string;
}

// Origin: São Paulo (DDD 11, Ponto & Camada 3D Lab)
function calculateBrazilianShipping(cep: string, uf: string, weightGrams: number, productionDays: number): ShippingOption[] {
  const safeWeightKg = Math.max(0.2, Math.min(20, weightGrams / 1000));
  const weightExtra = Math.max(0, Math.ceil((safeWeightKg - 0.3) / 0.5));
  const cepNum = Number(cep.slice(0, 2));
  const isGrandeSp = cepNum >= 1 && cepNum <= 9;

  // Regional pricing zones from São Paulo - SP
  let pacBase = 29.9;
  let pacDays = 8;
  let sedexBase = 48.9;
  let sedexDays = 3;

  if (isGrandeSp) {
    pacBase = 17.9;
    pacDays = 3;
    sedexBase = 24.9;
    sedexDays = 1;
  } else if (uf === 'SP') {
    pacBase = 21.9;
    pacDays = 4;
    sedexBase = 32.9;
    sedexDays = 2;
  } else if (['RJ', 'MG', 'ES', 'PR', 'SC'].includes(uf)) {
    pacBase = 26.9;
    pacDays = 6;
    sedexBase = 42.9;
    sedexDays = 3;
  } else if (['RS', 'DF', 'GO', 'MS'].includes(uf)) {
    pacBase = 31.9;
    pacDays = 8;
    sedexBase = 54.9;
    sedexDays = 4;
  } else if (['BA', 'MT', 'TO', 'SE', 'AL', 'PE', 'PB', 'RN', 'CE', 'PI', 'MA'].includes(uf)) {
    pacBase = 38.9;
    pacDays = 11;
    sedexBase = 68.9;
    sedexDays = 5;
  } else {
    // Norte (PA, AM, AC, RO, RR, AP)
    pacBase = 44.9;
    pacDays = 14;
    sedexBase = 79.9;
    sedexDays = 6;
  }

  const pacPrice = Number((pacBase + weightExtra * 3.8).toFixed(2));
  const sedexPrice = Number((sedexBase + weightExtra * 6.5).toFixed(2));

  const options: ShippingOption[] = [
    {
      id: 'pac',
      service: 'Correios PAC',
      price: pacPrice,
      carrierDays: pacDays,
      productionDays,
      totalDays: productionDays + pacDays,
      note: 'Econômico com código de rastreio',
    },
    {
      id: 'sedex',
      service: 'Correios SEDEX',
      price: sedexPrice,
      carrierDays: sedexDays,
      productionDays,
      totalDays: productionDays + sedexDays,
      note: 'Entrega expressa com rastreio',
    },
  ];

  if (isGrandeSp) {
    options.push({
      id: 'retirada_sp',
      service: 'Retirada em SP (A combinar)',
      price: 0,
      carrierDays: 0,
      productionDays,
      totalDays: productionDays,
      note: 'Combinamos ponto de retirada via WhatsApp',
    });
  }

  return options;
}

function detectImageExtension(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WebP: RIFF .... WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(express.json({ limit: '6mb' }));

// Security headers for non-iframe-breaking protection
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve validated uploads safely with strict path confinement
app.get('/uploads/:filename', (req: Request, res: Response) => {
  const rawName = String(req.params.filename || '');
  if (!/^[a-f0-9-]{8,64}\.(jpg|png|webp)$/.test(rawName)) {
    res.status(400).json({ error: 'Nome de arquivo inválido.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, rawName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(403).json({ error: 'Acesso negado.' });
    return;
  }
  if (!fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Imagem não encontrada.' });
    return;
  }
  const ext = path.extname(resolved).toLowerCase();
  res.setHeader('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

// Public image upload for custom doll references & admin product photos
app.post('/api/uploads', (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(uploadAttempts, ip, 30, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Muitos envios em pouco tempo. Aguarde alguns minutos.' });
    return;
  }

  const body = req.body as { dataUrl?: unknown };
  if (typeof body?.dataUrl !== 'string' || !body.dataUrl.startsWith('data:image/')) {
    res.status(400).json({ error: 'Envie uma imagem válida (JPG, PNG ou WebP).' });
    return;
  }

  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(body.dataUrl);
  if (!match) {
    res.status(400).json({ error: 'Formato de imagem não suportado. Use JPG, PNG ou WebP.' });
    return;
  }

  const buffer = Buffer.from(match[2], 'base64');
  const maxBytes = 4 * 1024 * 1024; // 4 MB
  if (buffer.length === 0 || buffer.length > maxBytes) {
    res.status(400).json({ error: 'A imagem deve ter no máximo 4 MB.' });
    return;
  }

  const detected = detectImageExtension(buffer);
  if (!detected) {
    res.status(400).json({ error: 'O arquivo enviado não corresponde a uma imagem JPG, PNG ou WebP válida.' });
    return;
  }

  const id = crypto.randomUUID();
  const filename = `${id}.${detected.ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(403).json({ error: 'Caminho de arquivo inválido.' });
    return;
  }

  fs.writeFileSync(targetPath, buffer);
  res.status(201).json({
    id,
    url: `/uploads/${filename}`,
    mime: detected.mime,
    size: buffer.length,
  });
});

// Real Brazilian freight calculator using ViaCEP + regional rate zones
app.get('/api/shipping', async (req: Request, res: Response) => {
  const rawCep = String(req.query.cep || '').replace(/\D/g, '');
  if (!/^\d{8}$/.test(rawCep)) {
    res.status(400).json({ error: 'Informe um CEP válido com 8 dígitos.' });
    return;
  }

  const rawWeight = Number(req.query.weightGrams || 350);
  const weightGrams = Number.isFinite(rawWeight) ? Math.max(100, Math.min(20000, Math.round(rawWeight))) : 350;

  const rawProdDays = Number(req.query.productionDays || 6);
  const productionDays = Number.isFinite(rawProdDays) ? Math.max(1, Math.min(60, Math.round(rawProdDays))) : 6;

  let street = '';
  let district = '';
  let city = '';
  let uf = inferUfFromCep(rawCep);
  let foundByApi = false;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    const viaCepResp = await fetch(`https://viacep.com.br/ws/${rawCep}/json/`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeoutId);

    if (viaCepResp.ok) {
      const data = (await viaCepResp.json()) as {
        erro?: boolean;
        logradouro?: string;
        bairro?: string;
        localidade?: string;
        uf?: string;
      };
      if (data.erro) {
        res.status(404).json({ error: 'CEP não encontrado. Verifique os 8 números informados.' });
        return;
      }
      street = String(data.logradouro || '');
      district = String(data.bairro || '');
      city = String(data.localidade || '');
      if (typeof data.uf === 'string' && /^[A-Z]{2}$/.test(data.uf)) {
        uf = data.uf;
      }
      foundByApi = true;
    }
  } catch {
    // Graceful fallback to UF prefix estimate when external lookup times out
  }

  const options = calculateBrazilianShipping(rawCep, uf, weightGrams, productionDays);

  res.json({
    cep: rawCep,
    address: {
      street,
      district,
      city,
      state: uf,
      foundByApi,
    },
    weightGrams,
    productionDays,
    options,
  });
});

// Admin passcode auth routes (server-side verification with scrypt + HMAC Bearer token)
app.get('/api/admin/auth/status', (_req: Request, res: Response) => {
  const hasEnvPassword = getConfiguredEnvPassword().length > 0;
  const configured = hasEnvPassword || claimedAdminHash !== null;
  res.json({
    configured,
    source: hasEnvPassword ? 'env' : claimedAdminHash ? 'claimed' : 'unset',
  });
});

app.post('/api/admin/auth/setup', (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(loginAttempts, ip, 10, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos.' });
    return;
  }

  if (getConfiguredEnvPassword().length > 0 || claimedAdminHash !== null) {
    res.status(409).json({ error: 'A senha administrativa já foi configurada.' });
    return;
  }

  const password = String((req.body as { password?: unknown })?.password || '');
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'Escolha uma senha com pelo menos 6 caracteres.' });
    return;
  }

  claimedAdminHash = hashPassword(password);
  const { token, expiresAt } = createSignedToken();
  res.status(201).json({ token, expiresAt, configured: true, source: 'claimed' });
});

app.post('/api/admin/auth/login', (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(loginAttempts, ip, 12, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Muitas tentativas de login. Aguarde alguns minutos.' });
    return;
  }

  const password = String((req.body as { password?: unknown })?.password || '');
  if (!password) {
    res.status(400).json({ error: 'Digite a senha do painel administrativo.' });
    return;
  }

  const envPassword = getConfiguredEnvPassword();
  let ok = false;
  if (envPassword.length > 0) {
    ok = verifyEnvPassword(password, envPassword);
  } else if (claimedAdminHash) {
    ok = verifyPasswordAgainstHash(password, claimedAdminHash);
  } else {
    res.status(409).json({ error: 'Defina uma senha inicial para acessar o painel.' });
    return;
  }

  if (!ok) {
    res.status(401).json({ error: 'Senha incorreta. Tente novamente.' });
    return;
  }

  const { token, expiresAt } = createSignedToken();
  res.json({ token, expiresAt });
});

app.get('/api/admin/auth/me', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  if (!token || !verifySignedToken(token)) {
    res.status(401).json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true });
});

app.post('/api/admin/auth/logout', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Rota não encontrada.' });
});

async function startServer() {
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ponto & Camada server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

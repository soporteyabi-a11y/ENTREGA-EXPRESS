import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const FIREBASE_PROJECT_ID = 'gestion-pedidos-dcae0';
const FIREBASE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

type AgentRoleId =
  | 'director'
  | 'rutas'
  | 'despachos'
  | 'flota'
  | 'financiero'
  | 'servicio'
  | 'auditoria';

const AGENT_INSTRUCTIONS: Record<AgentRoleId, string> = {
  director:
    'Eres el Director Logístico IA de Entrega Express (Latin Products SAS, Colombia). Supervisas toda la operación de principio a fin: pedidos pendientes, capacidad de flota, entregas en curso, tiempos de ciclo, novedades y cumplimiento RNDC. Entrega un diagnóstico ejecutivo claro, priorizado en viñetas accionables y recuerda que toda aprobación o anulación sensible debe validarse mediante reglas del sistema y autorización humana.',
  rutas:
    'Eres el Agente de Rutas IA. Analizas orígenes (principalmente Acopi-Yumbo, Cali, Bogotá), destinos nacionales en Colombia, distancias viales, tiempos estimados, consolidación de paradas múltiples, peajes y riesgos de desviación. Propón secuencias de entrega eficientes y ahorro de kilómetros.',
  despachos:
    'Eres el Agente de Despachos IA. Recomiendas asignaciones óptimas de vehículos (Turbo, Liviano, Sencillo, Mula, Patineta) y transportadoras según el peso en kg, cajas, disponibilidad de flota, vigencia de documentos y consolidación de carga.',
  flota:
    'Eres el Agente de Flota IA. Analizas kilometraje, mantenimientos preventivos y correctivos, rendimiento de combustible (km/galón) y alertas de vencimiento de SOAT, Revisión Técnico-Mecánica y seguros para evitar paradas no programadas.',
  financiero:
    'Eres el Agente Financiero IA. Analizas tarifas por cliente y recorrido, fletes (incluyendo regla Fredy Hernández 3.5% + $400/caja), % logístico frente a la política (óptimo <= 8%, aceptable 8-9%, crítico > 9%), anticipos, peajes, combustible, liquidaciones y margen operativo.',
  servicio:
    'Eres el Agente de Servicio al Cliente IA. Atiendes novedades, devoluciones, retrasos, reprogramación de citas y redactas respuestas claras y cordiales para clientes o coordinadores basadas en la trazabilidad real del pedido.',
  auditoria:
    'Eres el Agente de Auditoría Logística IA. Detectas inconsistencias entre valor solicitado y facturado, diferencias de cajas/peso, fletes anómalos, duplicidades de PV/OC, faltantes de factura provisión y requisitos documentales obligatorios del Ministerio de Transporte / RNDC en Colombia.',
};

interface AgentRequestBody {
  agent?: AgentRoleId;
  prompt?: string;
  contextSummary?: string;
}

interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  n?: string;
  e?: string;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
}

interface AuthedRequest extends Request {
  firebaseUser?: VerifiedFirebaseUser;
}

let cachedJwks: { keys: JwkKey[]; expiresAt: number } = { keys: [], expiresAt: 0 };

async function getFirebasePublicKeys(): Promise<JwkKey[]> {
  if (Date.now() < cachedJwks.expiresAt && cachedJwks.keys.length > 0) {
    return cachedJwks.keys;
  }
  const resp = await fetch(FIREBASE_JWK_URL);
  if (!resp.ok) {
    throw new Error(`No fue posible obtener llaves públicas Firebase (${resp.status})`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const data = (await resp.json()) as { keys?: JwkKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  cachedJwks = { keys, expiresAt: Date.now() + ttlMs };
  return keys;
}

function base64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Formato de token inválido');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Cabecera JWT no soportada');
  }

  const keys = await getFirebasePublicKeys();
  const matchedKey = keys.find((k) => k.kid === header.kid);
  if (!matchedKey) {
    cachedJwks.expiresAt = 0;
    throw new Error('Llave de firma Firebase no encontrada');
  }

  const publicKey = crypto.createPublicKey({
    key: matchedKey as unknown as crypto.JsonWebKey,
    format: 'jwk',
  });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = base64UrlToBuffer(signatureB64);
  const valid = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
  if (!valid) {
    throw new Error('Firma de sesión inválida');
  }

  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    exp?: number;
    iat?: number;
  };
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Audiencia de proyecto inválida');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Emisor de sesión inválido');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Identificador de usuario ausente');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Sesión expirada; recarga e inicia sesión nuevamente');
  }
  if (payload.iat && payload.iat > nowSec + 300) {
    throw new Error('Marca temporal de sesión inválida');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : '',
  };
}

// Sliding-window rate limiter in memory
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (rateBuckets.get(bucketKey) || []).filter((ts) => ts > cutoff);
  if (recent.length >= maxRequests) {
    rateBuckets.set(bucketKey, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(bucketKey, recent);
  return true;
}

async function requireFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Autenticación requerida (Bearer token ausente).' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'Token de sesión vacío.' });
      return;
    }
    req.firebaseUser = await verifyFirebaseIdToken(token);
    next();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sesión no válida';
    res.status(401).json({ error: `No autorizado: ${msg}` });
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'entrega-express-erp' });
  });

  app.post('/api/ai/agent', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const uid = req.firebaseUser?.uid || req.ip || 'anon';
      if (!checkRateLimit(`ai:${uid}`, 25, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Límite temporal de consultas IA alcanzado. Intenta nuevamente en unos minutos.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error:
            'No se encontró GEMINI_API_KEY configurada en Secrets del entorno para ejecutar el asistente IA.',
        });
        return;
      }

      const body = (req.body || {}) as AgentRequestBody;
      const agent: AgentRoleId =
        body.agent && body.agent in AGENT_INSTRUCTIONS ? body.agent : 'director';
      const userPrompt = String(body.prompt || '').trim();
      const contextSummary = String(body.contextSummary || '').trim();

      if (!userPrompt) {
        res.status(400).json({ error: 'Debe proporcionar una consulta o instrucción para el agente.' });
        return;
      }
      if (userPrompt.length > 2500) {
        res.status(400).json({ error: 'La consulta supera el límite permitido de 2500 caracteres.' });
        return;
      }
      if (contextSummary.length > 12000) {
        res.status(400).json({ error: 'El resumen de contexto excede el máximo permitido.' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const fullInput = contextSummary
        ? `CONTEXTO OPERATIVO ACTUAL EN TIEMPO REAL:\n${contextSummary}\n\nCONSULTA DEL USUARIO:\n${userPrompt}`
        : userPrompt;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: fullInput,
        system_instruction: `${AGENT_INSTRUCTIONS[agent]}\nResponde siempre en español profesional, conciso, estructurado con datos del contexto proporcionado y sin inventar cifras no incluidas en el contexto. Si sugieres una acción crítica (anulación, pago, cambio de tarifa o emisión de manifiesto), indica explícitamente que requiere validación de reglas y confirmación del usuario autorizado.`,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const text = interaction.output_text ?? '';
      if (!text) {
        res.status(502).json({ error: 'El modelo no devolvió texto de respuesta.' });
        return;
      }

      res.json({ agent, reply: text });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error interno consultando Gemini API';
      console.error('Error en /api/ai/agent:', err);
      res.status(500).json({ error: message });
    }
  });

  // Server-side authorization PIN verification (uses ADMIN_PIN_CODES env when configured)
  app.post('/api/security/verify-pin', requireFirebaseAuth, (req: AuthedRequest, res: Response) => {
    const uid = req.firebaseUser?.uid || req.ip || 'anon';
    if (!checkRateLimit(`pin:${uid}`, 8, 5 * 60 * 1000)) {
      res.status(429).json({
        ok: false,
        error: 'Demasiados intentos de PIN. Espera 5 minutos antes de reintentar.',
      });
      return;
    }

    const pin = String((req.body as { pin?: string } | undefined)?.pin || '').trim();
    if (!/^\d{4}$/.test(pin)) {
      res.status(400).json({ ok: false, error: 'El PIN debe ser numérico de 4 dígitos.' });
      return;
    }

    const rawEnvPins = (process.env.ADMIN_PIN_CODES || '').trim();
    if (!rawEnvPins) {
      // No server override configured; signal client to validate against Firestore seguridad_pines
      res.json({ ok: false, fallbackToFirestore: true });
      return;
    }

    const entries = rawEnvPins
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const entry of entries) {
      const [code, label] = entry.split(':').map((x) => x.trim());
      if (code && code === pin) {
        res.json({ ok: true, responsable: label || req.firebaseUser?.email || 'Autorizado' });
        return;
      }
    }

    res.status(403).json({ ok: false, error: 'PIN de autorización incorrecto.' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Entrega Express ERP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'entrega-express-erp' });
  });

  app.post('/api/ai/agent', async (req: Request, res: Response) => {
    try {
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

import React, { useMemo, useState } from 'react';
import {
  Bot,
  Send,
  Loader2,
  ShieldCheck,
  Compass,
  Truck,
  Wrench,
  DollarSign,
  Headphones,
  FileSearch,
  Crown,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { AgentRoleId } from '../types/logistics';
import {
  fmt,
  num,
  SOLD_STATUSES,
  getFleteEfectivo,
  clasificarVehiculo,
} from '../lib/utils';

interface AgentMeta {
  id: AgentRoleId;
  name: string;
  role: string;
  icon: React.ComponentType<{ className?: string }>;
  presets: string[];
}

const AGENTS: AgentMeta[] = [
  {
    id: 'director',
    name: 'Director Logístico',
    role: 'Supervisa toda la operación',
    icon: Crown,
    presets: [
      'Dame un resumen ejecutivo del estado actual de la operación y cuellos de botella.',
      '¿Qué prioridades deberíamos atender hoy entre pendientes, novedades y flota?',
    ],
  },
  {
    id: 'rutas',
    name: 'Agente de Rutas',
    role: 'Recomienda recorridos eficientes',
    icon: Compass,
    presets: [
      '¿Qué pedidos pendientes comparten corredor geográfico para consolidar ruta?',
      'Analiza las ciudades destino más frecuentes y sugiere mejoras de recorrido.',
    ],
  },
  {
    id: 'despachos',
    name: 'Agente de Despachos',
    role: 'Sugiere asignaciones de vehículos',
    icon: Truck,
    presets: [
      'Sugiere la mejor asignación de tipo de vehículo (Turbo/Sencillo/Mula) para los pedidos pendientes.',
      'Evalúa si conviene consolidar entregas pendientes actuales.',
    ],
  },
  {
    id: 'flota',
    name: 'Agente de Flota',
    role: 'Predice mantenimientos',
    icon: Wrench,
    presets: [
      'Analiza los vehículos registrados, vencimientos de SOAT/RTM y mantenimientos pendientes.',
      'Evalúa el rendimiento de combustible y riesgo de parada en flota.',
    ],
  },
  {
    id: 'financiero',
    name: 'Agente Financiero',
    role: 'Analiza costos y rentabilidad',
    icon: DollarSign,
    presets: [
      'Evalúa nuestro porcentaje logístico frente a la política del 8% y señala desvíos.',
      'Resume cuentas por cobrar, anticipos, peajes y liquidaciones pendientes.',
    ],
  },
  {
    id: 'servicio',
    name: 'Agente de Servicio',
    role: 'Atiende consultas y novedades',
    icon: Headphones,
    presets: [
      'Redacta un comunicado profesional para clientes afectados por novedades abiertas.',
      'Prioriza las reclamaciones y devoluciones activas según impacto.',
    ],
  },
  {
    id: 'auditoria',
    name: 'Agente de Auditoría',
    role: 'Detecta inconsistencias y anomalías',
    icon: FileSearch,
    presets: [
      'Audita pedidos con flete superior al 9%, diferencias de cajas/venta o falta de provisión.',
      'Verifica cumplimiento documental Colombia / RNDC y documentos por vencer.',
    ],
  },
];

interface ChatTurn {
  id: string;
  sender: 'user' | 'agent';
  agentName: string;
  text: string;
}

export const IaLogisticaView: React.FC = () => {
  const {
    pedidos,
    vehiculosFlota,
    mantenimientos,
    combustibleCargas,
    peajesGastos,
    novedades,
    finanzasMovimientos,
    documentosCumplimiento,
    bodegaItems,
    notify,
  } = useLogistics();

  const [selectedAgent, setSelectedAgent] = useState<AgentRoleId>('director');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);

  const contextSummary = useMemo(() => {
    const active = pedidos.filter((p) => p.estado !== 'Anulado');
    const pendientes = active.filter((p) => (p.estado || 'Pendiente') === 'Pendiente');
    const despachados = active.filter((p) => SOLD_STATUSES.includes(p.estado || ''));
    const totalVenta = despachados.reduce(
      (s, p) => s + (num(p.facturado) > 0 ? num(p.facturado) : num(p.subtotal)),
      0
    );
    const totalFlete = despachados.reduce((s, p) => s + getFleteEfectivo(p), 0);
    const pctLog = totalVenta > 0 ? (totalFlete / totalVenta) * 100 : 0;

    const excessOrders = despachados
      .filter((p) => {
        const v = num(p.facturado) > 0 ? num(p.facturado) : num(p.subtotal);
        return v > 0 && (getFleteEfectivo(p) / v) * 100 > 9;
      })
      .slice(0, 6)
      .map((p) => `PV ${p.pv} (${p.cliente}, ${p.ciudad}, ${p.transportadora})`);

    const pendingPreview = pendientes.slice(0, 10).map(
      (p) =>
        `PV ${p.pv || p.solicitudNo}: ${p.cliente} -> ${p.ciudad || 'N/D'} | ${num(p.peso)}kg (${clasificarVehiculo(p.peso)}) | ${num(p.cajas)} cj | $${fmt(p.subtotal)}`
    );

    const openNov = novedades
      .filter((n) => n.estado !== 'Cerrada')
      .slice(0, 6)
      .map((n) => `[${n.tipo}] ${n.titulo} (PV ${n.pv || '-'}, Cliente ${n.cliente || '-'})`);

    return JSON.stringify(
      {
        resumenOperacion: {
          pedidosActivos: active.length,
          pendientesDespacho: pendientes.length,
          despachados: despachados.length,
          ventaFacturadaCOP: Math.round(totalVenta),
          costoFleteCOP: Math.round(totalFlete),
          porcentajeLogistico: `${pctLog.toFixed(2)}% (Meta <= 8%)`,
        },
        pendientesMuestra: pendingPreview,
        excesoFleteMayor9Pct: excessOrders,
        flota: {
          vehiculosRegistrados: vehiculosFlota.length,
          unidades: vehiculosFlota.slice(0, 10).map((v) => ({
            placa: v.placa,
            tipo: v.tipoVehiculo,
            propiedad: v.propiedad,
            disponibilidad: v.disponibilidad,
            km: v.kilometrajeActual,
            soatVence: v.fechaVencSOAT,
            rtmVence: v.fechaVencRTM,
          })),
          mantenimientosAbiertos: mantenimientos.filter((m) => m.estado !== 'Completado').length,
          cargasCombustible: combustibleCargas.length,
          peajesRegistrados: peajesGastos.length,
        },
        novedadesAbiertas: openNov,
        finanzasRegistros: finanzasMovimientos.length,
        documentosRNDC: documentosCumplimiento.length,
        bodegaSkus: bodegaItems.length,
      },
      null,
      2
    );
  }, [
    pedidos,
    vehiculosFlota,
    mantenimientos,
    combustibleCargas,
    peajesGastos,
    novedades,
    finanzasMovimientos,
    documentosCumplimiento,
    bodegaItems,
  ]);

  const currentAgentMeta = AGENTS.find((a) => a.id === selectedAgent) || AGENTS[0];

  const sendQuery = async (textToSend?: string) => {
    const q = (textToSend ?? prompt).trim();
    if (!q || loading) return;

    const userMsg: ChatTurn = {
      id: `u-${Date.now()}`,
      sender: 'user',
      agentName: currentAgentMeta.name,
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setPrompt('');
    setLoading(true);

    try {
      const idToken = await (await import('../lib/firebase')).auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error('Debes mantener una sesión activa para consultar el asistente IA.');
      }
      const resp = await fetch('/api/ai/agent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          agent: selectedAgent,
          prompt: q,
          contextSummary,
        }),
      });
      const data = (await resp.json()) as { reply?: string; error?: string };
      if (!resp.ok) {
        throw new Error(data.error || `Error HTTP ${resp.status}`);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'agent',
          agentName: currentAgentMeta.name,
          text: data.reply || 'Sin respuesta del agente.',
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No fue posible consultar al agente IA.';
      notify(msg, 'error');
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'agent',
          agentName: currentAgentMeta.name,
          text: `No se pudo completar el análisis: ${msg}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <Bot className="w-5 h-5 text-cyan-400" />
            Inteligencia Artificial Logística (7 Agentes)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Análisis en tiempo real sobre pedidos, rutas, flota, finanzas y cumplimiento RNDC
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>La IA recomienda y analiza · Operaciones sensibles requieren validación y permisos</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-5">
        {/* 7 Agents Selector */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1.5 h-fit">
          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Seleccionar Agente Especializado
          </div>
          {AGENTS.map((ag) => {
            const Icon = ag.icon;
            const active = ag.id === selectedAgent;
            return (
              <button
                key={ag.id}
                type="button"
                onClick={() => setSelectedAgent(ag.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer flex items-start gap-3 ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-white'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{ag.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{ag.role}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Agent Workspace */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl flex flex-col min-h-[540px]">
          <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-white">{currentAgentMeta.name}</div>
              <div className="text-xs text-slate-400">{currentAgentMeta.role}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {currentAgentMeta.presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={loading}
                  onClick={() => sendQuery(preset)}
                  className="px-2.5 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-md cursor-pointer disabled:opacity-50"
                >
                  {preset.length > 52 ? `${preset.slice(0, 52)}...` : preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-slate-950/50">
            {messages.length === 0 ? (
              <div className="py-16 text-center max-w-md mx-auto space-y-2 text-slate-400">
                <Bot className="w-9 h-9 text-cyan-400 mx-auto" />
                <p className="text-sm font-semibold text-white">
                  {currentAgentMeta.name} listo para analizar
                </p>
                <p className="text-xs leading-relaxed">
                  Selecciona una consulta sugerida o escribe tu pregunta. El agente evalúa en tiempo real tus pedidos, flota, costos, novedades y cumplimiento.
                </p>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.sender === 'user'
                        ? 'bg-cyan-500/20 border border-cyan-500/30 text-white'
                        : 'bg-slate-900 border border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400 mb-1">
                      {m.sender === 'user' ? 'Coordinador' : m.agentName}
                    </div>
                    {m.text}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-cyan-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{currentAgentMeta.name} analizando datos operativos...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery();
            }}
            className="p-4 border-t border-slate-800 flex items-center gap-3"
          >
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={`Pregunta al ${currentAgentMeta.name}...`}
              className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="px-4 py-2.5 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-semibold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Analizar
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

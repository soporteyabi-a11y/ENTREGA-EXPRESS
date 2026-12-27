import React, { useMemo } from 'react';
import {
  Radar,
  Truck,
  PackageCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Users,
  ShieldAlert,
  MapPin,
  ArrowRight,
  Wrench,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { ModuleId, Pedido } from '../types/logistics';
import { fmt, num, getFleteEfectivo } from '../lib/utils';
import { StatusBadge } from '../components/StatusBadge';

interface TorreControlViewProps {
  onNavigate: (module: ModuleId) => void;
  onTrackOnMap: (id: string) => void;
  onEditPedido: (p: Pedido) => void;
}

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (isNaN(target.getTime())) return null;
  const diffMs = target.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export const TorreControlView: React.FC<TorreControlViewProps> = ({
  onNavigate,
  onTrackOnMap,
  onEditPedido,
}) => {
  const {
    pedidos,
    vehiculosFlota,
    novedades,
    mantenimientos,
    documentosCumplimiento,
    bodegaItems,
  } = useLogistics();

  const snapshot = useMemo(() => {
    const active = pedidos.filter((p) => p.estado !== 'Anulado');
    const enPreparacion = active.filter(
      (p) =>
        p.estadoPicking === 'En Picking' ||
        p.estadoPicking === 'Empacado' ||
        p.estado === 'En Cargue'
    );
    const pendientes = active.filter((p) => (p.estado || 'Pendiente') === 'Pendiente');
    const enCurso = active.filter((p) =>
      ['En Tránsito', 'En Sitio / Bodega', 'Despachado'].includes(p.estado || '')
    );
    const completadas = active.filter((p) =>
      ['Entregado', 'Finalizado'].includes(p.estado || '')
    );

    const placasEnRuta = new Set(
      enCurso
        .filter((p) => p.estado === 'En Tránsito' || p.estado === 'En Cargue')
        .map((p) => (p.placaVehiculo || '').trim().toUpperCase())
        .filter(Boolean)
    );
    const vehiculosEnRuta = Math.max(
      placasEnRuta.size,
      vehiculosFlota.filter((v) => v.disponibilidad === 'En Ruta').length
    );
    const vehiculosDisponibles = vehiculosFlota.filter(
      (v) => v.disponibilidad === 'Disponible'
    );
    const conductoresDisponibles = new Set(
      vehiculosDisponibles
        .map((v) => v.conductorHabitual?.trim())
        .filter(Boolean)
    );

    const novedadesAbiertas = novedades.filter((n) => n.estado !== 'Cerrada');
    const devolucionesActivas = active.filter(
      (p) => p.estadoDevolucion && p.estadoDevolucion !== 'Sin Devolución'
    );

    // Operational alerts generator
    const alerts: {
      id: string;
      severity: 'critical' | 'warning' | 'info';
      title: string;
      detail: string;
      targetModule: ModuleId;
      actionLabel: string;
    }[] = [];

    // 1. Fleet document expiration (< 30 days)
    vehiculosFlota.forEach((v) => {
      const soatDays = daysUntil(v.fechaVencSOAT);
      const rtmDays = daysUntil(v.fechaVencRTM);
      if (soatDays !== null && soatDays <= 30) {
        alerts.push({
          id: `soat-${v.id}`,
          severity: soatDays <= 0 ? 'critical' : 'warning',
          title: `SOAT ${soatDays <= 0 ? 'VENCIDO' : `vence en ${soatDays}d`} · ${v.placa}`,
          detail: `${v.marcaModelo} · Vence ${v.fechaVencSOAT}`,
          targetModule: 'vehiculos',
          actionLabel: 'Gestionar Flota',
        });
      }
      if (rtmDays !== null && rtmDays <= 30) {
        alerts.push({
          id: `rtm-${v.id}`,
          severity: rtmDays <= 0 ? 'critical' : 'warning',
          title: `Técnico-Mecánica ${rtmDays <= 0 ? 'VENCIDA' : `vence en ${rtmDays}d`} · ${v.placa}`,
          detail: `${v.marcaModelo} · Vence ${v.fechaVencRTM}`,
          targetModule: 'vehiculos',
          actionLabel: 'Ver Vehículo',
        });
      }
    });

    // 2. RNDC / Compliance expiring docs
    documentosCumplimiento.forEach((doc) => {
      const d = daysUntil(doc.fechaVencimiento);
      if (doc.estado === 'Vencido' || (d !== null && d <= 15)) {
        alerts.push({
          id: `doc-${doc.id}`,
          severity: d !== null && d <= 0 ? 'critical' : 'warning',
          title: `${doc.documentoNombre} (${doc.entidadNombre})`,
          detail: `${doc.entidadTipo} · ${doc.modalidadRNDC} · Vence ${doc.fechaVencimiento || 'Sin fecha'}`,
          targetModule: 'cumplimiento',
          actionLabel: 'Revisar RNDC',
        });
      }
    });

    // 3. Freight policy exceedance (> 9%)
    const highCostOrders = active.filter((p) => {
      const val = num(p.facturado) > 0 ? num(p.facturado) : num(p.subtotal);
      const flt = getFleteEfectivo(p);
      return val > 0 && (flt / val) * 100 > 9;
    });
    if (highCostOrders.length > 0) {
      alerts.push({
        id: 'high-freight',
        severity: 'warning',
        title: `${highCostOrders.length} operaciones superan el 9% de flete`,
        detail: `Política empresarial objetivo ≤ 8%. Revisar tarifas o consolidar despachos.`,
        targetModule: 'diferencias',
        actionLabel: 'Auditar Costos',
      });
    }

    // 4. Low stock in WMS
    const lowStock = bodegaItems.filter((b) => b.stockActual <= b.stockMinimo);
    if (lowStock.length > 0) {
      alerts.push({
        id: 'low-stock',
        severity: 'warning',
        title: `${lowStock.length} referencias bajo stock mínimo en bodega`,
        detail: lowStock.slice(0, 3).map((x) => `${x.sku} (${x.stockActual})`).join(', '),
        targetModule: 'bodega',
        actionLabel: 'Ir a Bodega',
      });
    }

    // 5. Overdue maintenance
    const pendingMant = mantenimientos.filter((m) => m.estado !== 'Completado');
    if (pendingMant.length > 0) {
      alerts.push({
        id: 'maint-open',
        severity: 'info',
        title: `${pendingMant.length} órdenes de mantenimiento abiertas`,
        detail: pendingMant.slice(0, 3).map((m) => `${m.placa} (${m.tipo})`).join(', '),
        targetModule: 'vehiculos',
        actionLabel: 'Ver Taller',
      });
    }

    return {
      enPreparacion,
      pendientes,
      enCurso,
      completadas,
      vehiculosEnRuta,
      vehiculosDisponiblesCount: vehiculosDisponibles.length,
      conductoresDisponiblesCount: conductoresDisponibles.size,
      novedadesAbiertas,
      devolucionesActivas,
      alerts,
    };
  }, [pedidos, vehiculosFlota, novedades, mantenimientos, documentosCumplimiento, bodegaItems]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <Radar className="w-5 h-5 text-cyan-400" />
            Torre de Control Logística
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Visibilidad centralizada de operación en curso, flota disponible, incidencias y alertas de cumplimiento
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('ia-logistica')}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Consultar Asistente IA
          </button>
          <button
            type="button"
            onClick={() => onNavigate('mapas')}
            className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Abrir Mapas Pro
          </button>
        </div>
      </div>

      {/* 8-Tile Control Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Vehículos en Circulación</span>
            <Truck className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">
            {snapshot.vehiculosEnRuta}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {vehiculosFlota.length} registrados en flota
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pedidos en Preparación</span>
            <PackageCheck className="w-4 h-4 text-orange-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-orange-400 mt-1 tabular-nums">
            {snapshot.enPreparacion.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">En picking, empaque o cargue</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Despachos Pendientes</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            {snapshot.pendientes.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Por asignar vehículo</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Entregas en Curso</span>
            <MapPin className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-blue-400 mt-1 tabular-nums">
            {snapshot.enCurso.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Despachados y en tránsito</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Entregas Completadas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {snapshot.completadas.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Entregados / Finalizados</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Conductores / Flota Libre</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">
            {snapshot.conductoresDisponiblesCount} / {snapshot.vehiculosDisponiblesCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Conductores · Unidades libres</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Incidentes y Retrasos</span>
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-rose-400 mt-1 tabular-nums">
            {snapshot.novedadesAbiertas.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {snapshot.devolucionesActivas.length} devoluciones en seguimiento
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Alertas Operativas</span>
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            {snapshot.alerts.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Cumplimiento, costos y stock</div>
        </div>
      </div>

      {/* Main Split: Active Alerts + Active Transit Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Operational Alerts */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Alertas Prioritarias de Atención</h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {snapshot.alerts.length} activas
            </span>
          </div>

          {snapshot.alerts.length === 0 ? (
            <div className="py-10 text-center text-slate-400 border border-dashed border-slate-800 rounded-xl">
              <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto mb-2" />
              <p className="text-xs font-medium text-slate-200">Operación sin alertas críticas</p>
              <p className="text-[11px] text-slate-500 mt-1">
                Documentación vehicular, costos logísticos e inventario bajo parámetros nominales.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {snapshot.alerts.map((al) => (
                <div
                  key={al.id}
                  className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                    al.severity === 'critical'
                      ? 'bg-rose-500/10 border-rose-500/30'
                      : al.severity === 'warning'
                      ? 'bg-amber-500/10 border-amber-500/30'
                      : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">{al.title}</div>
                    <div className="text-[11px] text-slate-300 mt-0.5 truncate">{al.detail}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(al.targetModule)}
                    className="px-2.5 py-1.5 text-[11px] font-semibold bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-slate-700 rounded-lg flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {al.actionLabel}
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Dispatch Monitor */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Despachos en Curso & Preparación</h2>
            <button
              type="button"
              onClick={() => onNavigate('seguimiento')}
              className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Ver seguimiento completo
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800 text-[11px]">
                <tr>
                  <th className="py-2">PV / Cliente</th>
                  <th className="py-2">Destino</th>
                  <th className="py-2">Vehículo / Conductor</th>
                  <th className="py-2 text-center">Estado</th>
                  <th className="py-2 text-right">Rastreo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {snapshot.enCurso.slice(0, 8).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 pr-2">
                      <button
                        type="button"
                        onClick={() => onEditPedido(p)}
                        className="font-mono font-semibold text-cyan-400 hover:underline cursor-pointer"
                      >
                        PV {p.pv || p.solicitudNo}
                      </button>
                      <div className="text-slate-200 truncate max-w-[140px]">{p.cliente}</div>
                    </td>
                    <td className="py-2.5 pr-2 text-slate-300">{p.ciudad || '-'}</td>
                    <td className="py-2.5 pr-2">
                      <div className="font-mono text-amber-300">{p.placaVehiculo || 'Sin placa'}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[120px]">
                        {p.conductor || p.transportadora || '-'}
                      </div>
                    </td>
                    <td className="py-2.5 text-center">
                      <StatusBadge estado={p.estado} />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onTrackOnMap(p.id)}
                        className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-rose-400 cursor-pointer"
                        title="Localizar en Mapa"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {snapshot.enCurso.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      No hay despachos en ruta actualmente.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bottom strip: Active Incidents & Pending Maintenance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Últimas Novedades & Incidentes</h3>
            <button
              type="button"
              onClick={() => onNavigate('dialogo')}
              className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Gestionar Novedades
            </button>
          </div>
          {snapshot.novedadesAbiertas.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Sin incidencias abiertas en bitácora.</p>
          ) : (
            <div className="divide-y divide-slate-800">
              {snapshot.novedadesAbiertas.slice(0, 4).map((n) => (
                <div key={n.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-white">{n.titulo}</div>
                    <div className="text-slate-400 text-[11px] mt-0.5">
                      {n.tipo} · PV {n.pv || '-'} · {n.cliente || '-'}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-rose-400 shrink-0">{n.fecha}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-400" />
              Mantenimientos Programados / En Taller
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('vehiculos')}
              className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Ir a Flota
            </button>
          </div>
          {mantenimientos.filter((m) => m.estado !== 'Completado').length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Sin órdenes de taller pendientes.</p>
          ) : (
            <div className="divide-y divide-slate-800">
              {mantenimientos
                .filter((m) => m.estado !== 'Completado')
                .slice(0, 4)
                .map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-mono font-semibold text-amber-300">
                        {m.placa} · {m.tipo}
                      </div>
                      <div className="text-slate-400 text-[11px]">{m.descripcion}</div>
                    </div>
                    <span className="font-mono text-slate-200 tabular-nums shrink-0">
                      ${fmt(m.costo)}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

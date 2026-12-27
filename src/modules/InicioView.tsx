import React, { useMemo, useState } from 'react';
import {
  Search,
  Layers,
  MapPin,
  Phone,
  Truck,
  Pencil,
  CheckCircle2,
  Plus,
  FileUp,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Pedido } from '../types/logistics';
import {
  fmt,
  num,
  SOLD_STATUSES,
  buildWhatsAppClienteMsg,
  buildWhatsAppConductorMsg,
} from '../lib/utils';
import { PaginationBar } from '../components/PaginationBar';
import { StatusBadge } from '../components/StatusBadge';

interface InicioViewProps {
  onEditPedido: (p: Pedido) => void;
  onNewPedido: () => void;
  onOpenPdf: () => void;
  onTrackOnMap: (id: string) => void;
  onOpenConsolidado: (orders: Pedido[]) => void;
  onQuickStatus: (p: Pedido) => void;
}

export const InicioView: React.FC<InicioViewProps> = ({
  onEditPedido,
  onNewPedido,
  onOpenPdf,
  onTrackOnMap,
  onOpenConsolidado,
  onQuickStatus,
}) => {
  const { pedidos, clientes, notify } = useLogistics();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const pageSize = 8;

  const kpis = useMemo(() => {
    const active = pedidos.filter((p) => p.estado !== 'Anulado');
    const pendientes = active.filter((p) => p.estado === 'Pendiente');
    const enTransito = active.filter((p) =>
      ['En Tránsito', 'En Cargue', 'En Sitio / Bodega', 'Despachado'].includes(p.estado || '')
    );
    const exitosas = active.filter((p) => ['Entregado', 'Finalizado'].includes(p.estado || ''));
    return {
      total: active.length,
      clientesCount: clientes.length,
      enTransito: enTransito.length,
      exitosas: exitosas.length,
      pendientesList: pendientes,
    };
  }, [pedidos, clientes]);

  const filteredPendientes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return kpis.pendientesList;
    return kpis.pendientesList.filter((d) =>
      [d.solicitudNo, d.pv, d.oc, d.cliente, d.ciudad, d.transportadora]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [kpis.pendientesList, search]);

  const totalPages = Math.max(1, Math.ceil(filteredPendientes.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredPendientes.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedOrders = useMemo(
    () => pedidos.filter((p) => selectedIds.has(p.id)),
    [pedidos, selectedIds]
  );

  const handleWhatsAppClient = (d: Pedido) => {
    const cli = clientes.find((c) => c.nombre?.trim().toUpperCase() === d.cliente?.trim().toUpperCase());
    const phone = (cli?.celular || '').replace(/\D/g, '');
    if (!phone) {
      notify(`El cliente ${d.cliente} no tiene celular registrado en Clientes`, 'warning');
      return;
    }
    window.open(
      `https://wa.me/57${phone}?text=${encodeURIComponent(buildWhatsAppClienteMsg(d))}`,
      '_blank'
    );
  };

  const handleWhatsAppDriver = (d: Pedido) => {
    const phone = (d.telefono || '').replace(/\D/g, '');
    if (!phone) {
      notify('Este despacho no tiene celular de conductor registrado', 'warning');
      return;
    }
    window.open(
      `https://wa.me/57${phone}?text=${encodeURIComponent(buildWhatsAppConductorMsg(d))}`,
      '_blank'
    );
  };

  const totalSolicitudesSold = useMemo(
    () => pedidos.filter((p) => SOLD_STATUSES.includes(p.estado || '')).length,
    [pedidos]
  );

  return (
    <div className="space-y-6">
      {/* Header action strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Centro de Operaciones</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Resumen en tiempo real · {totalSolicitudesSold} operaciones despachadas o en curso
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenPdf}
            className="px-3.5 py-2 text-xs font-medium text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <FileUp className="w-4 h-4" />
            Cargar PDF
          </button>
          <button
            type="button"
            onClick={onNewPedido}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nueva Solicitud
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Solicitudes Activas</span>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">
            {kpis.total}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Clientes Registrados</span>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {kpis.clientesCount}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">En Tránsito / Despacho</span>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            {kpis.enTransito}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Entregas Exitosas</span>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {kpis.exitosas}
          </div>
        </div>
      </div>

      {/* Pending queue + Consolidation toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-white">Solicitudes Pendientes</h2>
            <span className="text-xs font-mono text-amber-400 tabular-nums">
              {filteredPendientes.length} pendientes
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenConsolidado(selectedOrders)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Consolidar ({selectedIds.size})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-2.5 py-1.5 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  Limpiar
                </button>
              </div>
            )}

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar PV, OC, cliente o ciudad..."
                className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white w-64 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        {pageItems.length === 0 ? (
          <div className="py-12 text-center text-slate-400 border border-dashed border-slate-800 rounded-xl">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-300">No hay solicitudes pendientes</p>
            <p className="text-xs text-slate-500 mt-1">
              Carga un PDF de pedido o crea una nueva solicitud para iniciar un despacho.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden bg-slate-950/40">
            {pageItems.map((d) => {
              const checked = selectedIds.has(d.id);
              const solLabel =
                d.solicitudNo && d.solicitudNo.startsWith('SOL-')
                  ? d.solicitudNo
                  : d.pv
                  ? `SOL-${d.pv}`
                  : 'S/N';
              return (
                <div
                  key={d.id}
                  className={`p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors hover:bg-slate-900/70 ${
                    checked ? 'bg-cyan-500/5' : ''
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(d.id)}
                      className="mt-1 sm:mt-0 w-4 h-4 accent-emerald-400 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-cyan-400 text-sm">
                          {solLabel}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono text-slate-300">PV {d.pv || 'N/A'}</span>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono text-slate-400">OC {d.oc || 'N/A'}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400">{d.fecha || 'Sin fecha'}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {d.cliente || 'SIN CLIENTE'}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-xs text-slate-400">{d.ciudad || 'Sin ciudad'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-5">
                    <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">Cajas</div>
                        <div className="text-slate-200 font-semibold">{num(d.cajas)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">Peso</div>
                        <div className="text-slate-200 font-semibold">{fmt(d.peso)} kg</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">Subtotal</div>
                        <div className="text-emerald-400 font-semibold">${fmt(d.subtotal)}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge estado={d.estado} onClick={() => onQuickStatus(d)} />

                      <button
                        type="button"
                        onClick={() => handleWhatsAppClient(d)}
                        title="Notificar cliente por WhatsApp"
                        className="p-2 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-cyan-400 cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWhatsAppDriver(d)}
                        title="Instrucciones a conductor por WhatsApp"
                        className="p-2 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-amber-400 cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onTrackOnMap(d.id)}
                        title="Consultar ruta en Mapas Pro"
                        className="p-2 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-rose-400 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditPedido(d)}
                        title="Editar operación"
                        className="p-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <PaginationBar
          page={safePage}
          totalItems={filteredPendientes.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};

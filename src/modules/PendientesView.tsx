import React, { useMemo, useState } from 'react';
import { RotateCcw, Pencil, Layers } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Pedido } from '../types/logistics';
import { fmt, num, getMesEfectivo } from '../lib/utils';
import { PaginationBar } from '../components/PaginationBar';
import { StatusBadge } from '../components/StatusBadge';

interface PendientesViewProps {
  onEditPedido: (p: Pedido) => void;
  onQuickStatus: (p: Pedido) => void;
  onOpenConsolidado: (orders: Pedido[]) => void;
}

export const PendientesView: React.FC<PendientesViewProps> = ({
  onEditPedido,
  onQuickStatus,
  onOpenConsolidado,
}) => {
  const { pedidos } = useLogistics();
  const [fPV, setFPV] = useState('');
  const [fCliente, setFCliente] = useState('');
  const [fMes, setFMes] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const pageSize = 10;

  const basePendientes = useMemo(
    () => pedidos.filter((d) => (d.estado || 'Pendiente') === 'Pendiente'),
    [pedidos]
  );

  const mesesDisponibles = useMemo(() => {
    const s = new Set<string>();
    basePendientes.forEach((d) => {
      const m = getMesEfectivo(d);
      if (m) s.add(m);
    });
    return Array.from(s).sort();
  }, [basePendientes]);

  const filtered = useMemo(() => {
    return basePendientes.filter((d) => {
      if (fPV && !String(d.pv || d.solicitudNo || '').toLowerCase().includes(fPV.toLowerCase())) return false;
      if (fCliente && !String(d.cliente || '').toLowerCase().includes(fCliente.toLowerCase())) return false;
      if (fMes && getMesEfectivo(d) !== fMes.toLowerCase()) return false;
      return true;
    });
  }, [basePendientes, fPV, fCliente, fMes]);

  const stats = useMemo(() => {
    return filtered.reduce(
      (acc, d) => {
        acc.subtotal += num(d.subtotal);
        acc.facturado += num(d.facturado);
        acc.cajas += num(d.cajas);
        acc.peso += num(d.peso);
        return acc;
      },
      { subtotal: 0, facturado: 0, cajas: 0, peso: 0 }
    );
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Pedidos Pendientes de Despacho</h1>
          <p className="text-xs text-slate-400">
            Solicitudes en espera de vehículo o facturación · Selecciona múltiples pedidos para consolidar lote
          </p>
        </div>

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenConsolidado(selectedOrders)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              Consolidar Lote ({selectedIds.size})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-2 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              Limpiar
            </button>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Subtotal Pendiente</span>
          <div className="text-xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            ${fmt(stats.subtotal)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Avance Facturado</span>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            ${fmt(stats.facturado)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Cajas Pendientes</span>
          <div className="text-xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {stats.cajas.toLocaleString('es-CO')}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Peso Pendiente</span>
          <div className="text-xl font-bold font-mono text-white mt-1 tabular-nums">
            {fmt(stats.peso)} kg
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input
          value={fPV}
          onChange={(e) => {
            setFPV(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar PV / Solicitud..."
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        />
        <input
          value={fCliente}
          onChange={(e) => {
            setFCliente(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar Cliente..."
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        />
        <select
          value={fMes}
          onChange={(e) => {
            setFMes(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        >
          <option value="">Todos los meses</option>
          {mesesDisponibles.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setFPV('');
            setFCliente('');
            setFMes('');
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Limpiar Filtros
        </button>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-3.5 py-3 w-10 text-center">Sel.</th>
                <th className="px-3.5 py-3">Fecha / PV</th>
                <th className="px-3.5 py-3">OC</th>
                <th className="px-3.5 py-3">Cliente / Destino</th>
                <th className="px-3.5 py-3 text-right">Cajas</th>
                <th className="px-3.5 py-3 text-right">Peso (kg)</th>
                <th className="px-3.5 py-3 text-right">Subtotal</th>
                <th className="px-3.5 py-3 text-center">Estado</th>
                <th className="px-3.5 py-3 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No hay pedidos pendientes con estos filtros.
                  </td>
                </tr>
              ) : (
                paginated.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-800/40">
                    <td className="px-3.5 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(d.id)}
                        onChange={() => toggleSelect(d.id)}
                        className="w-4 h-4 accent-emerald-400 cursor-pointer"
                      />
                    </td>
                    <td className="px-3.5 py-3 font-mono whitespace-nowrap">
                      <div className="text-cyan-400 font-semibold">PV {d.pv || d.solicitudNo}</div>
                      <div className="text-slate-400 text-[11px]">{d.fecha || '-'}</div>
                    </td>
                    <td className="px-3.5 py-3 font-mono text-slate-300">{d.oc || '-'}</td>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-white max-w-[240px] truncate">{d.cliente}</div>
                      <div className="text-slate-400 text-[11px]">{d.ciudad || '-'}</div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-200">
                      {num(d.cajas)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-200">
                      {fmt(d.peso)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono font-semibold text-amber-300 tabular-nums">
                      ${fmt(d.subtotal)}
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <StatusBadge estado={d.estado || 'Pendiente'} onClick={() => onQuickStatus(d)} />
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => onEditPedido(d)}
                        className="p-1.5 rounded-md border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4">
          <PaginationBar
            page={safePage}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      </div>
    </div>
  );
};

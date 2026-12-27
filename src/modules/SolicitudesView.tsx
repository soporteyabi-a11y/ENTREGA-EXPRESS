import React, { useMemo, useState } from 'react';
import {
  Download,
  RotateCcw,
  Plus,
  FileUp,
  Pencil,
  Trash2,
  ShieldAlert,
  Wrench,
  DatabaseBackup,
  Printer,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Pedido } from '../types/logistics';
import {
  fmt,
  num,
  getMesEfectivo,
  getFleteEfectivo,
  exportPedidosExcel,
  exportFullBackupJson,
} from '../lib/utils';
import { PaginationBar } from '../components/PaginationBar';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';

interface SolicitudesViewProps {
  onEditPedido: (p: Pedido) => void;
  onNewPedido: () => void;
  onOpenPdf: () => void;
  onQuickStatus: (p: Pedido) => void;
  onRequestAnular: (p: Pedido) => void;
  onPrintSolicitud: (p: Pedido) => void;
}

export const SolicitudesView: React.FC<SolicitudesViewProps> = ({
  onEditPedido,
  onNewPedido,
  onOpenPdf,
  onQuickStatus,
  onRequestAnular,
  onPrintSolicitud,
}) => {
  const {
    pedidos,
    transportadoras,
    clientes,
    novedades,
    deletePedido,
    repararMesesInconsistentes,
    repararTodoDespacho,
    notify,
  } = useLogistics();

  const [fPV, setFPV] = useState('');
  const [fOC, setFOC] = useState('');
  const [fFactura, setFFactura] = useState('');
  const [fMes, setFMes] = useState('');
  const [fCliente, setFCliente] = useState('');
  const [fCiudad, setFCiudad] = useState('');
  const [fEstado, setFEstado] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Pedido | null>(null);
  const pageSize = 12;

  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>();
    pedidos.forEach((p) => {
      const m = getMesEfectivo(p);
      if (m) set.add(m);
    });
    return Array.from(set).sort();
  }, [pedidos]);

  const filtered = useMemo(() => {
    return pedidos.filter((d) => {
      if (fPV && !String(d.pv || d.solicitudNo || '').toLowerCase().includes(fPV.toLowerCase())) return false;
      if (fOC && !String(d.oc || '').toLowerCase().includes(fOC.toLowerCase())) return false;
      if (fFactura) {
        const q = fFactura.toLowerCase();
        const inMain = String(d.factura || '').toLowerCase().includes(q);
        const inList = (d.facturas || []).some((f) =>
          String(f.numero || f.factura || '').toLowerCase().includes(q)
        );
        if (!inMain && !inList) return false;
      }
      if (fMes && getMesEfectivo(d) !== fMes.toLowerCase()) return false;
      if (fCliente && !String(d.cliente || '').toLowerCase().includes(fCliente.toLowerCase())) return false;
      if (fCiudad && !String(d.ciudad || '').toLowerCase().includes(fCiudad.toLowerCase())) return false;
      if (fEstado && (d.estado || 'Pendiente') !== fEstado) return false;
      return true;
    });
  }, [pedidos, fPV, fOC, fFactura, fMes, fCliente, fCiudad, fEstado]);

  const resumen = useMemo(() => {
    return filtered.reduce(
      (acc, d) => {
        if (d.estado === 'Anulado') return acc;
        acc.cajas += num(d.cajas);
        acc.peso += num(d.peso);
        acc.valor += num(d.subtotal);
        acc.facturado += num(d.facturado);
        acc.flete += getFleteEfectivo(d);
        return acc;
      },
      { cajas: 0, peso: 0, valor: 0, facturado: 0, flete: 0 }
    );
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const resetFilters = () => {
    setFPV('');
    setFOC('');
    setFFactura('');
    setFMes('');
    setFCliente('');
    setFCiudad('');
    setFEstado('');
    setPage(1);
  };

  const handleDelete = (p: Pedido) => {
    setDeleteTarget(p);
  };

  const confirmDelete = async (reason?: string) => {
    if (!deleteTarget) return;
    try {
      await deletePedido(deleteTarget.id, reason);
      notify('Registro eliminado y auditado', 'success');
      setDeleteTarget(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar';
      notify(msg, 'error');
    }
  };

  const handleRepairMeses = async () => {
    const count = await repararMesesInconsistentes();
    notify(`Meses reparados en ${count} registros`, 'success');
  };

  const handleRepairDespachos = async () => {
    const count = await repararTodoDespacho();
    notify(`Estados y fechas sincronizados en ${count} registros`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Gestión de Solicitudes</h1>
          <p className="text-xs text-slate-400">
            Registro maestro de pedidos, facturación y asignación logística
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPdf}
            className="px-3 py-2 text-xs font-medium text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={onNewPedido}
            className="px-3 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva Solicitud
          </button>
          <button
            type="button"
            onClick={() => {
              if (!exportPedidosExcel(filtered, 'Solicitudes_Filtradas')) {
                notify('No hay datos para exportar', 'warning');
              }
            }}
            className="px-3 py-2 text-xs font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Excel Filtrado
          </button>
          <button
            type="button"
            onClick={() =>
              exportFullBackupJson({ pedidos, transportadoras, clientes, novedades })
            }
            className="px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <DatabaseBackup className="w-3.5 h-3.5" />
            Backup JSON
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <input
            value={fPV}
            onChange={(e) => {
              setFPV(e.target.value);
              setPage(1);
            }}
            placeholder="PV / Solicitud..."
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
          />
          <input
            value={fOC}
            onChange={(e) => {
              setFOC(e.target.value);
              setPage(1);
            }}
            placeholder="Orden Compra..."
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
          />
          <input
            value={fFactura}
            onChange={(e) => {
              setFFactura(e.target.value);
              setPage(1);
            }}
            placeholder="Factura..."
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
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
          <input
            value={fCliente}
            onChange={(e) => {
              setFCliente(e.target.value);
              setPage(1);
            }}
            placeholder="Cliente..."
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
          />
          <input
            value={fCiudad}
            onChange={(e) => {
              setFCiudad(e.target.value);
              setPage(1);
            }}
            placeholder="Ciudad..."
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
          />
          <select
            value={fEstado}
            onChange={(e) => {
              setFEstado(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
          >
            <option value="">Todos los estados</option>
            <option value="Pendiente">Pendiente</option>
            <option value="En Cargue">En Cargue</option>
            <option value="En Tránsito">En Tránsito</option>
            <option value="En Sitio / Bodega">En Sitio / Bodega</option>
            <option value="Despachado">Despachado</option>
            <option value="Entregado">Entregado</option>
            <option value="Finalizado">Finalizado</option>
            <option value="Anulado">Anulado</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-300">
            <span>
              Registros: <strong className="text-white">{filtered.length}</strong> / {pedidos.length}
            </span>
            <span>
              Cajas: <strong className="text-cyan-400">{resumen.cajas.toLocaleString('es-CO')}</strong>
            </span>
            <span>
              Peso: <strong className="text-cyan-400">{fmt(resumen.peso)} kg</strong>
            </span>
            <span>
              Subtotal: <strong className="text-emerald-400">${fmt(resumen.valor)}</strong>
            </span>
            <span>
              Fletes: <strong className="text-amber-400">${fmt(resumen.flete)}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRepairMeses}
              className="px-2.5 py-1 text-xs text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 rounded-md flex items-center gap-1 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              Reparar Meses
            </button>
            <button
              type="button"
              onClick={handleRepairDespachos}
              className="px-2.5 py-1 text-xs text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 rounded-md flex items-center gap-1 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              Sincronizar Despachos
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-1 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-md flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Limpiar
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-3.5 py-3">Fecha / Solicitud</th>
                <th className="px-3.5 py-3">PV / OC / Factura</th>
                <th className="px-3.5 py-3">Cliente / Destino</th>
                <th className="px-3.5 py-3 text-right">Cajas / Peso</th>
                <th className="px-3.5 py-3 text-right">Subtotal / Facturado</th>
                <th className="px-3.5 py-3">Operador / Flete</th>
                <th className="px-3.5 py-3 text-center">Estado</th>
                <th className="px-3.5 py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No se encontraron registros con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                paginated.map((d) => {
                  const flete = getFleteEfectivo(d);
                  const baseVal = num(d.facturado) > 0 ? num(d.facturado) : num(d.subtotal);
                  const pct = baseVal > 0 ? (flete / baseVal) * 100 : 0;
                  return (
                    <tr key={d.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-cyan-400">
                          {d.solicitudNo || (d.pv ? `SOL-${d.pv}` : 'S/N')}
                        </div>
                        <div className="text-slate-400 font-mono text-[11px]">
                          {d.fecha || '-'} · {d.mes || '-'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap font-mono">
                        <div className="text-white font-semibold">PV {d.pv || '-'}</div>
                        <div className="text-slate-400 text-[11px]">
                          OC {d.oc || '-'} · Fac {d.factura || '-'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-white max-w-[220px] truncate">
                          {d.cliente || 'N/A'}
                        </div>
                        <div className="text-slate-400 text-[11px]">{d.ciudad || 'Sin ciudad'}</div>
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-slate-200">{num(d.cajas)} cj</div>
                        <div className="text-slate-400 text-[11px]">{fmt(d.peso)} kg</div>
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-emerald-400 font-semibold">${fmt(d.subtotal)}</div>
                        <div className="text-slate-400 text-[11px]">
                          Fact: ${fmt(d.facturado)}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="text-slate-200 font-medium max-w-[160px] truncate">
                          {d.transportadora || 'Sin asignar'}
                        </div>
                        <div className="font-mono text-[11px] text-amber-300 tabular-nums">
                          ${fmt(flete)} ({pct.toFixed(2)}%)
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <StatusBadge estado={d.estado} onClick={() => onQuickStatus(d)} />
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditPedido(d)}
                            title="Editar"
                            className="p-1.5 rounded-md border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintSolicitud(d)}
                            title="Imprimir Solicitud"
                            className="p-1.5 rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {d.estado !== 'Anulado' && (
                            <button
                              type="button"
                              onClick={() => onRequestAnular(d)}
                              title="Anular con PIN"
                              className="p-1.5 rounded-md border border-amber-500/30 text-amber-300 hover:bg-amber-500/15 cursor-pointer"
                            >
                              <ShieldAlert className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(d)}
                            title="Eliminar"
                            className="p-1.5 rounded-md border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar Solicitud / Pedido"
        description={`Se eliminará definitivamente el registro PV ${deleteTarget?.pv || deleteTarget?.solicitudNo || ''} (${deleteTarget?.cliente || 'Sin cliente'}). Esta acción queda registrada en la bitácora de auditoría.`}
        confirmLabel="Eliminar y Auditar"
        danger
        requireReason
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

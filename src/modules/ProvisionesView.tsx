import React, { useMemo, useState } from 'react';
import {
  Download,
  Calculator,
  Printer,
  FileText,
  X,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Pedido } from '../types/logistics';
import {
  fmtCOP,
  getFleteEfectivo,
  esOperadorFredy,
  getMesEfectivo,
  exportProvisionesExcel,
  num,
} from '../lib/utils';
import { PaginationBar } from '../components/PaginationBar';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';

export const ProvisionesView: React.FC = () => {
  const { pedidos, transportadoras, savePedido, recalcularFletesFredy, notify } = useLogistics();
  const [txtFilter, setTxtFilter] = useState('');
  const [mesFilter, setMesFilter] = useState('');
  const [opFilter, setOpFilter] = useState('');
  const [estadoProvFilter, setEstadoProvFilter] = useState<'Pendiente' | 'Facturado' | 'Anulado' | 'Todos'>('Pendiente');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [soporteOpen, setSoporteOpen] = useState(false);
  const [vistaResumida, setVistaResumida] = useState(false);
  const [editingProvId, setEditingProvId] = useState<string | null>(null);
  const [editingProvVal, setEditingProvVal] = useState('');
  const [recalcTarget, setRecalcTarget] = useState<Pedido[] | null>(null);
  const pageSize = 10;

  const operadoresUnicos = useMemo(() => {
    const set = new Set<string>();
    transportadoras.forEach((t) => t.nombre && set.add(t.nombre.trim().toUpperCase()));
    pedidos.forEach((d) => d.transportadora && set.add(d.transportadora.trim().toUpperCase()));
    return Array.from(set).sort();
  }, [transportadoras, pedidos]);

  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>();
    pedidos.forEach((d) => {
      const m = getMesEfectivo(d);
      if (m) set.add(m);
    });
    return Array.from(set).sort();
  }, [pedidos]);

  const filtered = useMemo(() => {
    const q = txtFilter.trim().toLowerCase();
    return pedidos.filter((d) => {
      const estadoReg = (d.estado || 'Pendiente').trim();
      if (estadoReg === 'Pendiente' || estadoReg === 'En Cargue') return false;

      if (q) {
        const match = [d.pv, d.solicitudNo, d.oc, d.factura, d.cliente, d.ciudad, d.transportadora]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q));
        if (!match) return false;
      }

      if (mesFilter && getMesEfectivo(d) !== mesFilter.toLowerCase()) return false;
      if (opFilter && (d.transportadora || '').toUpperCase().trim() !== opFilter) return false;

      const fp = (d.facturaProv || '').trim().toUpperCase();
      const isPend = !fp || fp === 'PENDIENTE' || fp === 'N/A';
      if (estadoProvFilter === 'Pendiente' && !isPend) return false;
      if (estadoProvFilter === 'Facturado' && isPend) return false;
      if (estadoProvFilter === 'Anulado' && d.estado !== 'Anulado') return false;
      return true;
    });
  }, [pedidos, txtFilter, mesFilter, opFilter, estadoProvFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedItems = useMemo(
    () => pedidos.filter((d) => selectedIds.has(d.id)),
    [pedidos, selectedIds]
  );

  const totalFleteFiltered = useMemo(
    () => filtered.reduce((sum, d) => sum + getFleteEfectivo(d), 0),
    [filtered]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePageAll = () => {
    const allChecked = paginated.length > 0 && paginated.every((d) => selectedIds.has(d.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      paginated.forEach((d) => {
        if (allChecked) next.delete(d.id);
        else next.add(d.id);
      });
      return next;
    });
  };

  const handleRecalcFredy = () => {
    const fredyItems = filtered.filter((d) => esOperadorFredy(d.transportadora));
    if (fredyItems.length === 0) {
      notify('No hay registros de Fredy Hernández en el filtro actual', 'warning');
      return;
    }
    setRecalcTarget(fredyItems);
  };

  const handleSaveProvNum = async (d: Pedido) => {
    await savePedido(d.id, { facturaProv: editingProvVal.trim() });
    setEditingProvId(null);
    notify('Número de provisión actualizado', 'success');
  };

  const soporteTotal = useMemo(
    () => selectedItems.reduce((sum, d) => sum + getFleteEfectivo(d), 0),
    [selectedItems]
  );

  const soporteAgrupado = useMemo(() => {
    const map: Record<string, { cliente: string; cantidad: number; total: number }> = {};
    selectedItems.forEach((d) => {
      const cli = (d.cliente || 'SIN CLIENTE').toUpperCase();
      if (!map[cli]) map[cli] = { cliente: cli, cantidad: 0, total: 0 };
      map[cli].cantidad += 1;
      map[cli].total += getFleteEfectivo(d);
    });
    return Object.values(map);
  }, [selectedItems]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">
            Control Financiero de Provisiones
          </h1>
          <p className="text-xs text-slate-400">
            Auditoría de fletes, asignación de facturas de provisión y emisión de soportes de pago
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRecalcFredy}
            className="px-3 py-2 text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5" />
            Recalcular Fredy
          </button>
          <button
            type="button"
            onClick={() => {
              if (selectedItems.length === 0) {
                notify('Seleccione al menos una provisión para generar el soporte de pago', 'warning');
                return;
              }
              setSoporteOpen(true);
            }}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Soporte de Pago ({selectedItems.length})
          </button>
          <button
            type="button"
            onClick={() => {
              if (!exportProvisionesExcel(filtered)) {
                notify('No hay provisiones para exportar', 'warning');
              }
            }}
            className="px-3 py-2 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          value={txtFilter}
          onChange={(e) => {
            setTxtFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar PV, OC, Factura o Cliente..."
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        />
        <select
          value={mesFilter}
          onChange={(e) => {
            setMesFilter(e.target.value);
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
        <select
          value={opFilter}
          onChange={(e) => {
            setOpFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        >
          <option value="">Todos los operadores</option>
          {operadoresUnicos.map((op) => (
            <option key={op} value={op}>
              {op}
            </option>
          ))}
        </select>
        <select
          value={estadoProvFilter}
          onChange={(e) => {
            setEstadoProvFilter(e.target.value as typeof estadoProvFilter);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        >
          <option value="Pendiente">Provisión Pendiente</option>
          <option value="Facturado">Provisión Facturada</option>
          <option value="Anulado">Pedidos Anulados</option>
          <option value="Todos">Todos</option>
        </select>
        <div className="flex items-center justify-end px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono tabular-nums">
          <span className="text-slate-400 mr-2">Total Fletes:</span>
          <strong className="text-emerald-400">{fmtCOP(totalFleteFiltered)}</strong>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-3.5 py-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={
                      paginated.length > 0 && paginated.every((d) => selectedIds.has(d.id))
                    }
                    onChange={togglePageAll}
                    className="w-4 h-4 accent-cyan-400 cursor-pointer"
                  />
                </th>
                <th className="px-3.5 py-3">Solicitud / PV</th>
                <th className="px-3.5 py-3">Cliente / Destino</th>
                <th className="px-3.5 py-3">Operador</th>
                <th className="px-3.5 py-3 text-right">Costo Flete</th>
                <th className="px-3.5 py-3">Factura Provisión</th>
                <th className="px-3.5 py-3 text-center">Estado Pedido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No se encontraron provisiones con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                paginated.map((d) => {
                  const isFredy = esOperadorFredy(d.transportadora);
                  const cost = getFleteEfectivo(d);
                  const stored = num(d.transporte || d.precioR1 || 0);
                  const hasFredyDiff = isFredy && stored > 0 && Math.abs(cost - stored) > 10;
                  const factProv = isFredy ? 'N/A' : d.facturaProv || 'PENDIENTE';
                  return (
                    <tr key={d.id} className="hover:bg-slate-800/40">
                      <td className="px-3.5 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(d.id)}
                          onChange={() => toggleSelect(d.id)}
                          className="w-4 h-4 accent-cyan-400 cursor-pointer"
                        />
                      </td>
                      <td className="px-3.5 py-3 font-mono whitespace-nowrap">
                        <div className="text-cyan-400 font-semibold">
                          {d.solicitudNo || d.pv || 'S/N'}
                        </div>
                        <div className="text-slate-400 text-[11px]">
                          PV {d.pv || '-'} · Fac {d.factura || '-'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-white max-w-[210px] truncate">
                          {d.cliente || '-'}
                        </div>
                        <div className="text-slate-400 text-[11px]">
                          {d.ciudad || '-'} · {d.mes || '-'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-slate-200 max-w-[160px] truncate">
                        {d.transportadora || 'SIN ASIGNAR'}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                        {fmtCOP(cost)}
                        {hasFredyDiff && (
                          <span
                            title={`Almacenado: ${fmtCOP(stored)}`}
                            className="inline-flex ml-1 text-amber-400"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 font-mono">
                        {isFredy ? (
                          <span className="text-slate-500">N/A</span>
                        ) : editingProvId === d.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              value={editingProvVal}
                              onChange={(e) => setEditingProvVal(e.target.value)}
                              className="w-28 px-2 py-1 bg-slate-950 border border-cyan-500 rounded text-white text-xs"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveProvNum(d)}
                              className="p-1 text-emerald-400 hover:bg-slate-800 rounded cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProvId(d.id);
                              setEditingProvVal(d.facturaProv || '');
                            }}
                            title="Clic para asignar factura de provisión"
                            className={`text-xs font-semibold hover:underline cursor-pointer ${
                              factProv.toUpperCase() === 'PENDIENTE'
                                ? 'text-rose-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {factProv}
                          </button>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <StatusBadge estado={d.estado || 'Despachado'} />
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

      {/* Soporte de Pago Modal + Printable Area */}
      {soporteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[92vh] bg-slate-900 border border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 no-print">
              <h3 className="text-base font-bold text-white">
                Vista Previa: Soporte de Pago de Provisión {vistaResumida ? '(Resumido)' : ''}
              </h3>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vistaResumida}
                    onChange={(e) => setVistaResumida(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  Vista Resumida por Cliente
                </label>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir Soporte
                </button>
                <button
                  type="button"
                  onClick={() => setSoporteOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-white text-slate-900 print-area">
              <div className="border-b-2 border-slate-900 pb-4 mb-4 flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">LATIN PRODUCTS SAS</h2>
                  <p className="text-xs text-slate-600">
                    SOPORTE DE PAGO DE PROVISIÓN {vistaResumida ? '(RESUMIDO)' : ''}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <div>
                    <strong>Fecha:</strong> {new Date().toLocaleDateString('es-CO')}
                  </div>
                  <div>
                    <strong>Beneficiario:</strong>{' '}
                    {(selectedItems[0]?.transportadora || '---').toUpperCase()}
                  </div>
                  <div>
                    <strong>Mes Gestión:</strong> {(selectedItems[0]?.mes || '---').toUpperCase()}
                  </div>
                </div>
              </div>

              <table className="w-full text-xs border-collapse border border-slate-900">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-900 px-3 py-2 text-left">
                      {vistaResumida ? 'CANTIDAD' : 'PV'}
                    </th>
                    <th className="border border-slate-900 px-3 py-2 text-left">OC / FACTURA</th>
                    <th className="border border-slate-900 px-3 py-2 text-left">CLIENTE</th>
                    <th className="border border-slate-900 px-3 py-2 text-right">VALOR FLETE</th>
                  </tr>
                </thead>
                <tbody>
                  {vistaResumida
                    ? soporteAgrupado.map((g) => (
                        <tr key={g.cliente}>
                          <td className="border border-slate-900 px-3 py-2 font-semibold">
                            {g.cantidad} SERVICIO{g.cantidad > 1 ? 'S' : ''}
                          </td>
                          <td className="border border-slate-900 px-3 py-2 text-slate-500">
                            - RESUMEN GRUPAL -
                          </td>
                          <td className="border border-slate-900 px-3 py-2 font-semibold">
                            {g.cliente}
                          </td>
                          <td className="border border-slate-900 px-3 py-2 text-right font-mono font-bold">
                            {fmtCOP(g.total)}
                          </td>
                        </tr>
                      ))
                    : selectedItems.map((d) => {
                        const refs = [d.oc && `OC: ${d.oc}`, d.factura && `FAC: ${d.factura}`]
                          .filter(Boolean)
                          .join(' / ');
                        return (
                          <tr key={d.id}>
                            <td className="border border-slate-900 px-3 py-2 font-mono font-semibold">
                              {d.pv || d.id}
                            </td>
                            <td className="border border-slate-900 px-3 py-2 font-mono">
                              {refs || '---'}
                            </td>
                            <td className="border border-slate-900 px-3 py-2 font-semibold">
                              {d.cliente || '---'}
                            </td>
                            <td className="border border-slate-900 px-3 py-2 text-right font-mono font-bold">
                              {fmtCOP(getFleteEfectivo(d))}
                            </td>
                          </tr>
                        );
                      })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold">
                    <td colSpan={3} className="border border-slate-900 px-3 py-2 text-right">
                      TOTAL A PAGAR
                    </td>
                    <td className="border border-slate-900 px-3 py-2 text-right font-mono text-sm">
                      {fmtCOP(soporteTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(recalcTarget && recalcTarget.length > 0)}
        title="Recalcular Fletes Fredy Hernández"
        description={`Se recalcularán y guardarán en Firestore ${recalcTarget?.length || 0} registros de Fredy Hernández según tarifa (3.5% + $400/caja).`}
        confirmLabel="Recalcular Lote"
        onConfirm={async () => {
          if (!recalcTarget) return;
          const count = await recalcularFletesFredy(recalcTarget);
          notify(`${count} fletes de Fredy Hernández actualizados`, 'success');
          setRecalcTarget(null);
        }}
        onCancel={() => setRecalcTarget(null)}
      />
    </div>
  );
};

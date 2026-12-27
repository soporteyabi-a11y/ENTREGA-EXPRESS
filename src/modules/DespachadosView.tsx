import React, { useMemo, useState } from 'react';
import { Download, RotateCcw, Pencil, Truck } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Pedido } from '../types/logistics';
import {
  fmt,
  num,
  SOLD_STATUSES,
  getMesEfectivo,
  getFleteEfectivo,
  exportPedidosExcel,
} from '../lib/utils';
import { PaginationBar } from '../components/PaginationBar';
import { StatusBadge } from '../components/StatusBadge';

interface DespachadosViewProps {
  onEditPedido: (p: Pedido) => void;
  onQuickStatus: (p: Pedido) => void;
}

export const DespachadosView: React.FC<DespachadosViewProps> = ({
  onEditPedido,
  onQuickStatus,
}) => {
  const { pedidos, transportadoras, notify } = useLogistics();
  const [fPV, setFPV] = useState('');
  const [fCliente, setFCliente] = useState('');
  const [fFactura, setFFactura] = useState('');
  const [fTrans, setFTrans] = useState('');
  const [fMes, setFMes] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const baseDespachados = useMemo(
    () => pedidos.filter((d) => SOLD_STATUSES.includes(d.estado || '')),
    [pedidos]
  );

  const mesesDisponibles = useMemo(() => {
    const s = new Set<string>();
    baseDespachados.forEach((d) => {
      const m = getMesEfectivo(d);
      if (m) s.add(m);
    });
    return Array.from(s).sort();
  }, [baseDespachados]);

  const filtered = useMemo(() => {
    return baseDespachados.filter((d) => {
      if (fPV && !String(d.pv || d.solicitudNo || '').toLowerCase().includes(fPV.toLowerCase())) return false;
      if (fCliente && !String(d.cliente || '').toLowerCase().includes(fCliente.toLowerCase())) return false;
      if (fFactura && !String(d.factura || '').toLowerCase().includes(fFactura.toLowerCase())) return false;
      if (fTrans && (d.transportadora || '').toUpperCase() !== fTrans.toUpperCase()) return false;
      if (fMes && getMesEfectivo(d) !== fMes.toLowerCase()) return false;
      return true;
    });
  }, [baseDespachados, fPV, fCliente, fFactura, fTrans, fMes]);

  const stats = useMemo(() => {
    let subtotal = 0;
    let facturado = 0;
    let cajas = 0;
    let peso = 0;
    let transporte = 0;
    const clientesUnicos = new Set<string>();

    filtered.forEach((d) => {
      subtotal += num(d.subtotal);
      facturado += num(d.facturado) > 0 ? num(d.facturado) : num(d.subtotal);
      cajas += num(d.cajasFact) > 0 ? num(d.cajasFact) : num(d.cajas);
      peso += num(d.pesoFact) > 0 ? num(d.pesoFact) : num(d.peso);
      transporte += getFleteEfectivo(d);
      if (d.cliente) clientesUnicos.add(d.cliente);
    });

    return {
      subtotal,
      facturado,
      cajas,
      peso,
      transporte,
      clientesCount: clientesUnicos.size,
      pctFlete: facturado > 0 ? (transporte / facturado) * 100 : 0,
    };
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const reset = () => {
    setFPV('');
    setFCliente('');
    setFFactura('');
    setFTrans('');
    setFMes('');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Historial de Pedidos Despachados</h1>
          <p className="text-xs text-slate-400">
            Control de facturación despachada, costos de flete y eficiencia por transportadora
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!exportPedidosExcel(filtered, 'Despachados')) {
              notify('No hay registros despachados para exportar', 'warning');
            }
          }}
          className="px-3.5 py-2 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Exportar Excel ({filtered.length})
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Subtotal Pedido</span>
          <div className="text-lg font-bold font-mono text-white mt-1 tabular-nums">
            ${fmt(stats.subtotal)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Valor Facturado</span>
          <div className="text-lg font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            ${fmt(stats.facturado)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Cajas Despachadas</span>
          <div className="text-lg font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {stats.cajas.toLocaleString('es-CO')}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Peso Total</span>
          <div className="text-lg font-bold font-mono text-slate-200 mt-1 tabular-nums">
            {fmt(stats.peso)} kg
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Costo Transporte</span>
          <div className="text-lg font-bold font-mono text-amber-400 mt-1 tabular-nums">
            ${fmt(stats.transporte)}
          </div>
        </div>
      </div>

      {/* Filters + Carrier Summary */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <input
            value={fPV}
            onChange={(e) => {
              setFPV(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar PV..."
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
          />
          <input
            value={fCliente}
            onChange={(e) => {
              setFCliente(e.target.value);
              setPage(1);
            }}
            placeholder="Cliente..."
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
          />
          <input
            value={fFactura}
            onChange={(e) => {
              setFFactura(e.target.value);
              setPage(1);
            }}
            placeholder="Factura..."
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
          />
          <select
            value={fTrans}
            onChange={(e) => {
              setFTrans(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
          >
            <option value="">Todas las transportadoras</option>
            {transportadoras.map((t) => (
              <option key={t.id} value={t.nombre}>
                {t.nombre}
              </option>
            ))}
          </select>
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
            onClick={reset}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpiar
          </button>
        </div>

        {fTrans && (
          <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-slate-800 text-xs text-slate-300 font-mono">
            <span className="flex items-center gap-1.5 text-cyan-400 font-sans font-semibold">
              <Truck className="w-4 h-4" /> Resumen {fTrans}
            </span>
            <span>Clientes atendidos: <strong className="text-white">{stats.clientesCount}</strong></span>
            <span>Costo acumulado: <strong className="text-amber-400">${fmt(stats.transporte)}</strong></span>
            <span>% Flete / Facturado: <strong className="text-emerald-400">{stats.pctFlete.toFixed(2)}%</strong></span>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-3.5 py-3">Fecha / PV</th>
                <th className="px-3.5 py-3">Factura</th>
                <th className="px-3.5 py-3">Cliente / Destino</th>
                <th className="px-3.5 py-3 text-right">Cajas / Peso</th>
                <th className="px-3.5 py-3 text-right">Facturado</th>
                <th className="px-3.5 py-3">Transportadora / Placa</th>
                <th className="px-3.5 py-3 text-right">Flete / %</th>
                <th className="px-3.5 py-3 text-center">Estado</th>
                <th className="px-3.5 py-3 text-center">Editar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No hay pedidos despachados que coincidan con el filtro.
                  </td>
                </tr>
              ) : (
                paginated.map((d) => {
                  const fac = num(d.facturado) > 0 ? num(d.facturado) : num(d.subtotal);
                  const flete = getFleteEfectivo(d);
                  const pct = fac > 0 ? (flete / fac) * 100 : 0;
                  return (
                    <tr key={d.id} className="hover:bg-slate-800/40">
                      <td className="px-3.5 py-3 whitespace-nowrap font-mono">
                        <div className="text-cyan-400 font-semibold">PV {d.pv || d.solicitudNo}</div>
                        <div className="text-slate-400 text-[11px]">{d.fecha || '-'}</div>
                      </td>
                      <td className="px-3.5 py-3 font-mono text-slate-200 whitespace-nowrap">
                        {d.factura || '-'}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-white max-w-[200px] truncate">{d.cliente}</div>
                        <div className="text-slate-400 text-[11px]">{d.ciudad || '-'}</div>
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-slate-200">{num(d.cajasFact) || num(d.cajas)} cj</div>
                        <div className="text-slate-400 text-[11px]">{fmt(num(d.pesoFact) || num(d.peso))} kg</div>
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                        ${fmt(fac)}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="text-slate-200 font-medium max-w-[160px] truncate">
                          {d.transportadora || 'Sin asignar'}
                        </div>
                        <div className="text-slate-400 font-mono text-[11px]">
                          {d.placaVehiculo || '-'} · {d.conductor || '-'}
                        </div>
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-amber-300 font-semibold">${fmt(flete)}</div>
                        <div className="text-slate-400 text-[11px]">{pct.toFixed(2)}%</div>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <StatusBadge estado={d.estado} onClick={() => onQuickStatus(d)} />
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
    </div>
  );
};

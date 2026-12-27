import React, { useMemo, useState } from 'react';
import { Trash2, Search } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import { num, fmtCOP, normalizarTexto } from '../lib/utils';
import { ChartCanvas } from '../components/ChartCanvas';
import { PaginationBar } from '../components/PaginationBar';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import type { Pedido } from '../types/logistics';
import type { ChartConfiguration } from 'chart.js';

export const DiferenciasView: React.FC = () => {
  const { pedidos, deletePedido, notify } = useLogistics();
  const [search, setSearch] = useState('');
  const [mesFilter, setMesFilter] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Pedido | null>(null);
  const pageSize = 10;

  const mesesOptions = useMemo(() => {
    const map = new Set<string>();
    pedidos.forEach((p) => {
      const f =
        p.fechaAjuste ||
        p.fechaDespacho ||
        p.fechaSalida ||
        p.fechaEntrada ||
        p.fechaFactura ||
        p.fecha ||
        '';
      const match = f.match(/(\d{4})-(\d{2})/);
      if (match) map.add(`${match[1]}-${match[2]}`);
    });
    return Array.from(map).sort().reverse();
  }, [pedidos]);

  const registrosPerdida = useMemo(() => {
    const term = normalizarTexto(search);
    return pedidos
      .map((p) => {
        const dSub =
          num(p.difSubtotal) !== 0
            ? num(p.difSubtotal)
            : num(p.subtotalFacturado || p.facturado || 0) - num(p.subtotal || 0);
        const dCajas =
          num(p.difCajas) !== 0
            ? num(p.difCajas)
            : num(p.cajasDespachadas || p.cajasFact || 0) - num(p.cajas || 0);
        const dPeso =
          num(p.difPeso) !== 0
            ? num(p.difPeso)
            : num(p.pesoDespachado || p.pesoFact || 0) - num(p.peso || 0);
        return { p, dSub, dCajas, dPeso };
      })
      .filter(({ p, dSub }) => {
        if (p.estado === 'Anulado') return false;
        if (dSub >= -1) return false;
        const fecha =
          p.fechaAjuste ||
          p.fechaDespacho ||
          p.fechaSalida ||
          p.fechaEntrada ||
          p.fechaFactura ||
          p.fecha ||
          '';
        const match = fecha.match(/(\d{4})-(\d{2})/);
        const mesStr = match ? `${match[1]}-${match[2]}` : fecha ? 'S/F' : '';
        if (mesFilter && mesStr !== mesFilter) return false;
        if (term) {
          const coincide = [p.pv, p.cliente, p.oc, p.ciudad, p.transportadora, p.factura]
            .filter(Boolean)
            .some((v) => normalizarTexto(String(v)).includes(term));
          if (!coincide) return false;
        }
        return true;
      });
  }, [pedidos, search, mesFilter]);

  const analytics = useMemo(() => {
    let totalVenta = 0;
    let totalPerdida = 0;
    let totalPeso = 0;
    let totalCajas = 0;
    const porCliente: Record<string, number> = {};
    const porMes: Record<string, number> = {};

    registrosPerdida.forEach(({ p, dSub, dCajas, dPeso }) => {
      totalVenta += num(p.subtotal);
      totalPerdida += Math.abs(dSub);
      totalPeso += Math.abs(dPeso);
      totalCajas += Math.abs(dCajas);
      const cli = p.cliente || 'SIN CLIENTE';
      porCliente[cli] = (porCliente[cli] || 0) + Math.abs(dSub);

      const fecha =
        p.fechaAjuste ||
        p.fechaDespacho ||
        p.fechaSalida ||
        p.fechaEntrada ||
        p.fechaFactura ||
        p.fecha ||
        '';
      const match = fecha.match(/(\d{4})-(\d{2})/);
      const mesStr = match ? `${match[1]}-${match[2]}` : 'S/F';
      porMes[mesStr] = (porMes[mesStr] || 0) + Math.abs(dSub);
    });

    const impacto = totalVenta > 0 ? (totalPerdida / totalVenta) * 100 : 0;
    return { totalPerdida, totalPeso, totalCajas, impacto, porCliente, porMes };
  }, [registrosPerdida]);

  const clientChartConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const sorted = Object.entries(analytics.porCliente)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    return {
      type: 'bar',
      data: {
        labels: sorted.map(([c]) => c.slice(0, 18)),
        datasets: [
          {
            label: 'Pérdida ($)',
            data: sorted.map(([, v]) => v),
            backgroundColor: 'rgba(244, 63, 94, 0.7)',
            borderColor: '#f43f5e',
            borderWidth: 1,
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8' } },
          y: { grid: { display: false }, ticks: { color: '#e2e8f0', font: { size: 10 } } },
        },
      },
    };
  }, [analytics.porCliente]);

  const monthChartConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const sorted = Object.entries(analytics.porMes).sort((a, b) => a[0].localeCompare(b[0]));
    return {
      type: 'bar',
      data: {
        labels: sorted.map(([m]) => m),
        datasets: [
          {
            label: 'Pérdida ($)',
            data: sorted.map(([, v]) => v),
            backgroundColor: 'rgba(245, 158, 11, 0.7)',
            borderColor: '#f59e0b',
            borderWidth: 1,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
          y: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8' } },
        },
      },
    };
  }, [analytics.porMes]);

  const totalPages = Math.max(1, Math.ceil(registrosPerdida.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = registrosPerdida.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">
            Análisis de Impacto Logístico (Diferencias)
          </h1>
          <p className="text-xs text-slate-400">
            Control de faltantes, no despachados y brechas entre Pedido de Venta vs Facturado
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={mesFilter}
            onChange={(e) => {
              setMesFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
          >
            <option value="">Todos los meses</option>
            {mesesOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar PV, cliente, OC..."
              className="pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white w-56"
            />
          </div>
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Pérdida Acumulada</span>
          <div className="text-2xl font-bold font-mono text-rose-400 mt-1 tabular-nums">
            {fmtCOP(analytics.totalPerdida)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {registrosPerdida.length} operaciones afectadas
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">% Impacto en Venta</span>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            {analytics.impacto.toFixed(2)}%
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Peso Faltante</span>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">
            {analytics.totalPeso.toLocaleString('es-CO')} kg
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {(analytics.totalPeso / 1000).toFixed(2)} TON
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Cajas Faltantes</span>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {analytics.totalCajas.toLocaleString('es-CO')}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">
            Top 10 Clientes con Mayor Pérdida
          </h3>
          <ChartCanvas config={clientChartConfig} height={260} />
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">
            Evolución Mensual de Diferencias
          </h3>
          <ChartCanvas config={monthChartConfig} height={260} />
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">PV / OC</th>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3 text-center">Dif. Cajas</th>
                <th className="px-4 py-3 text-center">Dif. Peso</th>
                <th className="px-4 py-3 text-right">Diferencia ($)</th>
                <th className="px-4 py-3 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No se detectaron diferencias negativas en este filtro.
                  </td>
                </tr>
              ) : (
                paginated.map(({ p, dSub, dCajas, dPeso }) => (
                  <tr key={p.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono text-slate-400 whitespace-nowrap">
                      {p.fechaAjuste || p.fechaDespacho || p.fechaFactura || p.fecha || 'N/A'}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <div className="text-cyan-400 font-semibold">{p.pv || 'S/N'}</div>
                      <div className="text-slate-400 text-[11px]">OC: {p.oc || '-'}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-white">{p.cliente}</td>
                    <td className="px-4 py-3 text-center font-mono text-rose-400 font-semibold">
                      {dCajas !== 0 ? dCajas : '-'}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-rose-400">
                      {dPeso !== 0 ? `${dPeso.toFixed(2)} kg` : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-rose-400 tabular-nums">
                      {fmtCOP(dSub)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        className="p-1.5 rounded-md border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
            totalItems={registrosPerdida.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar Registro de Auditoría"
        description={`Se eliminará el registro PV ${deleteTarget?.pv || deleteTarget?.solicitudNo || ''} (${deleteTarget?.cliente || ''}).`}
        confirmLabel="Eliminar y Auditar"
        danger
        requireReason
        onConfirm={async (reason) => {
          if (!deleteTarget) return;
          await deletePedido(deleteTarget.id, reason);
          notify('Registro eliminado y auditado', 'info');
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

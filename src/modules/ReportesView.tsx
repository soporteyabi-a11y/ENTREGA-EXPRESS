import React, { useMemo, useState } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import { fmt, num, getMesEfectivo, getFleteEfectivo, exportPedidosExcel } from '../lib/utils';
import { ChartCanvas } from '../components/ChartCanvas';
import type { ChartConfiguration } from 'chart.js';

export const ReportesView: React.FC = () => {
  const { pedidos, notify } = useLogistics();
  const [mes, setMes] = useState('');
  const [operador, setOperador] = useState('');
  const [ciudad, setCiudad] = useState('');

  const { meses, operadores, ciudades } = useMemo(() => {
    const mSet = new Set<string>();
    const oSet = new Set<string>();
    const cSet = new Set<string>();
    pedidos.forEach((d) => {
      const m = getMesEfectivo(d);
      if (m) mSet.add(m);
      if (d.transportadora) oSet.add(d.transportadora.trim().toUpperCase());
      if (d.ciudad) cSet.add(d.ciudad.trim().toUpperCase());
    });
    return {
      meses: Array.from(mSet).sort(),
      operadores: Array.from(oSet).sort(),
      ciudades: Array.from(cSet).sort(),
    };
  }, [pedidos]);

  const filtered = useMemo(() => {
    return pedidos.filter((d) => {
      if (d.estado === 'Anulado') return false;
      if (mes && getMesEfectivo(d) !== mes.toLowerCase()) return false;
      if (operador && (d.transportadora || '').trim().toUpperCase() !== operador) return false;
      if (ciudad && (d.ciudad || '').trim().toUpperCase() !== ciudad) return false;
      return true;
    });
  }, [pedidos, mes, operador, ciudad]);

  const stats = useMemo(() => {
    return filtered.reduce(
      (acc, d) => {
        acc.total++;
        acc.cajas += num(d.cajas);
        acc.transporte += getFleteEfectivo(d);
        acc.venta += num(d.facturado) > 0 ? num(d.facturado) : num(d.subtotal);
        return acc;
      },
      { total: 0, cajas: 0, transporte: 0, venta: 0 }
    );
  }, [filtered]);

  const chartConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const counts: Record<string, number> = {};
    filtered.forEach((d) => {
      const op = (d.transportadora || 'SIN ASIGNAR').toUpperCase();
      counts[op] = (counts[op] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return {
      type: 'bar',
      data: {
        labels: sorted.map(([op]) => op),
        datasets: [
          {
            label: 'Despachos por Operador',
            data: sorted.map(([, c]) => c),
            backgroundColor: '#22d3ee',
            borderRadius: 6,
            barPercentage: 0.6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: {
            anchor: 'end',
            align: 'end',
            color: '#f8fafc',
            font: { weight: 'bold', size: 11 },
          },
        },
        scales: {
          y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8' } },
          x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
        },
      },
    };
  }, [filtered]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Generador de Reportes Operativos</h1>
          <p className="text-xs text-slate-400">
            Análisis inmediato por mes, operador logístico y ciudad destino
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!exportPedidosExcel(filtered, 'Reporte_Operativo')) {
              notify('No hay datos para exportar', 'warning');
            }
          }}
          className="px-3.5 py-2 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Descargar Excel ({filtered.length})
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={mes}
          onChange={(e) => setMes(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        >
          <option value="">Histórico General (Todos los meses)</option>
          {meses.map((m) => (
            <option key={m} value={m}>
              {m.toUpperCase()}
            </option>
          ))}
        </select>
        <select
          value={operador}
          onChange={(e) => setOperador(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        >
          <option value="">Todos los operadores</option>
          {operadores.map((op) => (
            <option key={op} value={op}>
              {op}
            </option>
          ))}
        </select>
        <select
          value={ciudad}
          onChange={(e) => setCiudad(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        >
          <option value="">Todas las ciudades</option>
          {ciudades.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Despachos</span>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Total Cajas</span>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {stats.cajas.toLocaleString('es-CO')}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Venta Operada</span>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            ${fmt(stats.venta)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Costo Transporte</span>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            ${fmt(stats.transporte)}
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-4 h-4 text-cyan-400" />
          <h3 className="text-sm font-semibold text-white">
            Despachos por Operador · {mes ? mes.toUpperCase() : 'HISTÓRICO GENERAL'}
          </h3>
        </div>
        <ChartCanvas config={chartConfig} useDataLabels height={320} />
      </div>
    </div>
  );
};

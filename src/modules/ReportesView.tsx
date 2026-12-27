import React, { useMemo, useState } from 'react';
import { BarChart3, Download, Gauge } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import {
  fmt,
  num,
  getMesEfectivo,
  getFleteEfectivo,
  exportPedidosExcel,
  resolverCoordenadas,
  calcularDistanciaKm,
  SOLD_STATUSES,
} from '../lib/utils';
import { ChartCanvas } from '../components/ChartCanvas';
import type { ChartConfiguration } from 'chart.js';

export const ReportesView: React.FC = () => {
  const { pedidos, vehiculosFlota, novedades, notify } = useLogistics();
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
    let total = 0;
    let cajas = 0;
    let transporte = 0;
    let venta = 0;
    let kmTotal = 0;
    let entregados = 0;
    let devoluciones = 0;

    const byVehicle: Record<string, { trips: number; venta: number; flete: number }> = {};
    const byDriver: Record<string, { trips: number; cajas: number; venta: number }> = {};

    filtered.forEach((d) => {
      total++;
      const cj = num(d.cajas);
      const fl = getFleteEfectivo(d);
      const vn = num(d.facturado) > 0 ? num(d.facturado) : num(d.subtotal);
      cajas += cj;
      transporte += fl;
      venta += vn;

      if (d.estado === 'Entregado' || d.estado === 'Finalizado') entregados++;
      if (d.estadoDevolucion && d.estadoDevolucion !== 'Sin Devolución') devoluciones++;

      const orig = resolverCoordenadas(d.origen || 'YUMBO');
      const dest = resolverCoordenadas(d.ciudad || 'BOGOTA');
      kmTotal += Math.max(15, calcularDistanciaKm(orig[0], orig[1], dest[0], dest[1]) * 1.28);

      const placa = (d.placaVehiculo || 'SIN PLACA').toUpperCase();
      if (!byVehicle[placa]) byVehicle[placa] = { trips: 0, venta: 0, flete: 0 };
      byVehicle[placa].trips++;
      byVehicle[placa].venta += vn;
      byVehicle[placa].flete += fl;

      const driver = (d.conductor || 'SIN ASIGNAR').toUpperCase();
      if (!byDriver[driver]) byDriver[driver] = { trips: 0, cajas: 0, venta: 0 };
      byDriver[driver].trips++;
      byDriver[driver].cajas += cj;
      byDriver[driver].venta += vn;
    });

    const soldCount = filtered.filter((d) => SOLD_STATUSES.includes(d.estado || '')).length;
    const onTimePct = soldCount > 0 ? (entregados / soldCount) * 100 : 100;
    const costoPorKm = kmTotal > 0 ? transporte / kmTotal : 0;
    const devolucionesNov = novedades.filter((n) => n.tipo === 'Devolución').length + devoluciones;
    const enRutaFlota = vehiculosFlota.filter((v) => v.disponibilidad === 'En Ruta').length;
    const utilizacionFlota =
      vehiculosFlota.length > 0 ? (enRutaFlota / vehiculosFlota.length) * 100 : 0;

    return {
      total,
      cajas,
      transporte,
      venta,
      onTimePct,
      costoPorKm,
      devolucionesNov,
      utilizacionFlota,
      topVehicles: Object.entries(byVehicle)
        .filter(([k]) => k !== 'SIN PLACA')
        .sort((a, b) => b[1].venta - a[1].venta)
        .slice(0, 6),
      topDrivers: Object.entries(byDriver)
        .filter(([k]) => k !== 'SIN ASIGNAR')
        .sort((a, b) => b[1].trips - a[1].trips)
        .slice(0, 6),
    };
  }, [filtered, novedades, vehiculosFlota]);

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
          <h1 className="text-xl font-bold text-white font-display">
            Indicadores y Reportes Gerenciales (KPI)
          </h1>
          <p className="text-xs text-slate-400">
            Entregas a tiempo, costo por kilómetro, rentabilidad vehicular, productividad y devoluciones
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

      {/* Primary KPIs */}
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

        {/* Gerencial KPIs */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Entregas Completadas / A Tiempo</span>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {stats.onTimePct.toFixed(1)}%
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Costo Promedio / Kilómetro</span>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            ${fmt(stats.costoPorKm)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Utilización Flota Propia/Aliada</span>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">
            {stats.utilizacionFlota.toFixed(0)}%
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Devoluciones & Novedades</span>
          <div className="text-2xl font-bold font-mono text-rose-400 mt-1 tabular-nums">
            {stats.devolucionesNov} / {novedades.length}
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
        <ChartCanvas config={chartConfig} useDataLabels height={300} />
      </div>

      {/* Vehicle Profitability & Driver Productivity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Gauge className="w-4 h-4 text-cyan-400" />
            Rentabilidad por Vehículo (Placas)
          </h3>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2">Placa</th>
                <th className="py-2 text-right">Viajes</th>
                <th className="py-2 text-right">Venta Movilizada</th>
                <th className="py-2 text-right">Flete / %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {stats.topVehicles.map(([placa, s]) => (
                <tr key={placa}>
                  <td className="py-2 font-mono font-bold text-amber-300">{placa}</td>
                  <td className="py-2 text-right font-mono">{s.trips}</td>
                  <td className="py-2 text-right font-mono text-emerald-400">${fmt(s.venta)}</td>
                  <td className="py-2 text-right font-mono text-slate-300">
                    ${fmt(s.flete)} ({s.venta > 0 ? ((s.flete / s.venta) * 100).toFixed(1) : 0}%)
                  </td>
                </tr>
              ))}
              {stats.topVehicles.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    Sin placas asignadas en este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Productividad por Conductor</h3>
          <table className="w-full text-xs text-left">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2">Conductor</th>
                <th className="py-2 text-right">Viajes</th>
                <th className="py-2 text-right">Cajas Movilizadas</th>
                <th className="py-2 text-right">Valor Entregado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {stats.topDrivers.map(([driver, s]) => (
                <tr key={driver}>
                  <td className="py-2 font-medium text-white truncate max-w-[180px]">{driver}</td>
                  <td className="py-2 text-right font-mono text-cyan-400">{s.trips}</td>
                  <td className="py-2 text-right font-mono">{s.cajas.toLocaleString('es-CO')}</td>
                  <td className="py-2 text-right font-mono text-emerald-400">${fmt(s.venta)}</td>
                </tr>
              ))}
              {stats.topDrivers.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    Sin conductores asignados en este filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};


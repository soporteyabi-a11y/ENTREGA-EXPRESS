import React, { useMemo, useState } from 'react';
import {
  RotateCcw,
  Copy,
  Printer,
  Wrench,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';
import type { ChartConfiguration } from 'chart.js';
import { useLogistics } from '../context/LogisticsContext';
import {
  fmt,
  num,
  MESES_ES,
  MESES_CORTO,
  SOLD_STATUSES,
  getMesEfectivo,
  getFleteEfectivo,
  getRegionGeografica,
  normalizarTexto,
} from '../lib/utils';
import { ChartCanvas } from '../components/ChartCanvas';
import { PaginationBar } from '../components/PaginationBar';

const KEY_CLIENTS = [
  'PLAN B INVESTMENTS SAS',
  'COMERCIALIZADORA FLORALIA SA',
  'SUPERTIENDAS Y DROGUERIAS OLIMPICA',
  'INVERSIONES VAQUITA EXPRESS SAS',
];

const REGIONS = [
  'ANTIOQUIA',
  'BUCARAMANGA',
  'NEIVA',
  'IBAGUE',
  'BOGOTA',
  'BARRANQUILLA',
  'CARTAGENA',
  'YUMBO',
  'CALI',
];

export const DashboardView: React.FC = () => {
  const {
    pedidos,
    transportadoras,
    repararMesesInconsistentes,
    repararTodoDespacho,
    notify,
  } = useLogistics();

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    pedidos.forEach((p) => {
      const m = getMesEfectivo(p);
      const yMatch = m.match(/\d{4}/);
      if (yMatch) years.add(yMatch[0]);
      else if (p.fecha && /^\d{4}/.test(p.fecha)) years.add(p.fecha.slice(0, 4));
    });
    if (years.size === 0) years.add(String(new Date().getFullYear()));
    return Array.from(years).sort().reverse();
  }, [pedidos]);

  const availableClients = useMemo(() => {
    const set = new Set<string>();
    pedidos.forEach((p) => {
      if (p.cliente) set.add(p.cliente.trim().toUpperCase());
    });
    return Array.from(set).sort();
  }, [pedidos]);

  const [selectedYear, setSelectedYear] = useState('');
  const [selectedMonths, setSelectedMonths] = useState<string[]>([...MESES_ES]);
  const [period, setPeriod] = useState('ALL');
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [selectedCarrier, setSelectedCarrier] = useState('');
  const [mesDropdownOpen, setMesDropdownOpen] = useState(false);
  const [cliDropdownOpen, setCliDropdownOpen] = useState(false);

  const [pageLogCli, setPageLogCli] = useState(1);
  const [searchLogCli, setSearchLogCli] = useState('');
  const [pageLogReg, setPageLogReg] = useState(1);
  const [searchLogReg, setSearchLogReg] = useState('');
  const [pageCarrier, setPageCarrier] = useState(1);

  const activeYear = selectedYear || availableYears[0] || String(new Date().getFullYear());

  const effectiveMonths = useMemo(() => {
    if (period === 'S1') return MESES_ES.slice(0, 6);
    if (period === 'S2') return MESES_ES.slice(6, 12);
    if (period === 'Q1') return MESES_ES.slice(0, 3);
    if (period === 'Q2') return MESES_ES.slice(3, 6);
    if (period === 'Q3') return MESES_ES.slice(6, 9);
    if (period === 'Q4') return MESES_ES.slice(9, 12);
    return selectedMonths;
  }, [period, selectedMonths]);

  const hiddenMonths = useMemo(() => {
    const inData = new Set<string>();
    pedidos.forEach((p) => {
      if (p.estado === 'Anulado') return;
      const m = getMesEfectivo(p).split(' ')[0].toLowerCase();
      if (m) inData.add(m);
    });
    return Array.from(inData).filter((m) => !effectiveMonths.includes(m));
  }, [pedidos, effectiveMonths]);

  const filtered = useMemo(() => {
    return pedidos.filter((d) => {
      const mFull = getMesEfectivo(d);
      const mName = mFull.split(' ')[0].toLowerCase();
      const yMatch = mFull.match(/\d{4}/)?.[0] || (d.fecha ? d.fecha.slice(0, 4) : '');
      if (selectedYear && yMatch && yMatch !== selectedYear) return false;
      if (effectiveMonths.length > 0 && effectiveMonths.length < 12 && mName && !effectiveMonths.includes(mName)) {
        return false;
      }
      if (selectedClients.length > 0) {
        const cliUp = (d.cliente || '').trim().toUpperCase();
        if (!selectedClients.includes(cliUp)) return false;
      }
      if (selectedCarrier) {
        if ((d.transportadora || '').trim().toUpperCase() !== selectedCarrier.toUpperCase()) return false;
      }
      return true;
    });
  }, [pedidos, selectedYear, effectiveMonths, selectedClients, selectedCarrier]);

  const analytics = useMemo(() => {
    let totalSubtotal = 0;
    let totalVenta = 0;
    let totalPendiente = 0;
    let totalTransporte = 0;
    let totalCajas = 0;
    let totalPeso = 0;
    let totalCajasPend = 0;
    let totalPesoPend = 0;
    let countDespachados = 0;

    const statusCounts: Record<string, number> = {};
    const monthlyMap: Record<string, { venta: number; flete: number; count: number }> = {};
    MESES_ES.forEach((m) => {
      monthlyMap[m] = { venta: 0, flete: 0, count: 0 };
    });

    const carrierMap: Record<string, { flete: number; facturado: number; count: number }> = {};
    const clientMap: Record<string, { facturado: number; transporte: number; count: number }> = {};
    const regionMap: Record<string, { facturado: number; transporte: number; peso: number; count: number }> = {};

    const bizVentas: Record<string, Record<string, number>> = {};
    const bizPendientes: Record<string, Record<string, number>> = {};
    REGIONS.forEach((r) => {
      bizVentas[r] = { OTROS: 0 };
      bizPendientes[r] = { OTROS: 0 };
      KEY_CLIENTS.forEach((k) => {
        bizVentas[r][k] = 0;
        bizPendientes[r][k] = 0;
      });
    });

    filtered.forEach((d) => {
      const est = d.estado || 'Pendiente';
      statusCounts[est] = (statusCounts[est] || 0) + 1;
      if (est === 'Anulado') return;

      totalSubtotal += num(d.subtotal);
      const isSold = SOLD_STATUSES.includes(est);
      const mName = getMesEfectivo(d).split(' ')[0].toLowerCase();
      const region = getRegionGeografica(d.ciudad || d.destino);
      const cliNorm = normalizarTexto(d.cliente);
      let keyMatch: string | null = null;
      if (cliNorm.includes('plan b')) keyMatch = KEY_CLIENTS[0];
      else if (cliNorm.includes('floralia')) keyMatch = KEY_CLIENTS[1];
      else if (cliNorm.includes('olimpica') || cliNorm.includes('drogueria') || cliNorm.includes('droguria'))
        keyMatch = KEY_CLIENTS[2];
      else if (cliNorm.includes('vaquita')) keyMatch = KEY_CLIENTS[3];

      if (isSold) {
        const vlr = num(d.facturado) > 0 ? num(d.facturado) : num(d.subtotal);
        const flt = getFleteEfectivo(d);
        const cj = num(d.cajasFact) > 0 ? num(d.cajasFact) : num(d.cajas);
        const ps = num(d.pesoFact) > 0 ? num(d.pesoFact) : num(d.peso);

        totalVenta += vlr;
        totalTransporte += flt;
        totalCajas += cj;
        totalPeso += ps;
        countDespachados++;

        if (monthlyMap[mName]) {
          monthlyMap[mName].venta += vlr;
          monthlyMap[mName].flete += flt;
          monthlyMap[mName].count++;
        }

        const op = (d.transportadora || 'SIN ASIGNAR').trim().toUpperCase();
        if (!carrierMap[op]) carrierMap[op] = { flete: 0, facturado: 0, count: 0 };
        carrierMap[op].flete += flt;
        carrierMap[op].facturado += vlr;
        carrierMap[op].count++;

        const cli = (d.cliente || 'SIN CLIENTE').trim().toUpperCase();
        if (!clientMap[cli]) clientMap[cli] = { facturado: 0, transporte: 0, count: 0 };
        clientMap[cli].facturado += vlr;
        clientMap[cli].transporte += flt;
        clientMap[cli].count++;

        if (!regionMap[region]) regionMap[region] = { facturado: 0, transporte: 0, peso: 0, count: 0 };
        regionMap[region].facturado += vlr;
        regionMap[region].transporte += flt;
        regionMap[region].peso += ps;
        regionMap[region].count++;

        if (keyMatch) bizVentas[region][keyMatch] += vlr;
        else bizVentas[region].OTROS += vlr;
      } else if (est === 'Pendiente') {
        const vlrP = num(d.subtotal);
        totalPendiente += vlrP;
        totalCajasPend += num(d.cajas);
        totalPesoPend += num(d.peso);
        if (keyMatch) bizPendientes[region][keyMatch] += vlrP;
        else bizPendientes[region].OTROS += vlrP;
      }
    });

    const diferencia = Math.max(0, totalSubtotal - totalVenta);
    const pctDiferencia = totalSubtotal > 0 ? (diferencia / totalSubtotal) * 100 : 0;
    const pctTransporte = totalVenta > 0 ? (totalTransporte / totalVenta) * 100 : 0;
    const avgFlete = countDespachados > 0 ? totalTransporte / countDespachados : 0;
    const metaBase = 1_000_000_000;
    const pctMeta = Math.min((totalVenta / metaBase) * 100, 100);
    const faltanteMeta = Math.max(0, metaBase - totalVenta);

    return {
      totalSubtotal,
      totalVenta,
      totalPendiente,
      totalTransporte,
      totalCajas,
      totalPeso,
      totalCajasPend,
      totalPesoPend,
      countDespachados,
      diferencia,
      pctDiferencia,
      pctTransporte,
      avgFlete,
      pctMeta,
      faltanteMeta,
      statusCounts,
      monthlyMap,
      carrierMap,
      clientMap,
      regionMap,
      bizVentas,
      bizPendientes,
    };
  }, [filtered]);

  // Charts
  const monthlyChartConfig = useMemo<ChartConfiguration<'bar'>>(
    () => ({
      type: 'bar',
      data: {
        labels: MESES_CORTO,
        datasets: [
          {
            label: 'Facturado ($)',
            data: MESES_ES.map((m) => analytics.monthlyMap[m].venta),
            backgroundColor: 'rgba(34, 211, 238, 0.75)',
            borderRadius: 4,
          },
          {
            label: 'Transporte ($)',
            data: MESES_ES.map((m) => analytics.monthlyMap[m].flete),
            backgroundColor: 'rgba(245, 158, 11, 0.8)',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 11 } } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#94a3b8' } },
          y: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8' } },
        },
      },
    }),
    [analytics.monthlyMap]
  );

  const statusChartConfig = useMemo<ChartConfiguration<'doughnut'>>(() => {
    const entries = Object.entries(analytics.statusCounts);
    return {
      type: 'doughnut',
      data: {
        labels: entries.map(([k]) => k),
        datasets: [
          {
            data: entries.map(([, v]) => v),
            backgroundColor: [
              '#22d3ee',
              '#f59e0b',
              '#10b981',
              '#8b5cf6',
              '#f43f5e',
              '#3b82f6',
              '#64748b',
            ],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'right', labels: { color: '#cbd5e1', font: { size: 11 } } } },
      },
    };
  }, [analytics.statusCounts]);

  const carrierChartConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const sorted = Object.entries(analytics.carrierMap)
      .sort((a, b) => b[1].flete - a[1].flete)
      .slice(0, 8);
    return {
      type: 'bar',
      data: {
        labels: sorted.map(([n]) => n.slice(0, 16)),
        datasets: [
          {
            label: 'Costo Flete ($)',
            data: sorted.map(([, v]) => v.flete),
            backgroundColor: '#a855f7',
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
  }, [analytics.carrierMap]);

  const topClientsChartConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const sorted = Object.entries(analytics.clientMap)
      .sort((a, b) => b[1].facturado - a[1].facturado)
      .slice(0, 8);
    return {
      type: 'bar',
      data: {
        labels: sorted.map(([n]) => n.slice(0, 18)),
        datasets: [
          {
            label: 'Facturado ($)',
            data: sorted.map(([, v]) => v.facturado),
            backgroundColor: '#10b981',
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
  }, [analytics.clientMap]);

  const buildRegionBizConfig = (source: Record<string, Record<string, number>>): ChartConfiguration<'bar'> => ({
    type: 'bar',
    data: {
      labels: REGIONS,
      datasets: [
        { label: 'Plan B', data: REGIONS.map((r) => source[r][KEY_CLIENTS[0]]), backgroundColor: '#06b6d4' },
        { label: 'Floralia', data: REGIONS.map((r) => source[r][KEY_CLIENTS[1]]), backgroundColor: '#10b981' },
        { label: 'Olímpica', data: REGIONS.map((r) => source[r][KEY_CLIENTS[2]]), backgroundColor: '#f59e0b' },
        { label: 'Vaquita', data: REGIONS.map((r) => source[r][KEY_CLIENTS[3]]), backgroundColor: '#a855f7' },
        { label: 'Otros', data: REGIONS.map((r) => source[r].OTROS), backgroundColor: '#64748b' },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#cbd5e1', font: { size: 10 } } } },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } },
        y: { stacked: true, grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8' } },
      },
    },
  });

  const ventasRegionBizConfig = useMemo(
    () => buildRegionBizConfig(analytics.bizVentas),
    [analytics.bizVentas]
  );
  const pendientesRegionBizConfig = useMemo(
    () => buildRegionBizConfig(analytics.bizPendientes),
    [analytics.bizPendientes]
  );

  // Tables data
  const clientTableRows = useMemo(() => {
    const q = searchLogCli.trim().toLowerCase();
    return Object.entries(analytics.clientMap)
      .filter(([name]) => !q || name.toLowerCase().includes(q))
      .sort((a, b) => b[1].facturado - a[1].facturado);
  }, [analytics.clientMap, searchLogCli]);

  const regionTableRows = useMemo(() => {
    const q = searchLogReg.trim().toLowerCase();
    return Object.entries(analytics.regionMap)
      .filter(([r]) => !q || r.toLowerCase().includes(q))
      .sort((a, b) => b[1].facturado - a[1].facturado);
  }, [analytics.regionMap, searchLogReg]);

  const carrierTableRows = useMemo(
    () => Object.entries(analytics.carrierMap).sort((a, b) => b[1].flete - a[1].flete),
    [analytics.carrierMap]
  );

  const policyTone =
    analytics.pctTransporte <= 8
      ? { label: 'Dentro de política (≤8%)', cls: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' }
      : analytics.pctTransporte <= 9
      ? { label: 'Rango aceptable (8–9%)', cls: 'text-amber-400 border-amber-500/30 bg-amber-500/10' }
      : { label: 'Crítico — Excede política (>9%)', cls: 'text-rose-400 border-rose-500/30 bg-rose-500/10' };

  const executiveSummaryText = useMemo(() => {
    const topC = clientTableRows.slice(0, 3).map(([n, s]) => `${n} ($${fmt(s.facturado)})`).join(', ');
    return (
      `INFORME EJECUTIVO ENTREGA EXPRESS (${activeYear})\n` +
      `• Subtotal Solicitado: $${fmt(analytics.totalSubtotal)}\n` +
      `• Total Vendido / Despachado: $${fmt(analytics.totalVenta)} (${analytics.pctMeta.toFixed(1)}% de meta 1,000M)\n` +
      `• Diferencia (No Despachado): $${fmt(analytics.diferencia)} (${analytics.pctDiferencia.toFixed(2)}%)\n` +
      `• Pendiente en Cola: $${fmt(analytics.totalPendiente)} (${analytics.totalCajasPend.toLocaleString('es-CO')} cajas)\n` +
      `• Costo de Transporte: $${fmt(analytics.totalTransporte)} (${analytics.pctTransporte.toFixed(2)}% · ${policyTone.label})\n` +
      `• Flete Promedio: $${fmt(analytics.avgFlete)} | Volumen: ${analytics.totalCajas.toLocaleString('es-CO')} cj / ${(analytics.totalPeso / 1000).toFixed(2)} ton\n` +
      `• Principales Clientes: ${topC || 'N/A'}`
    );
  }, [activeYear, analytics, clientTableRows, policyTone.label]);

  const resetFilters = () => {
    setSelectedYear('');
    setSelectedMonths([...MESES_ES]);
    setPeriod('ALL');
    setSelectedClients([]);
    setSelectedCarrier('');
    setPageLogCli(1);
    setPageLogReg(1);
    setPageCarrier(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-white font-display">
            Análisis Ejecutivo de Datos
          </h1>
          <p className="text-xs text-slate-400">
            Control presupuestal, desempeño por cliente, regiones geográficas y política de fletes
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(executiveSummaryText);
              notify('Resumen ejecutivo copiado al portapapeles', 'success');
            }}
            className="px-3 py-2 text-xs font-medium text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Copiar Reporte
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir Informe
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs no-print relative">
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
        >
          <option value="">Todos los años</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              Año {y}
            </option>
          ))}
        </select>

        {/* Multi-month dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setMesDropdownOpen((v) => !v);
              setCliDropdownOpen(false);
            }}
            className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white flex items-center justify-between cursor-pointer"
          >
            <span className="truncate">
              {selectedMonths.length === 12
                ? 'Todos los meses (12)'
                : `${selectedMonths.length} meses`}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>
          {mesDropdownOpen && (
            <div className="absolute z-30 mt-1 w-56 bg-slate-900 border border-slate-700 rounded-lg p-3 shadow-2xl space-y-2">
              <div className="flex justify-between text-[11px] pb-1 border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedMonths([...MESES_ES])}
                  className="text-cyan-400 hover:underline cursor-pointer"
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMonths([])}
                  className="text-slate-400 hover:underline cursor-pointer"
                >
                  Ninguno
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {MESES_ES.map((m) => (
                  <label key={m} className="flex items-center gap-2 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedMonths.includes(m)}
                      onChange={() =>
                        setSelectedMonths((prev) =>
                          prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
                        )
                      }
                      className="accent-cyan-400"
                    />
                    <span className="capitalize">{m}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
        >
          <option value="ALL">Periodo: Personalizado</option>
          <option value="S1">Primer Semestre (Ene–Jun)</option>
          <option value="S2">Segundo Semestre (Jul–Dic)</option>
          <option value="Q1">Trimestre 1 (Q1)</option>
          <option value="Q2">Trimestre 2 (Q2)</option>
          <option value="Q3">Trimestre 3 (Q3)</option>
          <option value="Q4">Trimestre 4 (Q4)</option>
        </select>

        {/* Multi-client dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setCliDropdownOpen((v) => !v);
              setMesDropdownOpen(false);
            }}
            className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white flex items-center justify-between cursor-pointer"
          >
            <span className="truncate">
              {selectedClients.length === 0
                ? 'Todos los clientes'
                : `${selectedClients.length} clientes`}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>
          {cliDropdownOpen && (
            <div className="absolute z-30 mt-1 w-64 bg-slate-900 border border-slate-700 rounded-lg p-3 shadow-2xl space-y-2">
              <input
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Buscar cliente..."
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded text-white"
              />
              <div className="flex justify-between text-[11px] pb-1 border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedClients(availableClients)}
                  className="text-cyan-400 hover:underline cursor-pointer"
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedClients([])}
                  className="text-slate-400 hover:underline cursor-pointer"
                >
                  Ninguno
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {availableClients
                  .filter((c) => c.includes(clientSearch.trim().toUpperCase()))
                  .map((c) => (
                    <label key={c} className="flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedClients.includes(c)}
                        onChange={() =>
                          setSelectedClients((prev) =>
                            prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                          )
                        }
                        className="accent-cyan-400"
                      />
                      <span className="truncate">{c}</span>
                    </label>
                  ))}
              </div>
            </div>
          )}
        </div>

        <select
          value={selectedCarrier}
          onChange={(e) => setSelectedCarrier(e.target.value)}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
        >
          <option value="">Todas las transportadoras</option>
          {transportadoras.map((t) => (
            <option key={t.id} value={t.nombre}>
              {t.nombre}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={resetFilters}
          className="px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reiniciar
        </button>
      </div>

      {/* Hidden months alert */}
      {hiddenMonths.length > 0 && (
        <div className="bg-slate-900 border border-cyan-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 text-xs text-slate-200">
            <AlertCircle className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>
              Existen registros en <strong>{hiddenMonths.join(', ')}</strong> ocultos por el filtro actual.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPeriod('ALL');
                setSelectedMonths([...MESES_ES]);
              }}
              className="px-3 py-1.5 text-xs font-semibold bg-cyan-400 text-slate-950 rounded-md cursor-pointer"
            >
              Mostrar Todo
            </button>
            <button
              type="button"
              onClick={async () => {
                const c = await repararMesesInconsistentes();
                notify(`Meses reparados en ${c} registros`, 'success');
              }}
              className="px-3 py-1.5 text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-md flex items-center gap-1 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              Reparar Meses
            </button>
            <button
              type="button"
              onClick={async () => {
                const c = await repararTodoDespacho();
                notify(`Estados y fechas sincronizados en ${c} registros`, 'success');
              }}
              className="px-3 py-1.5 text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-md cursor-pointer"
            >
              Reparar Estado + Fechas
            </button>
          </div>
        </div>
      )}

      {/* 8 KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Subtotal Neto Solicitado</span>
          <div className="text-xl font-bold font-mono text-white mt-1 tabular-nums">
            ${fmt(analytics.totalSubtotal)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Total Vendido (Despachado)</span>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            ${fmt(analytics.totalVenta)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
            {analytics.countDespachados} operaciones
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Diferencia (No Despachado)</span>
          <div className="text-xl font-bold font-mono text-rose-400 mt-1 tabular-nums">
            ${fmt(analytics.diferencia)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
            {analytics.pctDiferencia.toFixed(2)}% del subtotal
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Meta {activeYear} (1,000M)</span>
            <span className="font-mono text-cyan-400">{analytics.pctMeta.toFixed(1)}%</span>
          </div>
          <div className="h-2 bg-slate-950 rounded-full overflow-hidden my-2.5">
            <div
              style={{ width: `${analytics.pctMeta}%` }}
              className="h-full bg-cyan-400 rounded-full"
            />
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            {analytics.pctMeta >= 100 ? 'Meta superada' : `Faltan $${fmt(analytics.faltanteMeta)}`}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Pendiente por Despachar</span>
          <div className="text-xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            ${fmt(analytics.totalPendiente)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
            {analytics.totalCajasPend.toLocaleString('es-CO')} cj · {(analytics.totalPesoPend / 1000).toFixed(2)} ton
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Costo de Transporte</span>
          <div className="text-xl font-bold font-mono text-white mt-1 tabular-nums">
            ${fmt(analytics.totalTransporte)}
          </div>
          <span className={`inline-flex mt-1 px-2 py-0.5 rounded border text-[10px] font-semibold ${policyTone.cls}`}>
            {analytics.pctTransporte.toFixed(2)}% · {policyTone.label}
          </span>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Flete Promedio / Despacho</span>
          <div className="text-xl font-bold font-mono text-violet-300 mt-1 tabular-nums">
            ${fmt(analytics.avgFlete)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Volumen Despachado</span>
          <div className="text-xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {analytics.totalCajas.toLocaleString('es-CO')} cj
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
            {analytics.totalPeso.toLocaleString('es-CO', { maximumFractionDigits: 0 })} kg (
            {(analytics.totalPeso / 1000).toFixed(2)} ton)
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">
            Evolución Mensual: Venta Facturada vs Transporte
          </h3>
          <ChartCanvas config={monthlyChartConfig} height={260} />
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Distribución por Estado</h3>
          <ChartCanvas config={statusChartConfig} height={260} />
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">
            Costo de Flete por Transportadora
          </h3>
          <ChartCanvas config={carrierChartConfig} height={260} />
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Top Clientes por Facturación</h3>
          <ChartCanvas config={topClientsChartConfig} height={260} />
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">
            Ventas Despachadas por Región y Cliente Clave
          </h3>
          <ChartCanvas config={ventasRegionBizConfig} height={270} />
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">
            Pedidos Pendientes por Región y Cliente Clave
          </h3>
          <ChartCanvas config={pendientesRegionBizConfig} height={270} />
        </div>
      </div>

      {/* 3 Paginated Analytics Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Costo Logístico por Cliente</h3>
            <input
              value={searchLogCli}
              onChange={(e) => {
                setSearchLogCli(e.target.value);
                setPageLogCli(1);
              }}
              placeholder="Filtrar cliente..."
              className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded text-xs text-white"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2">Cliente</th>
                  <th className="py-2 text-right">Facturado</th>
                  <th className="py-2 text-right">Transporte</th>
                  <th className="py-2 text-right">% Log.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {clientTableRows.slice((pageLogCli - 1) * 6, pageLogCli * 6).map(([name, s]) => {
                  const pct = s.facturado > 0 ? (s.transporte / s.facturado) * 100 : 0;
                  return (
                    <tr key={name}>
                      <td className="py-2 font-medium text-white truncate max-w-[180px]">{name}</td>
                      <td className="py-2 text-right font-mono text-slate-300 tabular-nums">
                        ${fmt(s.facturado)}
                      </td>
                      <td className="py-2 text-right font-mono text-cyan-400 tabular-nums">
                        ${fmt(s.transporte)}
                      </td>
                      <td
                        className={`py-2 text-right font-mono font-semibold tabular-nums ${
                          pct > 9 ? 'text-rose-400' : pct > 8 ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {pct.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={pageLogCli}
            totalItems={clientTableRows.length}
            pageSize={6}
            onPageChange={setPageLogCli}
          />
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Costo Logístico por Región</h3>
            <input
              value={searchLogReg}
              onChange={(e) => {
                setSearchLogReg(e.target.value);
                setPageLogReg(1);
              }}
              placeholder="Filtrar región..."
              className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded text-xs text-white"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2">Región</th>
                  <th className="py-2 text-right">Facturado</th>
                  <th className="py-2 text-right">Transporte</th>
                  <th className="py-2 text-right">% Log.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {regionTableRows.slice((pageLogReg - 1) * 6, pageLogReg * 6).map(([reg, s]) => {
                  const pct = s.facturado > 0 ? (s.transporte / s.facturado) * 100 : 0;
                  return (
                    <tr key={reg}>
                      <td className="py-2 font-medium text-white">{reg}</td>
                      <td className="py-2 text-right font-mono text-slate-300 tabular-nums">
                        ${fmt(s.facturado)}
                      </td>
                      <td className="py-2 text-right font-mono text-cyan-400 tabular-nums">
                        ${fmt(s.transporte)}
                      </td>
                      <td
                        className={`py-2 text-right font-mono font-semibold tabular-nums ${
                          pct > 9 ? 'text-rose-400' : pct > 8 ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {pct.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={pageLogReg}
            totalItems={regionTableRows.length}
            pageSize={6}
            onPageChange={setPageLogReg}
          />
        </div>
      </div>

      {/* Carrier Table + Executive Text */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Desempeño por Transportadora</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2">Transportadora</th>
                  <th className="py-2 text-right">Viajes</th>
                  <th className="py-2 text-right">Facturado</th>
                  <th className="py-2 text-right">Flete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {carrierTableRows.slice((pageCarrier - 1) * 6, pageCarrier * 6).map(([op, s]) => (
                  <tr key={op}>
                    <td className="py-2 font-medium text-white truncate max-w-[180px]">{op}</td>
                    <td className="py-2 text-right font-mono text-slate-300 tabular-nums">
                      {s.count}
                    </td>
                    <td className="py-2 text-right font-mono text-slate-300 tabular-nums">
                      ${fmt(s.facturado)}
                    </td>
                    <td className="py-2 text-right font-mono text-amber-300 tabular-nums">
                      ${fmt(s.flete)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={pageCarrier}
            totalItems={carrierTableRows.length}
            pageSize={6}
            onPageChange={setPageCarrier}
          />
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Resumen Ejecutivo Generado</h3>
          <pre className="p-4 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 font-mono whitespace-pre-wrap leading-relaxed">
            {executiveSummaryText}
          </pre>
        </div>
      </div>
    </div>
  );
};

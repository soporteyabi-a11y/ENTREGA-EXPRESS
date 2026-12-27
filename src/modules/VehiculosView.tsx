import React, { useMemo, useState } from 'react';
import { Search, Truck } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import {
  clasificarVehiculo,
  fmt,
  fmtCOP,
  getFleteEfectivo,
  num,
  SOLD_STATUSES,
  type TipoVehiculo,
} from '../lib/utils';
import { PaginationBar } from '../components/PaginationBar';
import { StatusBadge } from '../components/StatusBadge';

const CATEGORIES: { key: TipoVehiculo; label: string; range: string; tone: string }[] = [
  { key: 'TURBO', label: 'TURBO', range: '4.5 – 5.0 t', tone: 'text-cyan-400 border-cyan-500/30' },
  { key: 'LIVIANO', label: 'LIVIANO', range: '5.0 – 7.0 t', tone: 'text-emerald-400 border-emerald-500/30' },
  { key: 'SENCILLO', label: 'SENCILLO', range: '7.0 – 10.0 t', tone: 'text-amber-400 border-amber-500/30' },
  { key: 'MULA', label: 'MULA', range: '10.0 – 18.0 t', tone: 'text-rose-400 border-rose-500/30' },
  { key: 'PATINETA', label: 'PATINETA', range: '18.0 – 30.0 t', tone: 'text-violet-400 border-violet-500/30' },
];

export const VehiculosView: React.FC = () => {
  const { pedidos } = useLogistics();
  const [search, setSearch] = useState('');
  const [selectedTipo, setSelectedTipo] = useState<string>('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const baseConPeso = useMemo(() => {
    return pedidos.filter((d) => d.peso !== undefined && d.peso !== null && num(d.peso) > 0);
  }, [pedidos]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      TURBO: 0,
      LIVIANO: 0,
      SENCILLO: 0,
      MULA: 0,
      PATINETA: 0,
    };
    baseConPeso.forEach((d) => {
      const cat = clasificarVehiculo(d.peso);
      if (map[cat] !== undefined) map[cat]++;
    });
    return map;
  }, [baseConPeso]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseConPeso.filter((d) => {
      const tipo = clasificarVehiculo(d.peso);
      if (selectedTipo && tipo !== selectedTipo) return false;
      if (!q) return true;
      return [d.pv, d.cliente, d.ciudad, d.transportadora, d.oc, d.factura, tipo]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [baseConPeso, search, selectedTipo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">
            Asignación de Vehículos por Peso
          </h1>
          <p className="text-xs text-slate-400">
            Clasificación automática de flota sugerida según tonelaje del pedido · Haz clic en una categoría para filtrar
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar PV, cliente, ciudad..."
            className="pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white w-64 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* 5 Category Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {CATEGORIES.map((c) => {
          const active = selectedTipo === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                setSelectedTipo(active ? '' : c.key);
                setPage(1);
              }}
              className={`text-left bg-slate-900 border rounded-xl p-4 transition-colors cursor-pointer ${
                active
                  ? `${c.tone} bg-slate-800/70`
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold tracking-wide ${c.tone.split(' ')[0]}`}>
                  {c.label}
                </span>
                <Truck className={`w-4 h-4 ${c.tone.split(' ')[0]}`} />
              </div>
              <div className="text-2xl font-bold font-mono text-white mt-2 tabular-nums">
                {counts[c.key] || 0}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">{c.range}</div>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-3.5 py-3">PV</th>
                <th className="px-3.5 py-3">Cliente</th>
                <th className="px-3.5 py-3">Destino</th>
                <th className="px-3.5 py-3 text-right">Cajas</th>
                <th className="px-3.5 py-3 text-right">Peso (kg)</th>
                <th className="px-3.5 py-3 text-right">Subtotal</th>
                <th className="px-3.5 py-3 text-center">Vehículo Sugerido</th>
                <th className="px-3.5 py-3">Transportadora</th>
                <th className="px-3.5 py-3 text-right">Flete</th>
                <th className="px-3.5 py-3 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No hay registros de peso que coincidan con la búsqueda.
                  </td>
                </tr>
              ) : (
                paginated.map((d) => {
                  const tipo = clasificarVehiculo(d.peso);
                  const esDespachado = SOLD_STATUSES.includes(d.estado || '');
                  const flete = esDespachado ? getFleteEfectivo(d) : 0;
                  return (
                    <tr key={d.id} className="hover:bg-slate-800/40">
                      <td className="px-3.5 py-3 font-mono font-semibold text-cyan-400">
                        {d.pv || d.solicitudNo || 'N/A'}
                      </td>
                      <td className="px-3.5 py-3 font-medium text-white max-w-[200px] truncate">
                        {d.cliente || 'N/A'}
                      </td>
                      <td className="px-3.5 py-3 text-slate-300">{d.ciudad || 'N/A'}</td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-300">
                        {num(d.cajas).toLocaleString('es-CO')}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-semibold tabular-nums text-white">
                        {fmt(d.peso)}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums text-emerald-400">
                        {fmtCOP(d.subtotal)}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md border border-slate-700 bg-slate-950 text-[11px] font-semibold text-cyan-300">
                          {tipo}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-slate-300 max-w-[160px] truncate">
                        {esDespachado ? d.transportadora || 'SIN ASIGNAR' : '-'}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums text-violet-300">
                        {esDespachado && flete > 0 ? fmtCOP(flete) : '-'}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <StatusBadge estado={d.estado || 'Pendiente'} />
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

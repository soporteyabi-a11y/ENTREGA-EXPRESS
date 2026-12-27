import React, { useMemo, useState } from 'react';
import { Search, Truck, Plus, Wrench, Trash2, X, ShieldCheck } from 'lucide-react';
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
import type { MantenimientoOrden, VehiculoFlota } from '../types/logistics';
import { PaginationBar } from '../components/PaginationBar';
import { StatusBadge } from '../components/StatusBadge';

const CATEGORIES: { key: TipoVehiculo; label: string; range: string; tone: string }[] = [
  { key: 'TURBO', label: 'TURBO', range: '4.5 – 5.0 t', tone: 'text-cyan-400 border-cyan-500/30' },
  { key: 'LIVIANO', label: 'LIVIANO', range: '5.0 – 7.0 t', tone: 'text-emerald-400 border-emerald-500/30' },
  { key: 'SENCILLO', label: 'SENCILLO', range: '7.0 – 10.0 t', tone: 'text-amber-400 border-amber-500/30' },
  { key: 'MULA', label: 'MULA', range: '10.0 – 18.0 t', tone: 'text-rose-400 border-rose-500/30' },
  { key: 'PATINETA', label: 'PATINETA', range: '18.0 – 30.0 t', tone: 'text-violet-400 border-violet-500/30' },
];

function expiryBadge(dateStr: string) {
  if (!dateStr) return { text: 'Sin fecha', cls: 'text-slate-500' };
  const days = Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
  if (days <= 0) return { text: `${dateStr} (Vencido)`, cls: 'text-rose-400 font-semibold' };
  if (days <= 30) return { text: `${dateStr} (${days}d)`, cls: 'text-amber-400 font-semibold' };
  return { text: dateStr, cls: 'text-emerald-400' };
}

export const VehiculosView: React.FC = () => {
  const {
    pedidos,
    vehiculosFlota,
    mantenimientos,
    transportadoras,
    saveVehiculoFlota,
    deleteVehiculoFlota,
    saveMantenimiento,
    deleteMantenimiento,
    notify,
  } = useLogistics();

  const [activeTab, setActiveTab] = useState<'clasificacion' | 'flota' | 'mantenimiento'>('flota');
  const [search, setSearch] = useState('');
  const [selectedTipo, setSelectedTipo] = useState<string>('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [fleetModalOpen, setFleetModalOpen] = useState(false);
  const [editFleetId, setEditFleetId] = useState<string | null>(null);
  const [fleetForm, setFleetForm] = useState<Omit<VehiculoFlota, 'id' | 'updatedAt'>>({
    placa: '',
    propiedad: 'Propio',
    transportadora: '',
    conductorHabitual: '',
    telefonoConductor: '',
    marcaModelo: '',
    tipoVehiculo: 'SENCILLO',
    capacidadKg: 9000,
    kilometrajeActual: 0,
    disponibilidad: 'Disponible',
    fechaVencSOAT: '',
    fechaVencRTM: '',
    fechaVencSeguro: '',
    polizaSeguro: '',
  });

  const [mantModalOpen, setMantModalOpen] = useState(false);
  const [mantForm, setMantForm] = useState<Omit<MantenimientoOrden, 'id' | 'createdAt'>>({
    placa: '',
    tipo: 'Preventivo',
    taller: '',
    descripcion: '',
    repuestos: '',
    costo: 0,
    kilometraje: 0,
    fechaProgramada: new Date().toISOString().split('T')[0],
    estado: 'Programado',
  });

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

  const openNewFleet = () => {
    setEditFleetId(null);
    setFleetForm({
      placa: '',
      propiedad: 'Propio',
      transportadora: '',
      conductorHabitual: '',
      telefonoConductor: '',
      marcaModelo: '',
      tipoVehiculo: 'SENCILLO',
      capacidadKg: 9000,
      kilometrajeActual: 0,
      disponibilidad: 'Disponible',
      fechaVencSOAT: '',
      fechaVencRTM: '',
      fechaVencSeguro: '',
      polizaSeguro: '',
    });
    setFleetModalOpen(true);
  };

  const openEditFleet = (v: VehiculoFlota) => {
    setEditFleetId(v.id);
    setFleetForm({
      placa: v.placa,
      propiedad: v.propiedad,
      transportadora: v.transportadora || '',
      conductorHabitual: v.conductorHabitual || '',
      telefonoConductor: v.telefonoConductor || '',
      marcaModelo: v.marcaModelo,
      tipoVehiculo: v.tipoVehiculo,
      capacidadKg: v.capacidadKg,
      kilometrajeActual: v.kilometrajeActual,
      disponibilidad: v.disponibilidad,
      fechaVencSOAT: v.fechaVencSOAT || '',
      fechaVencRTM: v.fechaVencRTM || '',
      fechaVencSeguro: v.fechaVencSeguro || '',
      polizaSeguro: v.polizaSeguro || '',
    });
    setFleetModalOpen(true);
  };

  const handleSaveFleet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fleetForm.placa.trim()) {
      notify('La placa del vehículo es obligatoria', 'warning');
      return;
    }
    await saveVehiculoFlota(editFleetId, {
      ...fleetForm,
      placa: fleetForm.placa.trim().toUpperCase(),
      capacidadKg: num(fleetForm.capacidadKg),
      kilometrajeActual: num(fleetForm.kilometrajeActual),
    });
    notify(editFleetId ? 'Vehículo actualizado' : 'Vehículo registrado en flota', 'success');
    setFleetModalOpen(false);
  };

  const handleSaveMant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mantForm.placa.trim() || !mantForm.descripcion.trim()) {
      notify('Placa y descripción del trabajo son obligatorios', 'warning');
      return;
    }
    await saveMantenimiento(null, {
      ...mantForm,
      placa: mantForm.placa.trim().toUpperCase(),
      costo: num(mantForm.costo),
      kilometraje: num(mantForm.kilometraje),
      createdAt: Date.now(),
    });
    notify('Orden de mantenimiento registrada', 'success');
    setMantModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">
            Gestión de Flota Vehicular & Clasificación
          </h1>
          <p className="text-xs text-slate-400">
            Registro de flota propia y terceros, SOAT/RTM/seguros, mantenimiento preventivo/correctivo y sugerencia por peso
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('flota')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                activeTab === 'flota' ? 'bg-cyan-400 text-slate-950 font-semibold' : 'text-slate-300'
              }`}
            >
              Flota ({vehiculosFlota.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mantenimiento')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                activeTab === 'mantenimiento'
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300'
              }`}
            >
              Taller & Mantenimiento ({mantenimientos.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('clasificacion')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                activeTab === 'clasificacion'
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300'
              }`}
            >
              Clasificación por Peso
            </button>
          </div>

          {activeTab === 'flota' && (
            <button
              type="button"
              onClick={openNewFleet}
              className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Registrar Vehículo
            </button>
          )}
          {activeTab === 'mantenimiento' && (
            <button
              type="button"
              onClick={() => setMantModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              Nueva Orden de Trabajo
            </button>
          )}
        </div>
      </div>

      {activeTab === 'flota' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                <tr>
                  <th className="px-3.5 py-3">Placa / Tipo</th>
                  <th className="px-3.5 py-3">Propiedad / Modelo</th>
                  <th className="px-3.5 py-3">Conductor / Transportadora</th>
                  <th className="px-3.5 py-3 text-right">Capacidad / Km</th>
                  <th className="px-3.5 py-3">SOAT / RTM / Seguro</th>
                  <th className="px-3.5 py-3 text-center">Disponibilidad</th>
                  <th className="px-3.5 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {vehiculosFlota.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No hay vehículos en el maestro de flota. Registra el primer vehículo propio o tercero.
                    </td>
                  </tr>
                ) : (
                  vehiculosFlota.map((v) => {
                    const soat = expiryBadge(v.fechaVencSOAT);
                    const rtm = expiryBadge(v.fechaVencRTM);
                    return (
                      <tr key={v.id} className="hover:bg-slate-800/40">
                        <td className="px-3.5 py-3">
                          <div className="font-mono font-bold text-amber-300 text-sm">{v.placa}</div>
                          <div className="text-[11px] text-cyan-400">{v.tipoVehiculo}</div>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="font-semibold text-white">{v.marcaModelo || '-'}</div>
                          <div className="text-[11px] text-slate-400">{v.propiedad}</div>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="text-slate-200">{v.conductorHabitual || 'Sin conductor'}</div>
                          <div className="text-[11px] text-slate-400">{v.transportadora || 'Flota Directa'}</div>
                        </td>
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums">
                          <div className="text-white">{v.capacidadKg.toLocaleString('es-CO')} kg</div>
                          <div className="text-[11px] text-slate-400">
                            {v.kilometrajeActual.toLocaleString('es-CO')} km
                          </div>
                        </td>
                        <td className="px-3.5 py-3 font-mono text-[11px] space-y-0.5">
                          <div>
                            SOAT: <span className={soat.cls}>{soat.text}</span>
                          </div>
                          <div>
                            RTM: <span className={rtm.cls}>{rtm.text}</span>
                          </div>
                          {v.polizaSeguro && (
                            <div className="text-slate-400">Póliza: {v.polizaSeguro}</div>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                              v.disponibilidad === 'Disponible'
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                : v.disponibilidad === 'En Ruta'
                                ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                            }`}
                          >
                            {v.disponibilidad}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-center">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditFleet(v)}
                              className="px-2 py-1 text-[11px] border border-cyan-500/30 text-cyan-300 rounded cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteVehiculoFlota(v.id)}
                              className="p-1 text-rose-400 hover:bg-rose-500/15 rounded cursor-pointer"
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
        </div>
      )}

      {activeTab === 'mantenimiento' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                <tr>
                  <th className="px-3.5 py-3">Fecha / Placa</th>
                  <th className="px-3.5 py-3">Tipo / Taller</th>
                  <th className="px-3.5 py-3">Descripción / Repuestos</th>
                  <th className="px-3.5 py-3 text-right">Kilometraje</th>
                  <th className="px-3.5 py-3 text-right">Costo ($)</th>
                  <th className="px-3.5 py-3 text-center">Estado</th>
                  <th className="px-3.5 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {mantenimientos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      Sin órdenes de mantenimiento registradas.
                    </td>
                  </tr>
                ) : (
                  mantenimientos.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-800/40">
                      <td className="px-3.5 py-3 font-mono">
                        <div className="text-amber-300 font-bold">{m.placa}</div>
                        <div className="text-[11px] text-slate-400">{m.fechaProgramada}</div>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="text-white font-semibold">{m.tipo}</div>
                        <div className="text-[11px] text-slate-400">{m.taller || '-'}</div>
                      </td>
                      <td className="px-3.5 py-3 max-w-[260px]">
                        <div className="text-slate-200">{m.descripcion}</div>
                        {m.repuestos && (
                          <div className="text-[11px] text-slate-400">Repuestos: {m.repuestos}</div>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-300">
                        {m.kilometraje.toLocaleString('es-CO')} km
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                        ${fmt(m.costo)}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <select
                          value={m.estado}
                          onChange={(e) =>
                            saveMantenimiento(m.id, {
                              ...m,
                              estado: e.target.value as MantenimientoOrden['estado'],
                            })
                          }
                          className="px-2 py-1 bg-slate-950 border border-slate-700 rounded text-[11px] text-white"
                        >
                          <option value="Programado">Programado</option>
                          <option value="En Taller">En Taller</option>
                          <option value="Completado">Completado</option>
                        </select>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => deleteMantenimiento(m.id)}
                          className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded cursor-pointer"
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
        </div>
      )}

      {activeTab === 'clasificacion' && (
        <>
          <div className="flex justify-end">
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
                    active ? `${c.tone} bg-slate-800/70` : 'border-slate-800 hover:border-slate-700'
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
        </>
      )}

      {/* Modal Vehículo */}
      {fleetModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {editFleetId ? 'Editar Vehículo' : 'Registrar Vehículo en Flota'}
              </h3>
              <button
                type="button"
                onClick={() => setFleetModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFleet} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Placa *</label>
                  <input
                    required
                    value={fleetForm.placa}
                    onChange={(e) => setFleetForm({ ...fleetForm, placa: e.target.value.toUpperCase() })}
                    placeholder="WXY-123"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Propiedad</label>
                  <select
                    value={fleetForm.propiedad}
                    onChange={(e) =>
                      setFleetForm({ ...fleetForm, propiedad: e.target.value as 'Propio' | 'Tercero' })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Propio">Propio</option>
                    <option value="Tercero">Tercero / Aliado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Tipo</label>
                  <select
                    value={fleetForm.tipoVehiculo}
                    onChange={(e) =>
                      setFleetForm({
                        ...fleetForm,
                        tipoVehiculo: e.target.value as VehiculoFlota['tipoVehiculo'],
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="TURBO">TURBO</option>
                    <option value="LIVIANO">LIVIANO</option>
                    <option value="SENCILLO">SENCILLO</option>
                    <option value="MULA">MULA</option>
                    <option value="PATINETA">PATINETA</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Marca / Modelo</label>
                  <input
                    value={fleetForm.marcaModelo}
                    onChange={(e) => setFleetForm({ ...fleetForm, marcaModelo: e.target.value })}
                    placeholder="Chevrolet NQR 2023"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Transportadora</label>
                  <select
                    value={fleetForm.transportadora}
                    onChange={(e) => setFleetForm({ ...fleetForm, transportadora: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="">Flota Propia Latin Products</option>
                    {transportadoras.map((t) => (
                      <option key={t.id} value={t.nombre}>
                        {t.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Conductor Habitual</label>
                  <input
                    value={fleetForm.conductorHabitual}
                    onChange={(e) => setFleetForm({ ...fleetForm, conductorHabitual: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Capacidad (kg)</label>
                  <input
                    type="number"
                    value={fleetForm.capacidadKg}
                    onChange={(e) => setFleetForm({ ...fleetForm, capacidadKg: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Kilometraje Actual</label>
                  <input
                    type="number"
                    value={fleetForm.kilometrajeActual}
                    onChange={(e) =>
                      setFleetForm({ ...fleetForm, kilometrajeActual: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Vencimiento SOAT</label>
                  <input
                    type="date"
                    value={fleetForm.fechaVencSOAT}
                    onChange={(e) => setFleetForm({ ...fleetForm, fechaVencSOAT: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Vencimiento RTM</label>
                  <input
                    type="date"
                    value={fleetForm.fechaVencRTM}
                    onChange={(e) => setFleetForm({ ...fleetForm, fechaVencRTM: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Disponibilidad</label>
                  <select
                    value={fleetForm.disponibilidad}
                    onChange={(e) =>
                      setFleetForm({
                        ...fleetForm,
                        disponibilidad: e.target.value as VehiculoFlota['disponibilidad'],
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Disponible">Disponible</option>
                    <option value="En Ruta">En Ruta</option>
                    <option value="En Mantenimiento">En Mantenimiento</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFleetModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-400 text-slate-950 font-semibold rounded-lg cursor-pointer"
                >
                  Guardar Vehículo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Orden de Mantenimiento */}
      {mantModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white">Nueva Orden de Mantenimiento</h3>
              <button
                type="button"
                onClick={() => setMantModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMant} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Placa *</label>
                  <input
                    list="flota-placas"
                    required
                    value={mantForm.placa}
                    onChange={(e) => setMantForm({ ...mantForm, placa: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                  <datalist id="flota-placas">
                    {vehiculosFlota.map((v) => (
                      <option key={v.id} value={v.placa} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Tipo</label>
                  <select
                    value={mantForm.tipo}
                    onChange={(e) =>
                      setMantForm({ ...mantForm, tipo: e.target.value as 'Preventivo' | 'Correctivo' })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Preventivo">Preventivo</option>
                    <option value="Correctivo">Correctivo</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Taller / Proveedor</label>
                  <input
                    value={mantForm.taller}
                    onChange={(e) => setMantForm({ ...mantForm, taller: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Fecha Programada</label>
                  <input
                    type="date"
                    value={mantForm.fechaProgramada}
                    onChange={(e) => setMantForm({ ...mantForm, fechaProgramada: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Descripción / Trabajo *</label>
                <input
                  required
                  value={mantForm.descripcion}
                  onChange={(e) => setMantForm({ ...mantForm, descripcion: e.target.value })}
                  placeholder="Cambio de aceite, filtros y revisión de frenos"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Costo ($)</label>
                  <input
                    type="number"
                    value={mantForm.costo}
                    onChange={(e) => setMantForm({ ...mantForm, costo: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Kilometraje</label>
                  <input
                    type="number"
                    value={mantForm.kilometraje}
                    onChange={(e) => setMantForm({ ...mantForm, kilometraje: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMantModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-400 text-slate-950 font-semibold rounded-lg cursor-pointer"
                >
                  Crear Orden
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ShoppingCart,
  Fuel,
  Receipt,
  Plus,
  Trash2,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { CombustibleCarga, CompraOrden, PeajeGasto } from '../types/logistics';
import { fmt, num } from '../lib/utils';

export const ComprasGastosView: React.FC = () => {
  const {
    comprasOrdenes,
    combustibleCargas,
    peajesGastos,
    vehiculosFlota,
    saveCompra,
    deleteCompra,
    saveCombustible,
    deleteCombustible,
    savePeaje,
    deletePeaje,
    notify,
  } = useLogistics();

  const [tab, setTab] = useState<'compras' | 'combustible' | 'peajes'>('compras');
  const [modalOpen, setModalOpen] = useState(false);

  const [compraForm, setCompraForm] = useState<Omit<CompraOrden, 'id' | 'createdAt'>>({
    fecha: new Date().toISOString().split('T')[0],
    numeroOC: `OC-${Date.now().toString().slice(-4)}`,
    proveedor: '',
    categoria: 'Repuestos',
    descripcion: '',
    valorTotal: 0,
    estado: 'Cotización',
  });

  const [combForm, setCombForm] = useState<Omit<CombustibleCarga, 'id' | 'createdAt'>>({
    fecha: new Date().toISOString().split('T')[0],
    placa: '',
    conductor: '',
    estacion: '',
    galones: 0,
    valorTotal: 0,
    kilometraje: 0,
    kmRecorridos: 0,
  });

  const [peajeForm, setPeajeForm] = useState<Omit<PeajeGasto, 'id' | 'createdAt'>>({
    fecha: new Date().toISOString().split('T')[0],
    placa: '',
    ruta: '',
    estacionPeaje: '',
    valor: 0,
    pedidoPv: '',
    conciliado: false,
  });

  const totals = useMemo(() => {
    const totalCompras = comprasOrdenes.reduce((s, c) => s + num(c.valorTotal), 0);
    const totalComb = combustibleCargas.reduce((s, c) => s + num(c.valorTotal), 0);
    const totalGal = combustibleCargas.reduce((s, c) => s + num(c.galones), 0);
    const totalKm = combustibleCargas.reduce((s, c) => s + num(c.kmRecorridos), 0);
    const totalPeajes = peajesGastos.reduce((s, p) => s + num(p.valor), 0);
    return {
      totalCompras,
      totalComb,
      rendimientoProm: totalGal > 0 ? totalKm / totalGal : 0,
      totalPeajes,
    };
  }, [comprasOrdenes, combustibleCargas, peajesGastos]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'compras') {
      await saveCompra(null, { ...compraForm, valorTotal: num(compraForm.valorTotal) });
      notify('Orden de compra registrada', 'success');
    } else if (tab === 'combustible') {
      await saveCombustible(null, {
        ...combForm,
        placa: combForm.placa.toUpperCase(),
        galones: num(combForm.galones),
        valorTotal: num(combForm.valorTotal),
        kilometraje: num(combForm.kilometraje),
        kmRecorridos: num(combForm.kmRecorridos),
      });
      notify('Carga de combustible registrada', 'success');
    } else {
      await savePeaje(null, {
        ...peajeForm,
        placa: peajeForm.placa.toUpperCase(),
        valor: num(peajeForm.valor),
      });
      notify('Gasto de peaje registrado', 'success');
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">
            Compras, Combustible, Peajes y Seguros
          </h1>
          <p className="text-xs text-slate-400">
            Órdenes a proveedores, control de tanques y rendimiento km/galón, y conciliación de peajes
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo Registro ({tab})
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Compras & Seguros</span>
          <div className="text-xl font-bold font-mono text-white mt-1 tabular-nums">
            ${fmt(totals.totalCompras)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Gasto Combustible</span>
          <div className="text-xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            ${fmt(totals.totalComb)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Rendimiento Flota</span>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {totals.rendimientoProm.toFixed(1)} km/gal
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Peajes Acumulados</span>
          <div className="text-xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            ${fmt(totals.totalPeajes)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-slate-900 border border-slate-800 rounded-xl p-2 text-xs">
        <button
          type="button"
          onClick={() => setTab('compras')}
          className={`px-3.5 py-2 rounded-lg font-medium flex items-center gap-1.5 cursor-pointer ${
            tab === 'compras' ? 'bg-cyan-400 text-slate-950 font-semibold' : 'text-slate-300'
          }`}
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          Compras & Seguros ({comprasOrdenes.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('combustible')}
          className={`px-3.5 py-2 rounded-lg font-medium flex items-center gap-1.5 cursor-pointer ${
            tab === 'combustible' ? 'bg-cyan-400 text-slate-950 font-semibold' : 'text-slate-300'
          }`}
        >
          <Fuel className="w-3.5 h-3.5" />
          Combustible ({combustibleCargas.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('peajes')}
          className={`px-3.5 py-2 rounded-lg font-medium flex items-center gap-1.5 cursor-pointer ${
            tab === 'peajes' ? 'bg-cyan-400 text-slate-950 font-semibold' : 'text-slate-300'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          Peajes ({peajesGastos.length})
        </button>
      </div>

      {tab === 'compras' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
              <tr>
                <th className="px-3.5 py-3">Fecha / OC</th>
                <th className="px-3.5 py-3">Proveedor / Categoría</th>
                <th className="px-3.5 py-3">Descripción</th>
                <th className="px-3.5 py-3 text-right">Valor</th>
                <th className="px-3.5 py-3 text-center">Estado</th>
                <th className="px-3.5 py-3 text-center">Eliminar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {comprasOrdenes.map((c) => (
                <tr key={c.id} className="hover:bg-slate-800/40">
                  <td className="px-3.5 py-3 font-mono">
                    <div className="text-cyan-400 font-semibold">{c.numeroOC}</div>
                    <div className="text-[11px] text-slate-400">{c.fecha}</div>
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="text-white font-medium">{c.proveedor}</div>
                    <div className="text-[11px] text-slate-400">{c.categoria}</div>
                  </td>
                  <td className="px-3.5 py-3 text-slate-300">{c.descripcion}</td>
                  <td className="px-3.5 py-3 text-right font-mono font-semibold text-emerald-400">
                    ${fmt(c.valorTotal)}
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    <select
                      value={c.estado}
                      onChange={(e) =>
                        saveCompra(c.id, { ...c, estado: e.target.value as CompraOrden['estado'] })
                      }
                      className="px-2 py-1 bg-slate-950 border border-slate-700 rounded text-[11px] text-white"
                    >
                      <option value="Cotización">Cotización</option>
                      <option value="Aprobada">Aprobada</option>
                      <option value="Recibida">Recibida</option>
                    </select>
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => deleteCompra(c.id)}
                      className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {comprasOrdenes.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No hay órdenes de compra registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'combustible' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
              <tr>
                <th className="px-3.5 py-3">Fecha / Placa</th>
                <th className="px-3.5 py-3">Estación / Conductor</th>
                <th className="px-3.5 py-3 text-right">Galones</th>
                <th className="px-3.5 py-3 text-right">Km Odómetro / Rec.</th>
                <th className="px-3.5 py-3 text-right">Rendimiento</th>
                <th className="px-3.5 py-3 text-right">Valor ($)</th>
                <th className="px-3.5 py-3 text-center">Eliminar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {combustibleCargas.map((c) => {
                const rend = c.galones > 0 && c.kmRecorridos ? c.kmRecorridos / c.galones : 0;
                return (
                  <tr key={c.id} className="hover:bg-slate-800/40">
                    <td className="px-3.5 py-3 font-mono">
                      <div className="text-amber-300 font-bold">{c.placa}</div>
                      <div className="text-[11px] text-slate-400">{c.fecha}</div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="text-white">{c.estacion}</div>
                      <div className="text-[11px] text-slate-400">{c.conductor || '-'}</div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono">{c.galones.toFixed(1)} gal</td>
                    <td className="px-3.5 py-3 text-right font-mono text-slate-300">
                      {c.kilometraje.toLocaleString('es-CO')} km ({c.kmRecorridos || 0} km)
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono text-emerald-400">
                      {rend > 0 ? `${rend.toFixed(1)} km/gal` : '-'}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono font-semibold text-white">
                      ${fmt(c.valorTotal)}
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => deleteCombustible(c.id)}
                        className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {combustibleCargas.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Sin cargas de combustible registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'peajes' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
              <tr>
                <th className="px-3.5 py-3">Fecha / Placa</th>
                <th className="px-3.5 py-3">Estación de Peaje / Ruta</th>
                <th className="px-3.5 py-3">PV Asociado</th>
                <th className="px-3.5 py-3 text-right">Valor</th>
                <th className="px-3.5 py-3 text-center">Conciliación</th>
                <th className="px-3.5 py-3 text-center">Eliminar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {peajesGastos.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/40">
                  <td className="px-3.5 py-3 font-mono">
                    <div className="text-amber-300 font-bold">{p.placa}</div>
                    <div className="text-[11px] text-slate-400">{p.fecha}</div>
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="text-white font-medium">{p.estacionPeaje}</div>
                    <div className="text-[11px] text-slate-400">{p.ruta}</div>
                  </td>
                  <td className="px-3.5 py-3 font-mono text-cyan-400">{p.pedidoPv || '-'}</td>
                  <td className="px-3.5 py-3 text-right font-mono font-semibold text-white">
                    ${fmt(p.valor)}
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => savePeaje(p.id, { ...p, conciliado: !p.conciliado })}
                      className={`px-2.5 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        p.conciliado
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {p.conciliado ? 'Conciliado' : 'Pendiente'}
                    </button>
                  </td>
                  <td className="px-3.5 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => deletePeaje(p.id)}
                      className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {peajesGastos.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Sin gastos de peaje registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal dinámico según tab */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white capitalize">
                Nuevo Registro · {tab}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
              {tab === 'compras' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">N° Orden Compra</label>
                      <input
                        value={compraForm.numeroOC}
                        onChange={(e) => setCompraForm({ ...compraForm, numeroOC: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Categoría</label>
                      <select
                        value={compraForm.categoria}
                        onChange={(e) =>
                          setCompraForm({
                            ...compraForm,
                            categoria: e.target.value as CompraOrden['categoria'],
                          })
                        }
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      >
                        <option value="Repuestos">Repuestos</option>
                        <option value="Combustible / Lubricantes">Combustible / Lubricantes</option>
                        <option value="Insumos Bodega">Insumos Bodega</option>
                        <option value="Seguros / Pólizas">Seguros / Pólizas</option>
                        <option value="Servicios">Servicios</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Proveedor *</label>
                    <input
                      required
                      value={compraForm.proveedor}
                      onChange={(e) => setCompraForm({ ...compraForm, proveedor: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Descripción *</label>
                    <input
                      required
                      value={compraForm.descripcion}
                      onChange={(e) => setCompraForm({ ...compraForm, descripcion: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Valor Total ($)</label>
                    <input
                      type="number"
                      value={compraForm.valorTotal}
                      onChange={(e) =>
                        setCompraForm({ ...compraForm, valorTotal: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                    />
                  </div>
                </>
              )}

              {tab === 'combustible' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">Placa *</label>
                      <input
                        list="placas-comb"
                        required
                        value={combForm.placa}
                        onChange={(e) => setCombForm({ ...combForm, placa: e.target.value.toUpperCase() })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                      />
                      <datalist id="placas-comb">
                        {vehiculosFlota.map((v) => (
                          <option key={v.id} value={v.placa} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Fecha</label>
                      <input
                        type="date"
                        value={combForm.fecha}
                        onChange={(e) => setCombForm({ ...combForm, fecha: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Estación de Servicio *</label>
                    <input
                      required
                      value={combForm.estacion}
                      onChange={(e) => setCombForm({ ...combForm, estacion: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">Galones</label>
                      <input
                        type="number"
                        step="0.1"
                        value={combForm.galones}
                        onChange={(e) => setCombForm({ ...combForm, galones: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Valor Total ($)</label>
                      <input
                        type="number"
                        value={combForm.valorTotal}
                        onChange={(e) =>
                          setCombForm({ ...combForm, valorTotal: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Km Recorridos</label>
                      <input
                        type="number"
                        value={combForm.kmRecorridos}
                        onChange={(e) =>
                          setCombForm({ ...combForm, kmRecorridos: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                      />
                    </div>
                  </div>
                </>
              )}

              {tab === 'peajes' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">Placa *</label>
                      <input
                        required
                        value={peajeForm.placa}
                        onChange={(e) =>
                          setPeajeForm({ ...peajeForm, placa: e.target.value.toUpperCase() })
                        }
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">PV Relacionado</label>
                      <input
                        value={peajeForm.pedidoPv}
                        onChange={(e) => setPeajeForm({ ...peajeForm, pedidoPv: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Estación de Peaje *</label>
                    <input
                      required
                      value={peajeForm.estacionPeaje}
                      onChange={(e) => setPeajeForm({ ...peajeForm, estacionPeaje: e.target.value })}
                      placeholder="Ej: Peaje Cerrito / Túnel de Occidente"
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-400 mb-1">Ruta</label>
                      <input
                        value={peajeForm.ruta}
                        onChange={(e) => setPeajeForm({ ...peajeForm, ruta: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1">Valor ($)</label>
                      <input
                        type="number"
                        value={peajeForm.valor}
                        onChange={(e) => setPeajeForm({ ...peajeForm, valor: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-400 text-slate-950 font-semibold rounded-lg cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

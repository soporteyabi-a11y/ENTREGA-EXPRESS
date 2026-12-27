import React, { useMemo, useState } from 'react';
import {
  DollarSign,
  Plus,
  Trash2,
  CheckCircle2,
  Calculator,
  X,
  TrendingUp,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { FinanzaMovimiento } from '../types/logistics';
import { fmt, num, getFleteEfectivo, SOLD_STATUSES } from '../lib/utils';

export const FinanzasErpView: React.FC = () => {
  const {
    pedidos,
    peajesGastos,
    combustibleCargas,
    finanzasMovimientos,
    saveFinanza,
    deleteFinanza,
    notify,
  } = useLogistics();

  const [tab, setTab] = useState<'movimientos' | 'rentabilidad'>('movimientos');
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<Omit<FinanzaMovimiento, 'id' | 'timestamp'>>({
    fecha: new Date().toISOString().split('T')[0],
    tipo: 'Liquidación Viaje',
    concepto: '',
    tercero: '',
    pedidoPv: '',
    placa: '',
    valorBruto: 0,
    deducciones: 0,
    valorNeto: 0,
    estado: 'Pendiente',
    observaciones: '',
  });

  const kpis = useMemo(() => {
    const porCobrar = finanzasMovimientos
      .filter((m) => m.tipo === 'Cuenta por Cobrar' && m.estado !== 'Pagado')
      .reduce((s, m) => s + num(m.valorNeto), 0);
    const porPagar = finanzasMovimientos
      .filter(
        (m) =>
          (m.tipo === 'Cuenta por Pagar' || m.tipo === 'Liquidación Viaje' || m.tipo === 'Nómina Operativa') &&
          m.estado !== 'Pagado'
      )
      .reduce((s, m) => s + num(m.valorNeto), 0);
    const anticipos = finanzasMovimientos
      .filter((m) => m.tipo === 'Anticipo Conductor')
      .reduce((s, m) => s + num(m.valorNeto), 0);
    const liquidado = finanzasMovimientos
      .filter((m) => m.estado === 'Pagado' || m.estado === 'Conciliado')
      .reduce((s, m) => s + num(m.valorNeto), 0);

    return { porCobrar, porPagar, anticipos, liquidado };
  }, [finanzasMovimientos]);

  const profitabilityRows = useMemo(() => {
    return pedidos
      .filter((p) => SOLD_STATUSES.includes(p.estado || ''))
      .slice(0, 40)
      .map((p) => {
        const ingresoVenta = num(p.facturado) > 0 ? num(p.facturado) : num(p.subtotal);
        const fletePactado = getFleteEfectivo(p);
        const peajesRel = peajesGastos
          .filter(
            (pj) =>
              (pj.pedidoPv && p.pv && pj.pedidoPv.trim() === p.pv.trim()) ||
              (pj.placa && p.placaVehiculo && pj.placa.toUpperCase() === p.placaVehiculo.toUpperCase() && pj.fecha === p.fecha)
          )
          .reduce((s, pj) => s + num(pj.valor), 0);
        const combRel = combustibleCargas
          .filter((c) => c.placa && p.placaVehiculo && c.placa.toUpperCase() === p.placaVehiculo.toUpperCase() && c.fecha === p.fecha)
          .reduce((s, c) => s + num(c.valorTotal), 0);
        const costoTotal = fletePactado + peajesRel + combRel;
        const pct = ingresoVenta > 0 ? (costoTotal / ingresoVenta) * 100 : 0;
        const margenNeto = ingresoVenta - costoTotal;
        return { p, ingresoVenta, fletePactado, peajesRel, combRel, costoTotal, pct, margenNeto };
      });
  }, [pedidos, peajesGastos, combustibleCargas]);

  const filteredMov = useMemo(() => {
    return finanzasMovimientos.filter((m) => !tipoFiltro || m.tipo === tipoFiltro);
  }, [finanzasMovimientos, tipoFiltro]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.concepto.trim() || !form.tercero.trim()) {
      notify('Concepto y Tercero/Conductor son obligatorios', 'warning');
      return;
    }
    const neto = num(form.valorBruto) - num(form.deducciones);
    await saveFinanza(null, {
      ...form,
      valorBruto: num(form.valorBruto),
      deducciones: num(form.deducciones),
      valorNeto: neto,
      timestamp: Date.now(),
    });
    notify('Movimiento financiero registrado', 'success');
    setModalOpen(false);
  };

  const handleAutoLiquidar = async (row: (typeof profitabilityRows)[number]) => {
    const anticiposPrevios = finanzasMovimientos
      .filter(
        (m) =>
          m.tipo === 'Anticipo Conductor' &&
          ((row.p.pv && m.pedidoPv === row.p.pv) ||
            (row.p.placaVehiculo && m.placa === row.p.placaVehiculo && m.estado !== 'Conciliado'))
      )
      .reduce((s, m) => s + num(m.valorNeto), 0);

    const bruto = row.fletePactado + row.peajesRel;
    const neto = Math.max(0, bruto - anticiposPrevios);

    await saveFinanza(null, {
      fecha: new Date().toISOString().split('T')[0],
      tipo: 'Liquidación Viaje',
      concepto: `Liquidación despacho PV ${row.p.pv || row.p.solicitudNo} (${row.p.ciudad || 'Ruta'})`,
      tercero: row.p.conductor || row.p.transportadora || 'Transportador',
      pedidoPv: row.p.pv || '',
      placa: row.p.placaVehiculo || '',
      valorBruto: bruto,
      deducciones: anticiposPrevios,
      valorNeto: neto,
      estado: 'Pendiente',
      observaciones: `Peajes asociados: $${fmt(row.peajesRel)} | Anticipos descontados: $${fmt(anticiposPrevios)}`,
      timestamp: Date.now(),
    });
    notify(`Liquidación generada para PV ${row.p.pv || row.p.solicitudNo}`, 'success');
    setTab('movimientos');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            Finanzas y Liquidación de Transportes
          </h1>
          <p className="text-xs text-slate-400">
            Anticipos a conductores, liquidación de viajes, CxC/CxP, nómina operativa y rentabilidad por servicio
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs">
            <button
              type="button"
              onClick={() => setTab('movimientos')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                tab === 'movimientos' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              Libro Financiero & Liquidaciones
            </button>
            <button
              type="button"
              onClick={() => setTab('rentabilidad')}
              className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                tab === 'rentabilidad' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              Rentabilidad por Servicio
            </button>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Registro
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Cuentas por Cobrar (Pend.)</span>
          <div className="text-xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            ${fmt(kpis.porCobrar)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Por Pagar / Liquidar</span>
          <div className="text-xl font-bold font-mono text-rose-400 mt-1 tabular-nums">
            ${fmt(kpis.porPagar)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Anticipos a Conductores</span>
          <div className="text-xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            ${fmt(kpis.anticipos)}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Total Liquidado / Pagado</span>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            ${fmt(kpis.liquidado)}
          </div>
        </div>
      </div>

      {tab === 'movimientos' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <select
              value={tipoFiltro}
              onChange={(e) => setTipoFiltro(e.target.value)}
              className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
            >
              <option value="">Todos los conceptos financieros</option>
              <option value="Liquidación Viaje">Liquidación Viaje</option>
              <option value="Anticipo Conductor">Anticipo Conductor</option>
              <option value="Cuenta por Cobrar">Cuenta por Cobrar</option>
              <option value="Cuenta por Pagar">Cuenta por Pagar</option>
              <option value="Nómina Operativa">Nómina Operativa</option>
            </select>
            <span className="text-xs font-mono text-slate-400">
              {filteredMov.length} movimientos registrados
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                <tr>
                  <th className="px-3.5 py-3">Fecha / Tipo</th>
                  <th className="px-3.5 py-3">Concepto</th>
                  <th className="px-3.5 py-3">Tercero / Conductor</th>
                  <th className="px-3.5 py-3">PV / Placa</th>
                  <th className="px-3.5 py-3 text-right">Bruto</th>
                  <th className="px-3.5 py-3 text-right">Deducciones</th>
                  <th className="px-3.5 py-3 text-right">Neto</th>
                  <th className="px-3.5 py-3 text-center">Estado</th>
                  <th className="px-3.5 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredMov.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      Sin movimientos financieros registrados. Crea un anticipo, liquidación o cuenta por cobrar/pagar.
                    </td>
                  </tr>
                ) : (
                  filteredMov.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-800/40">
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="font-mono text-slate-300">{m.fecha}</div>
                        <div className="text-[11px] text-cyan-400 font-semibold">{m.tipo}</div>
                      </td>
                      <td className="px-3.5 py-3 text-white max-w-[220px]">{m.concepto}</td>
                      <td className="px-3.5 py-3 text-slate-200">{m.tercero}</td>
                      <td className="px-3.5 py-3 font-mono text-slate-400">
                        {m.pedidoPv || '-'} · {m.placa || '-'}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-300">
                        ${fmt(m.valorBruto)}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums text-amber-300">
                        ${fmt(m.deducciones)}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                        ${fmt(m.valorNeto)}
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                            m.estado === 'Pagado' || m.estado === 'Conciliado'
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : m.estado === 'Aprobado'
                              ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                              : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                          }`}
                        >
                          {m.estado}
                        </span>
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          {m.estado !== 'Pagado' && (
                            <button
                              type="button"
                              onClick={() =>
                                saveFinanza(m.id, { ...m, estado: 'Pagado' }).then(() =>
                                  notify('Marcado como Pagado / Liquidado', 'success')
                                )
                              }
                              title="Marcar como Pagado"
                              className="p-1.5 rounded border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteFinanza(m.id)}
                            title="Eliminar"
                            className="p-1.5 rounded border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Análisis de Rentabilidad por Viaje y Liquidación Directa
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                <tr>
                  <th className="px-3.5 py-3">PV / Cliente</th>
                  <th className="px-3.5 py-3">Transportadora / Placa</th>
                  <th className="px-3.5 py-3 text-right">Venta Fact.</th>
                  <th className="px-3.5 py-3 text-right">Flete Pactado</th>
                  <th className="px-3.5 py-3 text-right">Peajes + Comb.</th>
                  <th className="px-3.5 py-3 text-right">% Log. Real</th>
                  <th className="px-3.5 py-3 text-right">Margen Op.</th>
                  <th className="px-3.5 py-3 text-center">Liquidar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {profitabilityRows.map((row) => (
                  <tr key={row.p.id} className="hover:bg-slate-800/40">
                    <td className="px-3.5 py-3">
                      <div className="font-mono font-semibold text-cyan-400">
                        PV {row.p.pv || row.p.solicitudNo}
                      </div>
                      <div className="text-slate-200 truncate max-w-[180px]">{row.p.cliente}</div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="text-white truncate max-w-[150px]">{row.p.transportadora || '-'}</div>
                      <div className="font-mono text-[11px] text-slate-400">{row.p.placaVehiculo || '-'}</div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-white">
                      ${fmt(row.ingresoVenta)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-amber-300">
                      ${fmt(row.fletePactado)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-300">
                      ${fmt(row.peajesRel + row.combRel)}
                    </td>
                    <td
                      className={`px-3.5 py-3 text-right font-mono font-bold tabular-nums ${
                        row.pct > 9 ? 'text-rose-400' : row.pct > 8 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {row.pct.toFixed(2)}%
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-emerald-400 font-semibold">
                      ${fmt(row.margenNeto)}
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleAutoLiquidar(row)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 rounded cursor-pointer inline-flex items-center gap-1"
                      >
                        <Calculator className="w-3 h-3" />
                        Liquidar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Nuevo Movimiento */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white">Registrar Movimiento Financiero</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Tipo</label>
                  <select
                    value={form.tipo}
                    onChange={(e) =>
                      setForm({ ...form, tipo: e.target.value as FinanzaMovimiento['tipo'] })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Liquidación Viaje">Liquidación Viaje</option>
                    <option value="Anticipo Conductor">Anticipo Conductor</option>
                    <option value="Cuenta por Cobrar">Cuenta por Cobrar</option>
                    <option value="Cuenta por Pagar">Cuenta por Pagar</option>
                    <option value="Nómina Operativa">Nómina Operativa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={form.fecha}
                    onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Concepto *</label>
                <input
                  required
                  value={form.concepto}
                  onChange={(e) => setForm({ ...form, concepto: e.target.value })}
                  placeholder="Ej: Anticipo combustible y peajes ruta Bogotá"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Tercero / Conductor / Cliente *</label>
                  <input
                    required
                    value={form.tercero}
                    onChange={(e) => setForm({ ...form, tercero: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">PV / Placa</label>
                  <div className="flex gap-2">
                    <input
                      placeholder="PV"
                      value={form.pedidoPv}
                      onChange={(e) => setForm({ ...form, pedidoPv: e.target.value })}
                      className="w-1/2 px-2 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                    />
                    <input
                      placeholder="Placa"
                      value={form.placa}
                      onChange={(e) => setForm({ ...form, placa: e.target.value.toUpperCase() })}
                      className="w-1/2 px-2 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono uppercase"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Valor Bruto ($)</label>
                  <input
                    type="number"
                    value={form.valorBruto}
                    onChange={(e) => setForm({ ...form, valorBruto: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Deducciones ($)</label>
                  <input
                    type="number"
                    value={form.deducciones}
                    onChange={(e) => setForm({ ...form, deducciones: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Estado</label>
                  <select
                    value={form.estado}
                    onChange={(e) =>
                      setForm({ ...form, estado: e.target.value as FinanzaMovimiento['estado'] })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Pendiente">Pendiente</option>
                    <option value="Aprobado">Aprobado</option>
                    <option value="Pagado">Pagado</option>
                    <option value="Conciliado">Conciliado</option>
                  </select>
                </div>
              </div>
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
                  className="px-4 py-2 bg-emerald-400 text-slate-950 font-semibold rounded-lg cursor-pointer"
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

import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, ShieldAlert, CopyPlus, Save, Loader2, Calculator } from 'lucide-react';
import { useLogistics } from '../../context/LogisticsContext';
import type { FacturaParcial, Pedido } from '../../types/logistics';
import {
  num,
  fmt,
  getMesNombreDesdeFecha,
  getNextSolicitudNo,
  calcularFleteFredy,
  esOperadorFredy,
  clasificarVehiculo,
} from '../../lib/utils';

interface OperacionModalProps {
  open: boolean;
  initialPedido: Partial<Pedido> | null;
  onClose: () => void;
  onRequestAnular: (p: Pedido) => void;
}

const emptyFactura = (): FacturaParcial => ({
  numero: '',
  valor: '',
  cajas: '',
  peso: '',
  transportadora: '',
  transporte: '',
  provision: '',
});

export const OperacionModal: React.FC<OperacionModalProps> = ({
  open,
  initialPedido,
  onClose,
  onRequestAnular,
}) => {
  const { pedidos, clientes, transportadoras, savePedido, notify } = useLogistics();
  const [saving, setSaving] = useState(false);

  const [id, setId] = useState<string | null>(null);
  const [solicitudNo, setSolicitudNo] = useState('');
  const [pv, setPv] = useState('');
  const [oc, setOc] = useState('');
  const [estado, setEstado] = useState('Pendiente');
  const [cliente, setCliente] = useState('');
  const [origen, setOrigen] = useState('ACOPI-YUMBO');
  const [ciudad, setCiudad] = useState('');
  const [peso, setPeso] = useState('');
  const [cajas, setCajas] = useState('');
  const [subtotal, setSubtotal] = useState('');
  const [factura, setFactura] = useState('');
  const [flete, setFlete] = useState('');
  const [facturaProv, setFacturaProv] = useState('');
  const [facturado, setFacturado] = useState('');
  const [cajasFact, setCajasFact] = useState('');
  const [pesoFact, setPesoFact] = useState('');
  const [transportadora, setTransportadora] = useState('');
  const [placaVehiculo, setPlacaVehiculo] = useState('');
  const [conductor, setConductor] = useState('');
  const [telefono, setTelefono] = useState('');
  const [horaSalida, setHoraSalida] = useState('');
  const [fechaEntrega, setFechaEntrega] = useState('');
  const [horaLlegada, setHoraLlegada] = useState('');
  const [fechaFactura, setFechaFactura] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [facturasParciales, setFacturasParciales] = useState<FacturaParcial[]>([]);
  const [showMultiFacturas, setShowMultiFacturas] = useState(false);

  useEffect(() => {
    if (!open) return;
    const p = initialPedido;
    const hoy = new Date().toISOString().split('T')[0];

    setId(p?.id || null);
    setSolicitudNo(p?.solicitudNo || getNextSolicitudNo(pedidos));
    setPv(p?.pv || '');
    setOc(p?.oc || '');
    setEstado(p?.estado || 'Pendiente');
    setCliente(p?.cliente || '');
    setOrigen(p?.origen || p?.ciudad_origen || 'ACOPI-YUMBO');
    setCiudad(p?.ciudad || p?.destino || '');
    setPeso(p?.peso !== undefined ? String(num(p.peso) || '') : '');
    setCajas(p?.cajas !== undefined ? String(num(p.cajas) || '') : '');
    setSubtotal(p?.subtotal !== undefined ? String(num(p.subtotal) || '') : '');
    setFactura(p?.factura || '');
    setFlete(p?.transporte || p?.precioR1 ? String(num(p?.transporte || p?.precioR1)) : '');
    setFacturaProv(p?.facturaProv || '');
    setFacturado(p?.facturado !== undefined ? String(num(p.facturado) || '') : '');
    setCajasFact(p?.cajasFact !== undefined ? String(num(p.cajasFact) || '') : '');
    setPesoFact(p?.pesoFact !== undefined ? String(num(p.pesoFact) || '') : '');
    setTransportadora(p?.transportadora || '');
    setPlacaVehiculo(p?.placaVehiculo || p?.placa || '');
    setConductor(p?.conductor || '');
    setTelefono(p?.telefono || '');
    setHoraSalida(p?.horaSalida || p?.fechaSalida || '');
    setFechaEntrega(p?.fechaEntrega || '');
    setHoraLlegada(p?.horaLlegada || p?.horaCita || '');
    setFechaFactura(p?.fechaFactura || p?.fecha || hoy);
    setObservaciones(p?.observaciones || '');
    const list = Array.isArray(p?.facturas) ? p.facturas : [];
    setFacturasParciales(list);
    setShowMultiFacturas(list.length > 0);
  }, [open, initialPedido, pedidos]);

  if (!open) return null;

  const clientMatch = clientes.find(
    (c) => c.nombre?.trim().toUpperCase() === cliente.trim().toUpperCase()
  );

  const handleClienteChange = (val: string) => {
    setCliente(val);
    const matched = clientes.find(
      (c) => c.nombre?.trim().toUpperCase() === val.trim().toUpperCase()
    );
    if (matched && !ciudad) {
      setCiudad(matched.sucursales || matched.ciudad || matched.zona || '');
    }
  };

  // Auto-calculate Fredy Hernández when carrier/amounts change
  const applyFredyIfNeeded = (opName: string, vlrStr: string, cjStr: string) => {
    if (!esOperadorFredy(opName)) return;
    const baseVlr = num(facturado) > 0 ? num(facturado) : num(vlrStr);
    const baseCj = num(cajasFact) > 0 ? num(cajasFact) : num(cjStr);
    const calc = calcularFleteFredy(baseVlr, baseCj);
    setFlete(String(calc));
    setFacturaProv('N/A');
  };

  const handleTransportadoraChange = (val: string) => {
    setTransportadora(val);
    if (esOperadorFredy(val)) {
      applyFredyIfNeeded(val, subtotal, cajas);
    } else if (facturaProv === 'N/A') {
      setFacturaProv('');
    }
  };

  const updateParcial = (idx: number, patch: Partial<FacturaParcial>) => {
    setFacturasParciales((prev) => {
      const next = prev.map((row, i) => {
        if (i !== idx) return row;
        const merged = { ...row, ...patch };
        if (esOperadorFredy(merged.transportadora)) {
          const calc = calcularFleteFredy(num(merged.valor), num(merged.cajas));
          merged.transporte = String(calc);
          merged.provision = 'N/A';
        }
        return merged;
      });
      // Sync aggregate totals from partial invoices
      const sumVal = next.reduce((acc, r) => acc + num(r.valor), 0);
      const sumCj = next.reduce((acc, r) => acc + num(r.cajas), 0);
      const sumPs = next.reduce((acc, r) => acc + num(r.peso), 0);
      const sumFl = next.reduce((acc, r) => acc + num(r.transporte), 0);
      const nums = next.map((r) => r.numero).filter(Boolean).join(', ');
      const provs = [...new Set(next.map((r) => r.provision).filter(Boolean))].join(', ');
      if (sumVal > 0) setFacturado(String(sumVal));
      if (sumCj > 0) setCajasFact(String(sumCj));
      if (sumPs > 0) setPesoFact(String(sumPs));
      if (sumFl > 0) setFlete(String(sumFl));
      if (nums) setFactura(nums);
      if (provs) setFacturaProv(provs);
      return next;
    });
  };

  const subtotalNum = num(subtotal);
  const facturadoNum = num(facturado);
  const cajasNum = num(cajas);
  const cajasFactNum = num(cajasFact);
  const pesoNum = num(peso);
  const pesoFactNum = num(pesoFact);
  const fleteNum = num(flete);

  const difSubtotal = estado === 'Pendiente' ? 0 : subtotalNum - facturadoNum;
  const difCajas = estado === 'Pendiente' ? 0 : cajasNum - cajasFactNum;
  const difPeso = estado === 'Pendiente' ? 0 : pesoNum - pesoFactNum;
  const pctLogistico =
    (facturadoNum > 0 ? facturadoNum : subtotalNum) > 0
      ? (fleteNum / (facturadoNum > 0 ? facturadoNum : subtotalNum)) * 100
      : 0;
  const vehiculoSugerido = clasificarVehiculo(pesoNum);

  const handleSave = async (asNewParcial = false) => {
    if (!cliente.trim()) {
      notify('El campo Cliente es obligatorio', 'warning');
      return;
    }

    const targetId = asNewParcial ? null : id;
    const finalSolicitud = asNewParcial ? getNextSolicitudNo(pedidos) : solicitudNo;
    const fechaRef = fechaFactura || new Date().toISOString().split('T')[0];

    // Check split freight across same PV
    if (pv.trim() && transportadora.trim()) {
      const others = pedidos.filter(
        (x) =>
          x.id !== targetId &&
          String(x.pv || '').trim() === pv.trim() &&
          x.transportadora &&
          x.transportadora.trim().toUpperCase() !== transportadora.trim().toUpperCase()
      );
      if (others.length > 0) {
        const names = [...new Set(others.map((x) => x.transportadora))].join(', ');
        notify(`Desglose detectado: PV ${pv} tiene otro flete con ${names}`, 'info');
      }
    }

    setSaving(true);
    try {
      const payload: Partial<Pedido> = {
        solicitudNo: finalSolicitud,
        fecha: fechaRef,
        mes: getMesNombreDesdeFecha(fechaRef),
        pv: pv.trim() || finalSolicitud.replace('SOL-', ''),
        oc: oc.trim(),
        estado,
        cliente: cliente.trim(),
        origen: origen.trim(),
        ciudad_origen: origen.trim(),
        ciudad: ciudad.trim(),
        peso: fmt(pesoNum),
        cajas: cajasNum,
        subtotal: fmt(subtotalNum),
        facturado: facturadoNum,
        cajasFact: cajasFactNum,
        pesoFact: pesoFactNum,
        difSubtotal,
        difCajas,
        difPeso,
        factura: factura.trim(),
        facturas: facturasParciales,
        transporte: fmt(fleteNum),
        precioR1: String(fleteNum),
        facturaProv: esOperadorFredy(transportadora) ? 'N/A' : facturaProv.trim(),
        transportadora: transportadora.trim(),
        placaVehiculo: placaVehiculo.trim().toUpperCase(),
        placa: placaVehiculo.trim().toUpperCase(),
        conductor: conductor.trim(),
        telefono: telefono.trim(),
        horaSalida: horaSalida.trim(),
        fechaSalida: horaSalida.trim(),
        fechaEntrega: fechaEntrega.trim(),
        horaLlegada: horaLlegada.trim(),
        horaCita: horaLlegada.trim(),
        fechaFactura: fechaRef,
        observaciones: observaciones.trim(),
      };

      await savePedido(targetId, payload);
      notify(
        asNewParcial
          ? `Despacho parcial ${finalSolicitud} creado`
          : targetId
          ? 'Operación actualizada correctamente'
          : 'Operación registrada correctamente',
        'success'
      );
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar operación';
      notify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[92vh] bg-slate-900 border border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900">
          <div>
            <h2 className="text-lg font-bold text-white font-display">
              {id ? 'Editar Operación Logística' : 'Nueva Operación Logística'}
            </h2>
            <p className="text-xs text-slate-400">
              Latin Products SAS · Vehículo sugerido por peso:{' '}
              <span className="text-cyan-400 font-semibold">{vehiculoSugerido}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-950/60">
          {/* Top identifiers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Solicitud No.</label>
              <input
                value={solicitudNo}
                readOnly
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm font-semibold text-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Pedido de Venta (PV)</label>
              <input
                value={pv}
                onChange={(e) => setPv(e.target.value)}
                placeholder="Ej: 4500308925"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm font-semibold text-emerald-400 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Estado Actual</label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm font-medium text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="Pendiente">Pendiente</option>
                <option value="En Cargue">En Cargue</option>
                <option value="En Tránsito">En Tránsito</option>
                <option value="En Sitio / Bodega">En Sitio / Bodega</option>
                <option value="Despachado">Despachado</option>
                <option value="Entregado">Entregado</option>
                <option value="Finalizado">Finalizado</option>
                <option value="Anulado">Anulado</option>
              </select>
            </div>
          </div>

          {/* Client & Destination */}
          <div className="border-t border-slate-800 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-3">
              Datos del Cliente y Destino
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Cliente *</label>
                <input
                  list="clientes-op-datalist"
                  value={cliente}
                  onChange={(e) => handleClienteChange(e.target.value)}
                  placeholder="Escriba o seleccione cliente..."
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
                />
                <datalist id="clientes-op-datalist">
                  {clientes.map((c) => (
                    <option key={c.id} value={c.nombre} />
                  ))}
                </datalist>
                {clientMatch && (
                  <p className="text-xs text-emerald-400 mt-1">
                    {clientMatch.correo ? `Email: ${clientMatch.correo}` : 'Cliente registrado'}
                    {clientMatch.cita === 'SI' || clientMatch.cita === 'SÍ' ? ' · Requiere cita' : ''}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Orden de Compra (OC)</label>
                <input
                  value={oc}
                  onChange={(e) => setOc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Origen</label>
                <input
                  value={origen}
                  onChange={(e) => setOrigen(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Ciudad / Destino</label>
                <input
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  placeholder="Ej: BOGOTA"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>

          {/* Load & Billing */}
          <div className="border-t border-slate-800 pt-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Detalles de Carga y Valores
              </h3>
              <button
                type="button"
                onClick={() => setShowMultiFacturas((v) => !v)}
                className="text-xs text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer"
              >
                {showMultiFacturas ? 'Ocultar desglose multi-factura' : '+ Desglose multi-factura (hasta 5)'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Peso PV (kg)</label>
                <input
                  type="number"
                  step="0.01"
                  value={peso}
                  onChange={(e) => setPeso(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Cajas PV</label>
                <input
                  type="number"
                  step="0.01"
                  value={cajas}
                  onChange={(e) => {
                    setCajas(e.target.value);
                    applyFredyIfNeeded(transportadora, subtotal, e.target.value);
                  }}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Subtotal Venta ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={subtotal}
                  onChange={(e) => {
                    setSubtotal(e.target.value);
                    applyFredyIfNeeded(transportadora, e.target.value, cajas);
                  }}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Factura Venta</label>
                <input
                  value={factura}
                  onChange={(e) => setFactura(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Costo Operativo / Flete ($)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="1"
                    value={flete}
                    onChange={(e) => setFlete(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white"
                  />
                  {esOperadorFredy(transportadora) && (
                    <button
                      type="button"
                      title="Recalcular tarifa Fredy Hernández (3.5% + $400/caja)"
                      onClick={() => applyFredyIfNeeded(transportadora, subtotal, cajas)}
                      className="px-2.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 rounded-lg cursor-pointer"
                    >
                      <Calculator className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Factura Provisión</label>
                <input
                  value={esOperadorFredy(transportadora) ? 'N/A' : facturaProv}
                  readOnly={esOperadorFredy(transportadora)}
                  onChange={(e) => setFacturaProv(e.target.value)}
                  placeholder="Ej: FP-9821"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white read-only:opacity-60"
                />
              </div>
            </div>

            {/* Billed Actuals */}
            <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-400 uppercase tracking-wide">
                  Datos Reales Facturados
                </span>
                <span className="font-mono text-slate-300 tabular-nums">
                  Dif. Venta: <strong className={difSubtotal > 0 ? 'text-rose-400' : 'text-emerald-400'}>${fmt(difSubtotal)}</strong> · Dif. Cajas: <strong>{difCajas}</strong> · % Logístico: <strong>{pctLogistico.toFixed(2)}%</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-emerald-300/90 mb-1">Valor Facturado ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={facturado}
                    onChange={(e) => setFacturado(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-emerald-500/30 rounded-lg font-mono text-sm font-semibold text-emerald-300"
                  />
                </div>
                <div>
                  <label className="block text-xs text-emerald-300/90 mb-1">Cajas Facturadas</label>
                  <input
                    type="number"
                    step="0.01"
                    value={cajasFact}
                    onChange={(e) => setCajasFact(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-emerald-500/30 rounded-lg font-mono text-sm font-semibold text-emerald-300"
                  />
                </div>
                <div>
                  <label className="block text-xs text-emerald-300/90 mb-1">Peso Facturado (kg)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={pesoFact}
                    onChange={(e) => setPesoFact(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-emerald-500/30 rounded-lg font-mono text-sm font-semibold text-emerald-300"
                  />
                </div>
              </div>
            </div>

            {/* Multi-invoice breakdown */}
            {showMultiFacturas && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    Desglose por Factura / Ruta ({facturasParciales.length}/5)
                  </span>
                  {facturasParciales.length < 5 && (
                    <button
                      type="button"
                      onClick={() => setFacturasParciales((p) => [...p, emptyFactura()])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded-md cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar fila
                    </button>
                  )}
                </div>
                {facturasParciales.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-2 sm:grid-cols-8 gap-2 items-center">
                    <input
                      placeholder="Factura"
                      value={row.numero || ''}
                      onChange={(e) => updateParcial(idx, { numero: e.target.value })}
                      className="px-2 py-1.5 bg-slate-950 border border-slate-800 rounded text-xs font-mono text-white"
                    />
                    <input
                      type="number"
                      placeholder="Facturado $"
                      value={row.valor || ''}
                      onChange={(e) => updateParcial(idx, { valor: e.target.value })}
                      className="px-2 py-1.5 bg-slate-950 border border-slate-800 rounded text-xs font-mono text-white"
                    />
                    <input
                      type="number"
                      placeholder="Cajas"
                      value={row.cajas || ''}
                      onChange={(e) => updateParcial(idx, { cajas: e.target.value })}
                      className="px-2 py-1.5 bg-slate-950 border border-slate-800 rounded text-xs font-mono text-white"
                    />
                    <input
                      type="number"
                      placeholder="Peso kg"
                      value={row.peso || ''}
                      onChange={(e) => updateParcial(idx, { peso: e.target.value })}
                      className="px-2 py-1.5 bg-slate-950 border border-slate-800 rounded text-xs font-mono text-white"
                    />
                    <select
                      value={row.transportadora || ''}
                      onChange={(e) => updateParcial(idx, { transportadora: e.target.value })}
                      className="sm:col-span-2 px-2 py-1.5 bg-slate-950 border border-slate-800 rounded text-xs text-white"
                    >
                      <option value="">Operador...</option>
                      {transportadoras.map((t) => (
                        <option key={t.id} value={t.nombre}>
                          {t.nombre}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      placeholder="Flete $"
                      value={row.transporte || ''}
                      onChange={(e) => updateParcial(idx, { transporte: e.target.value })}
                      className="px-2 py-1.5 bg-slate-950 border border-slate-800 rounded text-xs font-mono text-emerald-300"
                    />
                    <button
                      type="button"
                      onClick={() => setFacturasParciales((p) => p.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer justify-self-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Transport */}
          <div className="border-t border-slate-800 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-3">
              Operación de Transporte
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-400 mb-1">Operador Logístico</label>
                <select
                  value={transportadora}
                  onChange={(e) => handleTransportadoraChange(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
                >
                  <option value="">-- Seleccionar Operador --</option>
                  {transportadoras.map((t) => (
                    <option key={t.id} value={t.nombre}>
                      {t.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Placa</label>
                <input
                  value={placaVehiculo}
                  onChange={(e) => setPlacaVehiculo(e.target.value.toUpperCase())}
                  placeholder="ABC-123"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">Conductor</label>
                <input
                  value={conductor}
                  onChange={(e) => setConductor(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Celular Conductor</label>
                <input
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white"
                />
              </div>
            </div>
          </div>

          {/* Schedule & Notes */}
          <div className="border-t border-slate-800 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3">
              Programación y Fechas
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Fecha / Hora Salida</label>
                <input
                  value={horaSalida}
                  onChange={(e) => setHoraSalida(e.target.value)}
                  placeholder="08:00 AM"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Fecha Entrega</label>
                <input
                  type="date"
                  value={fechaEntrega}
                  onChange={(e) => setFechaEntrega(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Hora Cita</label>
                <input
                  value={horaLlegada}
                  onChange={(e) => setHoraLlegada(e.target.value)}
                  placeholder="14:00"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Fecha Factura</label>
                <input
                  type="date"
                  value={fechaFactura}
                  onChange={(e) => setFechaFactura(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Observaciones</label>
              <textarea
                rows={2}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {id && initialPedido?.id && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestAnular(initialPedido as Pedido);
                }}
                className="px-3 py-2 text-xs font-semibold text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Anular con PIN
              </button>
            )}
            {id && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="px-3 py-2 text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                Guardar como Nuevo Parcial
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="px-5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 rounded-lg flex items-center gap-2 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Guardar Operación
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

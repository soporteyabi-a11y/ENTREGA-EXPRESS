import React, { useEffect, useState } from 'react';
import { X, Truck, Loader2, MessageSquare } from 'lucide-react';
import { useLogistics } from '../../context/LogisticsContext';
import type { Pedido } from '../../types/logistics';
import {
  num,
  fmt,
  calcularFleteFredy,
  esOperadorFredy,
} from '../../lib/utils';

interface ConsolidadoModalProps {
  open: boolean;
  selectedOrders: Pedido[];
  onClose: () => void;
  onSuccess: () => void;
}

interface RowDraft {
  id: string;
  factura: string;
  cajas: string;
  peso: string;
  venta: string;
  fecha: string;
}

export const ConsolidadoModal: React.FC<ConsolidadoModalProps> = ({
  open,
  selectedOrders,
  onClose,
  onSuccess,
}) => {
  const { transportadoras, clientes, savePedido, notify } = useLogistics();
  const [rows, setRows] = useState<Record<string, RowDraft>>({});
  const [operador, setOperador] = useState('');
  const [estado, setEstado] = useState('Despachado');
  const [fleteTotal, setFleteTotal] = useState('');
  const [conductor, setConductor] = useState('');
  const [placa, setPlaca] = useState('');
  const [celular, setCelular] = useState('');
  const [horaSalida, setHoraSalida] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!open || selectedOrders.length === 0) return;
    const hoy = new Date().toISOString().split('T')[0];
    const draftMap: Record<string, RowDraft> = {};
    selectedOrders.forEach((d) => {
      draftMap[d.id] = {
        id: d.id,
        factura: d.factura || '',
        cajas: String(num(d.cajas)),
        peso: String(num(d.peso)),
        venta: String(num(d.subtotal)),
        fecha: d.fechaFactura || d.fecha || hoy,
      };
    });
    setRows(draftMap);
    const ref = selectedOrders[0];
    setConductor(ref.conductor || '');
    setPlaca(ref.placaVehiculo || '');
    setCelular(ref.telefono || '');
    setHoraSalida(ref.horaSalida || '');
    setOperador(ref.transportadora || '');
    setFleteTotal('');
  }, [open, selectedOrders]);

  const isFredy = esOperadorFredy(operador);

  useEffect(() => {
    if (!isFredy) return;
    let total = 0;
    selectedOrders.forEach((d) => {
      const r = rows[d.id];
      const vInd = num(r?.venta ?? d.subtotal);
      const cInd = num(r?.cajas ?? d.cajas);
      total += calcularFleteFredy(vInd, cInd);
    });
    setFleteTotal(String(Math.round(total)));
  }, [isFredy, rows, selectedOrders]);

  if (!open) return null;

  const totalVenta = selectedOrders.reduce(
    (sum, d) => sum + num(rows[d.id]?.venta ?? d.subtotal),
    0
  );

  const handleProcess = async () => {
    if (!operador) {
      notify('Seleccione un operador logístico', 'warning');
      return;
    }
    const fleteNum = num(fleteTotal);
    if (fleteNum <= 0) {
      notify('Ingrese el costo total del flete', 'warning');
      return;
    }
    if (!isFredy && totalVenta <= 0) {
      notify('El valor total de venta es 0. No se puede prorratear.', 'warning');
      return;
    }

    setProcessing(true);
    try {
      for (const d of selectedOrders) {
        const r = rows[d.id];
        const vInd = num(r?.venta ?? d.subtotal);
        const cInd = num(r?.cajas ?? d.cajas);
        const pInd = num(r?.peso ?? d.peso);
        let fInd = 0;
        let obsExtra = '';
        if (isFredy) {
          fInd = calcularFleteFredy(vInd, cInd);
          const pct = vInd > 0 ? (fInd / vInd) * 100 : 0;
          obsExtra = `\n[Lote Consolidado: CÁLCULO AUTOMÁTICO FREDY (${pct.toFixed(2)}%)]`;
        } else {
          fInd = (vInd / totalVenta) * fleteNum;
          const pct = vInd > 0 ? (fInd / vInd) * 100 : 0;
          obsExtra = `\n[Lote Consolidado: Flete prorrateado de $${fmt(fleteNum)} (${pct.toFixed(2)}%)]`;
        }

        await savePedido(d.id, {
          estado,
          transportadora: operador,
          transporte: fmt(fInd),
          precioR1: fmt(fInd),
          factura: r?.factura || d.factura || '',
          cajas: cInd,
          peso: fmt(pInd),
          subtotal: fmt(vInd),
          facturado: vInd,
          cajasFact: cInd,
          pesoFact: pInd,
          fecha: r?.fecha || d.fecha,
          fechaFactura: r?.fecha || d.fechaFactura,
          conductor,
          placaVehiculo: placa.toUpperCase(),
          telefono: celular,
          horaSalida,
          observaciones: (d.observaciones || '') + obsExtra,
        });
      }

      notify(`Consolidado de ${selectedOrders.length} pedidos procesado`, 'success');
      onSuccess();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al procesar consolidado';
      notify(msg, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleWhatsAppCarrier = () => {
    const t = transportadoras.find((x) => x.nombre === operador);
    const phone = (t?.telefono || '').replace(/\D/g, '');
    if (!phone) {
      notify('El operador seleccionado no tiene teléfono registrado', 'warning');
      return;
    }
    const msg = `*CENTRAL LOGÍSTICA - NUEVO LOTE*\n\nHola ${operador}, se le ha asignado un lote consolidado con ${selectedOrders.length} pedidos.\n\n*Destino:* ${selectedOrders[0]?.ciudad || 'N/A'}\n*Valor Flete:* $${fmt(num(fleteTotal))}\n\nPor favor confirmar recolección.`;
    window.open(`https://wa.me/57${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[92vh] bg-slate-900 border border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-white font-display">
              Gestión de Despacho Consolidado ({selectedOrders.length} pedidos)
            </h3>
            <p className="text-xs text-slate-400">
              Prorrateo proporcional por valor o cálculo automático para Fredy Hernández
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-950/60">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-400 mb-1">Operador Logístico *</label>
              <select
                value={operador}
                onChange={(e) => setOperador(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
              >
                <option value="">-- Seleccione Operador --</option>
                {transportadoras.map((t) => (
                  <option key={t.id} value={t.nombre}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Flete Total ($) {isFredy && '(Auto Fredy)'}
              </label>
              <input
                type="number"
                value={fleteTotal}
                readOnly={isFredy}
                onChange={(e) => setFleteTotal(e.target.value)}
                className={`w-full px-3 py-2 bg-slate-900 border rounded-lg font-mono text-sm font-bold ${
                  isFredy ? 'border-emerald-500/50 text-emerald-400' : 'border-amber-500/50 text-white'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Estado Final</label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
              >
                <option value="Despachado">Despachado</option>
                <option value="En Tránsito">En Tránsito</option>
                <option value="Entregado">Entregado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Conductor</label>
              <input
                value={conductor}
                onChange={(e) => setConductor(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Placa</label>
              <input
                value={placa}
                onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Celular</label>
              <input
                value={celular}
                onChange={(e) => setCelular(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg font-mono text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Hora Salida</label>
              <input
                value={horaSalida}
                onChange={(e) => setHoraSalida(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-white"
              />
            </div>
          </div>

          <div className="border border-slate-800 rounded-xl overflow-x-auto bg-slate-900">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-3 py-2.5">PV / Cliente</th>
                  <th className="px-3 py-2.5">Factura</th>
                  <th className="px-3 py-2.5">Cajas</th>
                  <th className="px-3 py-2.5">Peso (kg)</th>
                  <th className="px-3 py-2.5">Venta ($)</th>
                  <th className="px-3 py-2.5">Fecha</th>
                  <th className="px-3 py-2.5 text-right">Flete Est.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {selectedOrders.map((d) => {
                  const r = rows[d.id];
                  const vInd = num(r?.venta ?? d.subtotal);
                  const cInd = num(r?.cajas ?? d.cajas);
                  const estFlete = isFredy
                    ? calcularFleteFredy(vInd, cInd)
                    : totalVenta > 0
                    ? (vInd / totalVenta) * num(fleteTotal)
                    : 0;
                  const cliHasPhone = clientes.some(
                    (c) => c.nombre === d.cliente && c.celular
                  );
                  return (
                    <tr key={d.id}>
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-semibold text-cyan-400">
                          PV {d.pv || d.solicitudNo}
                        </div>
                        <div className="text-slate-300 truncate max-w-[200px]">
                          {d.cliente} {cliHasPhone ? '' : '(Sin cel)'}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          value={r?.factura || ''}
                          onChange={(e) =>
                            setRows((prev) => ({
                              ...prev,
                              [d.id]: { ...prev[d.id], factura: e.target.value },
                            }))
                          }
                          className="w-24 px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-white"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          value={r?.cajas || ''}
                          onChange={(e) =>
                            setRows((prev) => ({
                              ...prev,
                              [d.id]: { ...prev[d.id], cajas: e.target.value },
                            }))
                          }
                          className="w-20 px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-white"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          value={r?.peso || ''}
                          onChange={(e) =>
                            setRows((prev) => ({
                              ...prev,
                              [d.id]: { ...prev[d.id], peso: e.target.value },
                            }))
                          }
                          className="w-24 px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-white"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          value={r?.venta || ''}
                          onChange={(e) =>
                            setRows((prev) => ({
                              ...prev,
                              [d.id]: { ...prev[d.id], venta: e.target.value },
                            }))
                          }
                          className="w-28 px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-emerald-300"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="date"
                          value={r?.fecha || ''}
                          onChange={(e) =>
                            setRows((prev) => ({
                              ...prev,
                              [d.id]: { ...prev[d.id], fecha: e.target.value },
                            }))
                          }
                          className="px-2 py-1 bg-slate-950 border border-slate-800 rounded text-white"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-amber-300 tabular-nums">
                        ${fmt(estFlete)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleWhatsAppCarrier}
            className="px-3.5 py-2 text-xs font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Notificar Operador WhatsApp
          </button>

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
              disabled={processing}
              onClick={handleProcess}
              className="px-5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg flex items-center gap-2 cursor-pointer"
            >
              {processing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Truck className="w-3.5 h-3.5" />}
              Procesar Consolidado
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

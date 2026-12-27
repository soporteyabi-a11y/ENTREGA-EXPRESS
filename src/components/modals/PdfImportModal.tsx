import React, { useState, useRef } from 'react';
import { FileUp, X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { parseOrderPdfFile } from '../../lib/pdfParser';
import { useLogistics } from '../../context/LogisticsContext';
import type { ParsedPDFData, Pedido } from '../../types/logistics';
import {
  fmt,
  fmtCOP,
  num,
  getMesNombreDesdeFecha,
  getNextSolicitudNo,
  calcularFleteFredy,
  esOperadorFredy,
} from '../../lib/utils';

interface PdfImportModalProps {
  open: boolean;
  onClose: () => void;
  onFillEditor: (prefill: Partial<Pedido>) => void;
}

export const PdfImportModal: React.FC<PdfImportModalProps> = ({
  open,
  onClose,
  onFillEditor,
}) => {
  const { pedidos, transportadoras, savePedido, notify } = useLogistics();
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [parsed, setParsed] = useState<ParsedPDFData | null>(null);
  const [operador, setOperador] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFile = async (file: File) => {
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      notify('Por favor seleccione un archivo PDF válido', 'warning');
      return;
    }
    setLoading(true);
    try {
      const data = await parseOrderPdfFile(file);
      setParsed(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error leyendo el PDF';
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const duplicatePV = parsed?.pv
    ? pedidos.find((p) => String(p.pv || '').trim() === parsed.pv.trim() && p.estado !== 'Anulado')
    : undefined;

  const buildPrefill = (): Partial<Pedido> => {
    if (!parsed) return {};
    const hoy = new Date().toISOString().split('T')[0];
    const subtotalNum = num(parsed.subtotal);
    const cajasNum = num(parsed.cajas);
    const fleteAuto = esOperadorFredy(operador)
      ? calcularFleteFredy(subtotalNum, cajasNum)
      : 0;
    return {
      solicitudNo: getNextSolicitudNo(pedidos),
      fecha: hoy,
      mes: getMesNombreDesdeFecha(hoy),
      pv: parsed.pv,
      oc: parsed.oc,
      cliente: parsed.cliente,
      origen: 'ACOPI-YUMBO',
      ciudad: parsed.ciudad,
      cajas: parsed.cajas,
      peso: parsed.peso,
      subtotal: fmt(subtotalNum),
      transportadora: operador,
      transporte: fleteAuto > 0 ? fmt(fleteAuto) : '',
      precioR1: fleteAuto > 0 ? String(fleteAuto) : '',
      facturaProv: esOperadorFredy(operador) ? 'N/A' : '',
      estado: 'Pendiente',
    };
  };

  const handleFillForm = () => {
    onFillEditor(buildPrefill());
    setParsed(null);
    setOperador('');
    onClose();
  };

  const handleGenerateDirect = async () => {
    if (!parsed) return;
    if (!parsed.cliente.trim()) {
      notify('El campo Cliente es obligatorio', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = buildPrefill();
      await savePedido(null, payload);
      notify(`Orden ${payload.solicitudNo} (PV ${payload.pv || 'S/N'}) registrada`, 'success');
      setParsed(null);
      setOperador('');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar orden';
      notify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-white">Carga Automática de Pedido (PDF)</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Extrae PV, OC, Cliente, Ciudad, Cajas, Peso y Subtotal desde el PDF de venta
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFile(file);
            }}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-7 text-center cursor-pointer transition-colors ${
              dragging
                ? 'border-cyan-400 bg-cyan-500/10'
                : 'border-slate-700 bg-slate-950/60 hover:border-slate-600'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
                e.target.value = '';
              }}
            />
            {loading ? (
              <div className="flex flex-col items-center gap-2 text-cyan-400">
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-sm font-medium">Analizando documento PDF...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-300">
                <FileUp className="w-8 h-8 text-cyan-400" />
                <p className="text-sm">
                  Arrastra el PDF del <strong className="text-white">Pedido de Venta</strong> o haz clic para seleccionar
                </p>
              </div>
            )}
          </div>

          {parsed && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Datos Detectados (Editables antes de guardar)</span>
                </div>
                {duplicatePV && (
                  <div className="flex items-center gap-1.5 text-amber-400 text-xs font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>PV {parsed.pv} ya existe</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">PV</label>
                  <input
                    value={parsed.pv}
                    onChange={(e) => setParsed({ ...parsed, pv: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">OC (Referencia)</label>
                  <input
                    value={parsed.oc}
                    onChange={(e) => setParsed({ ...parsed, oc: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-white font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-slate-400 mb-1">Cliente</label>
                  <input
                    value={parsed.cliente}
                    onChange={(e) => setParsed({ ...parsed, cliente: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Ciudad / Destino</label>
                  <input
                    value={parsed.ciudad}
                    onChange={(e) => setParsed({ ...parsed, ciudad: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Subtotal Venta ({fmtCOP(parsed.subtotal)})</label>
                  <input
                    value={parsed.subtotal}
                    onChange={(e) => setParsed({ ...parsed, subtotal: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-emerald-400 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Cajas</label>
                  <input
                    value={parsed.cajas}
                    onChange={(e) => setParsed({ ...parsed, cajas: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Peso (kg)</label>
                  <input
                    value={parsed.peso}
                    onChange={(e) => setParsed({ ...parsed, peso: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Operador Logístico (Opcional para generación rápida)
                </label>
                <select
                  value={operador}
                  onChange={(e) => setOperador(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                >
                  <option value="">-- Seleccionar Operador --</option>
                  {transportadoras.map((t) => (
                    <option key={t.id} value={t.nombre}>
                      {t.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleFillForm}
                  className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  Abrir en Editor Completo
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleGenerateDirect}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Generar Orden Directa
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

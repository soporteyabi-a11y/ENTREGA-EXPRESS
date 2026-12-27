import React, { useState } from 'react';
import { ShieldAlert, X, Loader2 } from 'lucide-react';
import { useLogistics } from '../../context/LogisticsContext';
import type { Pedido } from '../../types/logistics';

interface AnulacionPinModalProps {
  pedido: Pedido | null;
  onClose: () => void;
}

export const AnulacionPinModal: React.FC<AnulacionPinModalProps> = ({ pedido, onClose }) => {
  const { verificarPinYAnular, notify } = useLogistics();
  const [pin, setPin] = useState('');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!pedido) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (pin.trim().length !== 4) {
      setError('Ingrese un PIN de autorización de 4 dígitos.');
      return;
    }
    if (!motivo.trim()) {
      setError('El motivo de anulación es obligatorio.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await verificarPinYAnular(pedido.id, pin.trim(), motivo.trim());
      if (!res.ok) {
        setError(res.error || 'PIN incorrecto.');
        setPin('');
      } else {
        notify(`Pedido ${pedido.pv || pedido.solicitudNo} anulado por ${res.responsable}`, 'warning');
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al validar PIN';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-rose-500/30 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 text-rose-400">
            <ShieldAlert className="w-5 h-5" />
            <h3 className="text-base font-semibold text-white">Auditoría de Anulación</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-5 space-y-4">
          <div className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-3">
            PV <span className="font-mono font-semibold text-white">{pedido.pv || pedido.solicitudNo}</span> ·{' '}
            <span className="text-slate-400">{pedido.cliente}</span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              PIN de Autorización (4 dígitos)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              autoFocus
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-center font-mono text-lg tracking-[0.5em] text-white focus:outline-none focus:border-rose-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Motivo de la Anulación
            </label>
            <textarea
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Describa el motivo de la anulación..."
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-rose-500"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg flex items-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Anular Registro
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

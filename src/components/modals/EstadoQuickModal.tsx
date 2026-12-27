import React from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { useLogistics } from '../../context/LogisticsContext';
import type { EstadoPedido, Pedido } from '../../types/logistics';

const ESTADOS: { value: EstadoPedido; dot: string }[] = [
  { value: 'Pendiente', dot: 'bg-amber-400' },
  { value: 'En Cargue', dot: 'bg-orange-400' },
  { value: 'En Tránsito', dot: 'bg-blue-400' },
  { value: 'En Sitio / Bodega', dot: 'bg-slate-200' },
  { value: 'Despachado', dot: 'bg-cyan-400' },
  { value: 'Entregado', dot: 'bg-emerald-400' },
  { value: 'Finalizado', dot: 'bg-violet-400' },
];

interface EstadoQuickModalProps {
  pedido: Pedido | null;
  onClose: () => void;
  onRequestAnular: (p: Pedido) => void;
}

export const EstadoQuickModal: React.FC<EstadoQuickModalProps> = ({
  pedido,
  onClose,
  onRequestAnular,
}) => {
  const { updateEstadoPedido, clientes, notify } = useLogistics();

  if (!pedido) return null;

  const hasClientPhone = clientes.some(
    (c) => c.nombre?.trim().toUpperCase() === pedido.cliente?.trim().toUpperCase() && c.celular
  );

  const handleSelect = async (estado: EstadoPedido) => {
    try {
      await updateEstadoPedido(pedido.id, estado);
      notify(`Estado actualizado a ${estado}`, 'success');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar estado';
      notify(msg, 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-white">Cambiar Estado</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              PV {pedido.pv || pedido.solicitudNo} · {pedido.cliente}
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

        <div className="p-4 space-y-2">
          {!hasClientPhone && !pedido.telefono && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs mb-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Sin contacto telefónico registrado para notificaciones</span>
            </div>
          )}

          {ESTADOS.map((item) => {
            const active = pedido.estado === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => handleSelect(item.value)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-800 border-cyan-500/50 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                <span className="uppercase tracking-wide">{item.value}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestAnular(pedido);
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold transition-colors cursor-pointer mt-2"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="uppercase tracking-wide">Anulado (Requiere PIN)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

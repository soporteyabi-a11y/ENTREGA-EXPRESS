import React from 'react';

const STATUS_STYLE: Record<string, string> = {
  Pendiente: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'En Cargue': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  'En Tránsito': 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  'En Sitio / Bodega': 'bg-slate-200/15 text-slate-100 border-slate-400/30',
  Despachado: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Entregado: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Finalizado: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  Anulado: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

interface StatusBadgeProps {
  estado?: string;
  onClick?: () => void;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ estado = 'Pendiente', onClick }) => {
  const cls = STATUS_STYLE[estado] || 'bg-slate-800 text-slate-300 border-slate-700';
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Cambiar estado"
        className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer hover:brightness-125 transition-all ${cls}`}
      >
        {estado}
      </button>
    );
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border whitespace-nowrap shrink-0 ${cls}`}>
      {estado}
    </span>
  );
};

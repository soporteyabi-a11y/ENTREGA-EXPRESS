import React, { useMemo } from 'react';
import { MapPin, Truck } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import { StatusBadge } from '../components/StatusBadge';

interface SeguimientoViewProps {
  onTrackOnMap: (id: string) => void;
}

export const SeguimientoView: React.FC<SeguimientoViewProps> = ({ onTrackOnMap }) => {
  const { pedidos } = useLogistics();

  const enRuta = useMemo(
    () =>
      pedidos.filter((d) =>
        ['En Tránsito', 'En Cargue', 'En Sitio / Bodega', 'Despachado'].includes(d.estado || '')
      ),
    [pedidos]
  );

  const totalCajasRuta = useMemo(
    () =>
      enRuta.reduce((sum, d) => sum + (parseFloat(String(d.cajas || 0).replace(/,/g, '')) || 0), 0),
    [enRuta]
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white font-display">Seguimiento en Ruta</h1>
        <p className="text-xs text-slate-400">
          Monitoreo activo de despachos en tránsito, cargue o en bodega destino
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Despachos en Ruta / Gestión</span>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {enRuta.length}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Volumen en Tránsito</span>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {totalCajasRuta.toLocaleString('es-CO')} cajas
          </div>
        </div>
      </div>

      {enRuta.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center text-slate-400">
          <Truck className="w-8 h-8 mx-auto mb-2 text-slate-600" />
          <p className="text-sm font-medium text-slate-300">
            No hay despachos activos en tránsito en este momento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {enRuta.map((d) => {
            const pct =
              d.estado === 'En Sitio / Bodega'
                ? 90
                : d.estado === 'En Tránsito'
                ? 65
                : d.estado === 'Despachado'
                ? 45
                : 20;
            return (
              <div
                key={d.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-sm font-bold text-cyan-400">
                      {d.solicitudNo || `SOL-${d.pv}`} · PV {d.pv || 'N/A'}
                    </div>
                    <h3 className="text-sm font-semibold text-white mt-0.5">{d.cliente}</h3>
                    <p className="text-xs text-slate-400">Destino: {d.ciudad || 'Colombia'}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge estado={d.estado} />
                    <button
                      type="button"
                      onClick={() => onTrackOnMap(d.id)}
                      className="px-2.5 py-1 text-xs font-medium text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-md flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Consultar Ruta
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-800 text-xs">
                  <div>
                    <div className="text-slate-500">Vehículo / Placa</div>
                    <div className="font-mono font-semibold text-slate-200 mt-0.5">
                      {d.placaVehiculo || 'N/A'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Conductor</div>
                    <div className="font-semibold text-slate-200 mt-0.5 truncate">
                      {d.conductor || 'N/A'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Salida</div>
                    <div className="font-mono font-semibold text-slate-200 mt-0.5">
                      {d.horaSalida || 'N/A'}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full"
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 mt-1.5 font-mono">
                    <span>Despachado</span>
                    <span>En Camino</span>
                    <span>Entrega: {d.fechaEntrega || 'Pendiente'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

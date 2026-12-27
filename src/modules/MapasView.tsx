import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Search, X, Phone, Navigation } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Pedido } from '../types/logistics';
import { calcularDistanciaKm, resolverCoordenadas } from '../lib/utils';

interface MapasViewProps {
  selectedPedidoId: string | null;
  onSelectPedidoId: (id: string | null) => void;
}

export const MapasView: React.FC<MapasViewProps> = ({
  selectedPedidoId,
  onSelectPedidoId,
}) => {
  const { pedidos } = useLogistics();
  const [search, setSearch] = useState('');
  const [showHud, setShowHud] = useState(true);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const activeRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pedidos.filter((d) => {
      if (d.estado === 'Anulado') return false;
      if (!q) return true;
      return [d.placaVehiculo, d.conductor, d.ciudad, d.cliente, d.solicitudNo, d.pv]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [pedidos, search]);

  const selectedPedido: Pedido | undefined = useMemo(
    () => pedidos.find((p) => p.id === selectedPedidoId),
    [pedidos, selectedPedidoId]
  );

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      attributionControl: false,
    }).setView([4.5709, -74.2973], 6);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Plot selected route
  const routeStats = useMemo(() => {
    if (!selectedPedido) return null;
    const coordsOrigin = resolverCoordenadas(selectedPedido.ciudad_origen || selectedPedido.origen || 'YUMBO');
    const coordsDest = resolverCoordenadas(selectedPedido.ciudad || 'BOGOTA');
    const distDirecta = calcularDistanciaKm(
      coordsOrigin[0],
      coordsOrigin[1],
      coordsDest[0],
      coordsDest[1]
    );
    const distCarretera = Math.round(distDirecta * 1.28);
    const tiempoHoras = distCarretera / 45;
    const horas = Math.floor(tiempoHoras);
    const minutos = Math.round((tiempoHoras - horas) * 60);

    let etaFechaText = selectedPedido.fechaEntrega || 'Estimada';
    if (selectedPedido.horaSalida && selectedPedido.fecha) {
      const partsFecha = selectedPedido.fecha.split('-');
      const partsHora = selectedPedido.horaSalida.split(':');
      if (partsFecha.length === 3 && partsHora.length >= 2) {
        const start = new Date(
          Number(partsFecha[0]),
          Number(partsFecha[1]) - 1,
          Number(partsFecha[2]),
          Number(partsHora[0]),
          Number(partsHora[1])
        );
        if (!isNaN(start.getTime())) {
          const eta = new Date(start.getTime() + tiempoHoras * 3600 * 1000);
          const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
          etaFechaText = `${eta.getDate()} ${meses[eta.getMonth()]} ${String(
            eta.getHours()
          ).padStart(2, '0')}:${String(eta.getMinutes()).padStart(2, '0')}`;
        }
      }
    }

    return { coordsOrigin, coordsDest, distCarretera, horas, minutos, etaFechaText };
  }, [selectedPedido]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();
    if (!selectedPedido || !routeStats) return;

    const originIcon = L.divIcon({
      className: '',
      html: `<div style="width:14px;height:14px;background:#10b981;border:2px solid white;border-radius:50%;box-shadow:0 0 10px #10b981;"></div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });
    const destIcon = L.divIcon({
      className: '',
      html: `<div style="width:14px;height:14px;background:#ef4444;border:2px solid white;border-radius:50%;box-shadow:0 0 10px #ef4444;"></div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });

    L.marker(routeStats.coordsOrigin, { icon: originIcon })
      .addTo(group)
      .bindPopup(
        `<strong>Origen de Despacho</strong><br>${selectedPedido.ciudad_origen || selectedPedido.origen || 'Acopi, Yumbo'}`
      );
    L.marker(routeStats.coordsDest, { icon: destIcon })
      .addTo(group)
      .bindPopup(
        `<strong>Punto de Entrega</strong><br>${selectedPedido.cliente}<br>${selectedPedido.ciudad || 'Colombia'}`
      );

    L.polyline([routeStats.coordsOrigin, routeStats.coordsDest], {
      color: '#06b6d4',
      weight: 3.5,
      dashArray: '8, 8',
      opacity: 0.9,
    }).addTo(group);

    map.fitBounds(L.latLngBounds([routeStats.coordsOrigin, routeStats.coordsDest]), {
      padding: [60, 60],
    });
    setShowHud(true);
  }, [selectedPedido, routeStats]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white font-display">
          Visualización de Rutas y Zonas (Mapas Pro)
        </h1>
        <p className="text-xs text-slate-400">
          Cálculo de distancia vial estimada en Colombia (+28% factor carretera) y ETA a 45 km/h
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 h-[600px]">
        {/* Map container */}
        <div className="relative h-full rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
          <div ref={mapContainerRef} className="w-full h-full" />

          {selectedPedido && routeStats && showHud && (
            <div className="absolute bottom-4 left-4 z-[1000] w-80 max-w-[calc(100%-2rem)] bg-slate-950/90 backdrop-blur-md border border-cyan-500/30 rounded-xl p-4 shadow-2xl space-y-3">
              <div className="flex items-start justify-between border-b border-slate-800 pb-2.5">
                <div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {selectedPedido.solicitudNo || `SOL-${selectedPedido.pv}`}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {selectedPedido.cliente}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHud(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {selectedPedido.conductor || 'Conductor no definido'}
                  </div>
                  <div className="text-slate-400 font-mono">
                    Placa: <strong className="text-amber-400">{selectedPedido.placaVehiculo || 'N/A'}</strong>
                  </div>
                </div>
                {selectedPedido.telefono && (
                  <a
                    href={`https://wa.me/57${selectedPedido.telefono.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                  >
                    <Phone className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-400">Distancia Vial</div>
                  <div className="text-lg font-bold font-mono text-white">
                    {routeStats.distCarretera} km
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-slate-400">Tiempo Estimado</div>
                  <div className="text-lg font-bold font-mono text-emerald-400">
                    {routeStats.horas}h {routeStats.minutos}m
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 flex justify-between border-t border-slate-800 pt-2 font-mono">
                <span>{selectedPedido.origen || 'Acopi, Yumbo'}</span>
                <span className="text-emerald-400">ETA: {routeStats.etaFechaText}</span>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar List */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col h-full overflow-hidden">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-3">
            <Navigation className="w-4 h-4" />
            <span>Rutas Activas ({activeRoutes.length})</span>
          </div>

          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar placa, conductor o ciudad..."
              className="w-full pl-8 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {activeRoutes.length === 0 ? (
              <div className="text-center text-xs text-slate-500 py-8">
                No se encontraron vehículos o pedidos.
              </div>
            ) : (
              activeRoutes.slice(0, 60).map((d) => {
                const isSel = selectedPedidoId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectPedidoId(d.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-cyan-500/15 border-cyan-500/50'
                        : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-cyan-400">
                        {d.solicitudNo || `PV ${d.pv}`}
                      </span>
                      <span className="font-mono text-[11px] text-amber-400">
                        {d.placaVehiculo || 'Sin placa'}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white truncate mt-1">
                      {d.cliente}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {d.ciudad || 'Colombia'} · {d.estado}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

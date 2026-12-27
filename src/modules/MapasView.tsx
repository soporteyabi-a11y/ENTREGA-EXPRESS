import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Search, X, Phone, Navigation, Route, AlertTriangle, Fuel } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Pedido } from '../types/logistics';
import { calcularDistanciaKm, fmt, num, resolverCoordenadas, getFleteEfectivo } from '../lib/utils';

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
  const [multiMode, setMultiMode] = useState(false);
  const [multiIds, setMultiIds] = useState<string[]>([]);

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

  // Single route stats + cost breakdown
  const routeStats = useMemo(() => {
    if (!selectedPedido) return null;
    const coordsOrigin = resolverCoordenadas(
      selectedPedido.ciudad_origen || selectedPedido.origen || 'YUMBO'
    );
    const coordsDest = resolverCoordenadas(selectedPedido.ciudad || 'BOGOTA');
    const distDirecta = calcularDistanciaKm(
      coordsOrigin[0],
      coordsOrigin[1],
      coordsDest[0],
      coordsDest[1]
    );
    const distCarretera = Math.max(12, Math.round(distDirecta * 1.28));
    const tiempoHoras = distCarretera / 45;
    const horas = Math.floor(tiempoHoras);
    const minutos = Math.round((tiempoHoras - horas) * 60);

    const fleteReal = getFleteEfectivo(selectedPedido);
    const costoKm = distCarretera > 0 && fleteReal > 0 ? Math.round(fleteReal / distCarretera) : 0;
    const combustibleEst = Math.round((distCarretera / 9.5) * 10200);
    const peajesEst = Math.round((distCarretera / 85) * 18500);
    const desvioAlerta =
      selectedPedido.estado === 'En Tránsito' &&
      selectedPedido.fechaEntrega &&
      new Date(selectedPedido.fechaEntrega).getTime() < Date.now() - 86400000;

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

    return {
      coordsOrigin,
      coordsDest,
      distCarretera,
      horas,
      minutos,
      etaFechaText,
      costoKm,
      combustibleEst,
      peajesEst,
      desvioAlerta,
    };
  }, [selectedPedido]);

  // Multi-stop nearest-neighbor route optimizer
  const optimizedMulti = useMemo(() => {
    if (!multiMode || multiIds.length === 0) return null;
    const pool = multiIds
      .map((id) => pedidos.find((p) => p.id === id))
      .filter((p): p is Pedido => Boolean(p));
    if (pool.length === 0) return null;

    const origin = resolverCoordenadas('ACOPI-YUMBO');
    const remaining = [...pool];
    const sequence: { pedido: Pedido; coords: [number, number]; legKm: number }[] = [];
    let current = origin;
    let totalKm = 0;

    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestDist = Infinity;
      remaining.forEach((p, idx) => {
        const c = resolverCoordenadas(p.ciudad || 'BOGOTA');
        const d = calcularDistanciaKm(current[0], current[1], c[0], c[1]) * 1.28;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      const chosen = remaining.splice(bestIdx, 1)[0];
      const chosenCoords = resolverCoordenadas(chosen.ciudad || 'BOGOTA');
      const legKm = Math.round(bestDist);
      totalKm += legKm;
      sequence.push({ pedido: chosen, coords: chosenCoords, legKm });
      current = chosenCoords;
    }

    const totalHoras = totalKm / 45;
    const costoComb = Math.round((totalKm / 9.5) * 10200);
    const totalFlete = sequence.reduce((s, x) => s + getFleteEfectivo(x.pedido), 0);

    return { origin, sequence, totalKm, totalHoras, costoComb, totalFlete };
  }, [multiMode, multiIds, pedidos]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    if (multiMode && optimizedMulti) {
      const points: [number, number][] = [optimizedMulti.origin];
      const originIcon = L.divIcon({
        className: '',
        html: `<div style="width:16px;height:16px;background:#10b981;border:2px solid white;border-radius:50%;"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      L.marker(optimizedMulti.origin, { icon: originIcon })
        .addTo(group)
        .bindPopup('<strong>CEDIS Acopi-Yumbo</strong>');

      optimizedMulti.sequence.forEach((stop, i) => {
        points.push(stop.coords);
        const stopIcon = L.divIcon({
          className: '',
          html: `<div style="width:22px;height:22px;background:#06b6d4;color:#020617;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid white;border-radius:50%;">${i + 1}</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        L.marker(stop.coords, { icon: stopIcon })
          .addTo(group)
          .bindPopup(
            `<strong>Parada #${i + 1} (${stop.legKm} km)</strong><br>${stop.pedido.cliente}<br>${stop.pedido.ciudad}`
          );
      });

      L.polyline(points, { color: '#22d3ee', weight: 3.5, opacity: 0.9 }).addTo(group);
      map.fitBounds(L.latLngBounds(points), { padding: [55, 55] });
      return;
    }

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
  }, [multiMode, optimizedMulti, selectedPedido, routeStats]);

  const toggleMulti = (id: string) => {
    setMultiIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 6 ? [...prev, id] : prev
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">
            Gestión Inteligente de Rutas (Mapas Pro)
          </h1>
          <p className="text-xs text-slate-400">
            Cálculo de distancia vial (+28%), costo/km, estimación de peajes/combustible y optimizador multi-parada
          </p>
        </div>

        <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs">
          <button
            type="button"
            onClick={() => setMultiMode(false)}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
              !multiMode ? 'bg-cyan-400 text-slate-950 font-semibold' : 'text-slate-300'
            }`}
          >
            Ruta Individual & GPS
          </button>
          <button
            type="button"
            onClick={() => setMultiMode(true)}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer flex items-center gap-1.5 ${
              multiMode ? 'bg-cyan-400 text-slate-950 font-semibold' : 'text-slate-300'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            Optimizador Multi-Entrega
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 h-[600px]">
        {/* Map container */}
        <div className="relative h-full rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
          <div ref={mapContainerRef} className="w-full h-full" />

          {!multiMode && selectedPedido && routeStats && showHud && (
            <div className="absolute bottom-4 left-4 z-[1000] w-80 max-w-[calc(100%-2rem)] bg-slate-950/92 backdrop-blur-md border border-cyan-500/30 rounded-xl p-4 shadow-2xl space-y-3">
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

              {routeStats.desvioAlerta && (
                <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Alerta de retraso / posible desviación de fecha compromiso</span>
                </div>
              )}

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
                  <div className="text-base font-bold font-mono text-white">
                    {routeStats.distCarretera} km
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-slate-400">Tiempo Estimado</div>
                  <div className="text-base font-bold font-mono text-emerald-400">
                    {routeStats.horas}h {routeStats.minutos}m
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Costo/km Flete</div>
                  <div className="font-mono font-semibold text-cyan-400">
                    ${fmt(routeStats.costoKm)}/km
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-slate-400">Peajes + Comb. Est.</div>
                  <div className="font-mono font-semibold text-amber-300">
                    ${fmt(routeStats.peajesEst + routeStats.combustibleEst)}
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 flex justify-between border-t border-slate-800 pt-2 font-mono">
                <span>{selectedPedido.origen || 'Acopi, Yumbo'}</span>
                <span className="text-emerald-400">ETA: {routeStats.etaFechaText}</span>
              </div>
            </div>
          )}

          {multiMode && optimizedMulti && (
            <div className="absolute bottom-4 left-4 z-[1000] w-96 max-w-[calc(100%-2rem)] bg-slate-950/92 backdrop-blur-md border border-cyan-500/30 rounded-xl p-4 shadow-2xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-bold text-white border-b border-slate-800 pb-2">
                <span>Recorrido Optimizado ({optimizedMulti.sequence.length} paradas)</span>
                <span className="font-mono text-cyan-400">{optimizedMulti.totalKm} km</span>
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {optimizedMulti.sequence.map((s, idx) => (
                  <div key={s.pedido.id} className="flex justify-between text-[11px]">
                    <span className="text-slate-200 truncate">
                      {idx + 1}. {s.pedido.ciudad} ({s.pedido.cliente})
                    </span>
                    <span className="font-mono text-slate-400 shrink-0 ml-2">+{s.legKm} km</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-800 pt-2 flex justify-between font-mono text-[11px]">
                <span className="text-amber-300 flex items-center gap-1">
                  <Fuel className="w-3 h-3" /> Comb. Est: ${fmt(optimizedMulti.costoComb)}
                </span>
                <span className="text-emerald-400">
                  ETA total: {optimizedMulti.totalHoras.toFixed(1)}h
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar List */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col h-full overflow-hidden">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-3">
            <span className="flex items-center gap-2">
              <Navigation className="w-4 h-4" />
              {multiMode ? `Seleccionar Paradas (${multiIds.length}/6)` : `Rutas Activas (${activeRoutes.length})`}
            </span>
            {multiMode && multiIds.length > 0 && (
              <button
                type="button"
                onClick={() => setMultiIds([])}
                className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
              >
                Limpiar
              </button>
            )}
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
            {activeRoutes.slice(0, 60).map((d) => {
              const isSel = multiMode ? multiIds.includes(d.id) : selectedPedidoId === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => (multiMode ? toggleMulti(d.id) : onSelectPedidoId(d.id))}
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
                  <div className="text-xs font-semibold text-white truncate mt-1">{d.cliente}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {d.ciudad || 'Colombia'} · {d.estado}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

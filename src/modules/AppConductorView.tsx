import React, { useMemo, useRef, useState } from 'react';
import {
  Truck,
  Navigation,
  CheckCircle2,
  Camera,
  PenTool,
  AlertTriangle,
  PackageCheck,
  MapPin,
  Eraser,
  X,
  Phone,
  Clock,
  FileCheck2,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import { uploadEvidenceFile } from '../lib/firebase';
import type { Pedido } from '../types/logistics';
import { StatusBadge } from '../components/StatusBadge';
import { fmt, num } from '../lib/utils';

interface AppConductorViewProps {
  onTrackOnMap: (id: string) => void;
}

function compressImageToDataUrl(file: File, maxDim = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No canvas context'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Imagen inválida'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Error leyendo archivo'));
    reader.readAsDataURL(file);
  });
}

export const AppConductorView: React.FC<AppConductorViewProps> = ({ onTrackOnMap }) => {
  const { pedidos, vehiculosFlota, savePedido, saveNovedad, notify } = useLogistics();

  const driversList = useMemo(() => {
    const set = new Set<string>();
    pedidos.forEach((p) => {
      if (p.conductor && p.conductor.trim()) set.add(p.conductor.trim());
    });
    vehiculosFlota.forEach((v) => {
      if (v.conductorHabitual && v.conductorHabitual.trim()) set.add(v.conductorHabitual.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [pedidos, vehiculosFlota]);

  const [selectedDriver, setSelectedDriver] = useState<string>('ALL');
  const [tab, setTab] = useState<'activos' | 'completados'>('activos');
  const [busyId, setBusyId] = useState<string | null>(null);

  // POD Modal state
  const [podTarget, setPodTarget] = useState<Pedido | null>(null);
  const [podReceptor, setPodReceptor] = useState('');
  const [podFoto, setPodFoto] = useState('');
  const [hasSignature, setHasSignature] = useState(false);
  const [savingPod, setSavingPod] = useState(false);

  // Signature canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  // Incident modal state
  const [incTarget, setIncTarget] = useState<Pedido | null>(null);
  const [incTipo, setIncTipo] = useState('Retraso en Ruta');
  const [incTitulo, setIncTitulo] = useState('');
  const [incDesc, setIncDesc] = useState('');
  const [savingInc, setSavingInc] = useState(false);

  const filteredTrips = useMemo(() => {
    return pedidos.filter((p) => {
      if (p.estado === 'Anulado') return false;
      if (selectedDriver !== 'ALL') {
        if ((p.conductor || '').trim().toLowerCase() !== selectedDriver.toLowerCase()) return false;
      }
      const isDone = p.entregaConfirmada || ['Entregado', 'Finalizado'].includes(p.estado || '');
      return tab === 'activos' ? !isDone : isDone;
    });
  }, [pedidos, selectedDriver, tab]);

  const stats = useMemo(() => {
    const scope = pedidos.filter((p) => {
      if (p.estado === 'Anulado') return false;
      if (selectedDriver === 'ALL') return true;
      return (p.conductor || '').trim().toLowerCase() === selectedDriver.toLowerCase();
    });
    const pendientesRecogida = scope.filter(
      (p) => !p.recogidaConfirmada && !['Entregado', 'Finalizado'].includes(p.estado || '')
    ).length;
    const enRuta = scope.filter((p) =>
      ['En Tránsito', 'Despachado', 'En Sitio / Bodega', 'En Cargue'].includes(p.estado || '')
    ).length;
    const entregados = scope.filter(
      (p) => p.entregaConfirmada || ['Entregado', 'Finalizado'].includes(p.estado || '')
    ).length;
    return { total: scope.length, pendientesRecogida, enRuta, entregados };
  }, [pedidos, selectedDriver]);

  const handleConfirmPickup = async (p: Pedido) => {
    setBusyId(p.id);
    try {
      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const nextEstado = ['Pendiente', 'En Cargue', ''].includes(p.estado || '')
        ? 'En Tránsito'
        : p.estado;
      await savePedido(p.id, {
        recogidaConfirmada: true,
        fechaRecogida: nowStr,
        estado: nextEstado,
      });
      notify(`Recogida confirmada para PV ${p.pv || p.solicitudNo}`, 'success');
    } catch {
      notify('No se pudo confirmar la recogida', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openPodModal = (p: Pedido) => {
    setPodTarget(p);
    setPodReceptor(p.podReceptor || '');
    setPodFoto(p.podFotoDataUrl || '');
    setHasSignature(Boolean(p.podFirmaDataUrl));
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const getPointerPos = (
    e: React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPointerPos(e, canvas);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
    setHasSignature(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setPodFoto(compressed);
      notify('Fotografía de mercancía adjuntada', 'success');
    } catch {
      notify('Error procesando fotografía', 'error');
    }
  };

  const dataUrlToBlob = async (dataUrl: string): Promise<Blob> => {
    const res = await fetch(dataUrl);
    return res.blob();
  };

  const handleSavePod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!podTarget) return;
    if (!podReceptor.trim()) {
      notify('Ingresa el nombre de quien recibe en destino', 'warning');
      return;
    }
    setSavingPod(true);
    try {
      let firmaVal = podTarget.podFirmaDataUrl || '';
      if (canvasRef.current && hasSignature) {
        firmaVal = canvasRef.current.toDataURL('image/png');
      }

      let fotoVal = podFoto || '';
      let usedFallback = false;
      const ts = Date.now();

      if (fotoVal.startsWith('data:image/')) {
        try {
          const blob = await dataUrlToBlob(fotoVal);
          fotoVal = await uploadEvidenceFile(`pod/${podTarget.id}/foto_${ts}.jpg`, blob);
        } catch {
          usedFallback = true;
        }
      }

      if (firmaVal.startsWith('data:image/')) {
        try {
          const blob = await dataUrlToBlob(firmaVal);
          firmaVal = await uploadEvidenceFile(`pod/${podTarget.id}/firma_${ts}.png`, blob);
        } catch {
          usedFallback = true;
        }
      }

      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
      await savePedido(podTarget.id, {
        recogidaConfirmada: true,
        fechaRecogida: podTarget.fechaRecogida || nowStr,
        entregaConfirmada: true,
        fechaPOD: nowStr,
        fechaEntrega: new Date().toISOString().slice(0, 10),
        podReceptor: podReceptor.trim(),
        podFotoDataUrl: fotoVal || undefined,
        podFirmaDataUrl: firmaVal || undefined,
        estado: 'Entregado',
        estadoPicking: 'Despachado',
      });
      notify(
        usedFallback
          ? `POD guardado en pedido PV ${podTarget.pv || podTarget.solicitudNo} (almacenamiento local de respaldo)`
          : `Entrega POD y evidencias subidas a Storage para PV ${podTarget.pv || podTarget.solicitudNo}`,
        'success'
      );
      setPodTarget(null);
    } catch {
      notify('Error guardando confirmación de entrega (POD)', 'error');
    } finally {
      setSavingPod(false);
    }
  };

  const handleSaveIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incTarget || !incTitulo.trim()) {
      notify('Ingresa el título de la novedad en ruta', 'warning');
      return;
    }
    setSavingInc(true);
    try {
      await saveNovedad(null, {
        titulo: incTitulo.trim(),
        descripcion: incDesc.trim() || `Reporte en ruta para placa ${incTarget.placaVehiculo || '-'}`,
        tipo: incTipo,
        pv: incTarget.pv || incTarget.solicitudNo || '',
        cliente: incTarget.cliente || '',
        responsable: incTarget.conductor || selectedDriver || 'Conductor',
        estado: 'Abierta',
        fecha: new Date().toISOString().slice(0, 10),
        origenModulo: 'Conductor',
        timestamp: Date.now(),
      });
      notify('Novedad enviada a Torre de Control y Operaciones', 'success');
      setIncTarget(null);
      setIncTitulo('');
      setIncDesc('');
    } catch {
      notify('No se pudo registrar la novedad', 'error');
    } finally {
      setSavingInc(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Driver Identity Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <Truck className="w-5 h-5 text-cyan-400" />
            App Conductores · Despacho & POD Móvil
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Viajes asignados, confirmación de recogida, fotografía de mercancía, firma digital y comprobante de entrega
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs text-slate-400">Perfil Conductor:</label>
          <select
            value={selectedDriver}
            onChange={(e) => setSelectedDriver(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">Todos los Conductores ({driversList.length})</option>
            {driversList.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Viajes Asignados</div>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">{stats.total}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Por Confirmar Recogida</div>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            {stats.pendientesRecogida}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">En Tránsito / Ruta</div>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {stats.enRuta}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Entregas Confirmadas (POD)</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {stats.entregados}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setTab('activos')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
            tab === 'activos'
              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
              : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
          }`}
        >
          Viajes Activos ({pedidos.filter((p) => p.estado !== 'Anulado' && !(p.entregaConfirmada || ['Entregado', 'Finalizado'].includes(p.estado || '')) && (selectedDriver === 'ALL' || (p.conductor || '').trim().toLowerCase() === selectedDriver.toLowerCase())).length})
        </button>
        <button
          type="button"
          onClick={() => setTab('completados')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
            tab === 'completados'
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
          }`}
        >
          Historial POD ({stats.entregados})
        </button>
      </div>

      {/* Trips Grid */}
      {filteredTrips.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center">
          <PackageCheck className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-300 font-medium">
            No hay viajes en esta vista para el conductor seleccionado
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Asigna conductor y placa desde el Centro Operativo o selecciona otro perfil arriba.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredTrips.slice(0, 36).map((p) => (
            <div
              key={p.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold text-cyan-400">
                      PV {p.pv || p.solicitudNo || '-'}
                      {p.placaVehiculo && (
                        <span className="ml-2 text-amber-300">· {p.placaVehiculo}</span>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-white mt-0.5">{p.cliente || 'Sin cliente'}</div>
                  </div>
                  <StatusBadge estado={p.estado} />
                </div>

                <div className="text-xs text-slate-300 space-y-1.5 bg-slate-950 border border-slate-800 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="truncate">
                      {p.origen || 'ACOPI-YUMBO'} → <strong>{p.ciudad || p.destino || 'Sin destino'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>Cajas: {num(p.cajas)}</span>
                    <span>Peso: {fmt(p.peso)} kg</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Salida: {p.horaSalida || p.horaCita || 'Por definir'}
                    </span>
                    {p.conductor && <span className="truncate max-w-[130px]">{p.conductor}</span>}
                  </div>
                  {p.telefono && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono">
                      <Phone className="w-3 h-3 text-emerald-400" />
                      {p.telefono}
                    </div>
                  )}
                </div>

                {/* Status Indicators */}
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded border ${
                      p.recogidaConfirmada
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {p.recogidaConfirmada ? `Recogido ${p.fechaRecogida || ''}` : 'Recogida pendiente'}
                  </span>
                  {p.entregaConfirmada && (
                    <span className="px-2 py-0.5 rounded border bg-cyan-500/10 border-cyan-500/30 text-cyan-300">
                      POD: {p.podReceptor || 'Firmado'}
                    </span>
                  )}
                </div>

                {tab === 'completados' && (p.podFotoDataUrl || p.podFirmaDataUrl) && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {p.podFotoDataUrl && (
                      <img
                        src={p.podFotoDataUrl}
                        alt="Evidencia mercancía"
                        className="h-20 w-full object-cover rounded-lg border border-slate-800"
                      />
                    )}
                    {p.podFirmaDataUrl && (
                      <div className="h-20 bg-white rounded-lg border border-slate-700 p-1 flex items-center justify-center">
                        <img
                          src={p.podFirmaDataUrl}
                          alt="Firma receptor"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => onTrackOnMap(p.id)}
                  className="px-2.5 py-1.5 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5 text-cyan-400" />
                  Navegar
                </button>

                {tab === 'activos' && !p.recogidaConfirmada && (
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleConfirmPickup(p)}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    Confirmar Recogida
                  </button>
                )}

                {tab === 'activos' && (
                  <button
                    type="button"
                    onClick={() => openPodModal(p)}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    Entregar (POD)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIncTarget(p);
                    setIncTitulo(`Novedad en viaje PV ${p.pv || p.solicitudNo}`);
                  }}
                  className="px-2.5 py-1.5 text-[11px] font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap ml-auto"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Novedad
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* POD Capture Modal */}
      {podTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSavePod}
            className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Confirmación de Entrega (POD) · PV {podTarget.pv || podTarget.solicitudNo}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {podTarget.cliente} · {podTarget.ciudad}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPodTarget(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nombre de quien recibe en bodega/cliente *
                </label>
                <input
                  required
                  value={podReceptor}
                  onChange={(e) => setPodReceptor(e.target.value)}
                  placeholder="Ej: Carlos Pérez - Jefe de Recibo"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Fotografía de mercancía / remesa sellada
                </label>
                <div className="flex items-center gap-3">
                  <label className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 rounded-lg cursor-pointer inline-flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-cyan-400" />
                    Adjuntar / Tomar Foto
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {podFoto && (
                    <img
                      src={podFoto}
                      alt="Vista previa"
                      className="h-12 w-16 object-cover rounded-lg border border-slate-700"
                    />
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                    <PenTool className="w-3.5 h-3.5 text-cyan-400" />
                    Firma digital del cliente (dibujar abajo)
                  </label>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eraser className="w-3 h-3" /> Limpiar firma
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={440}
                  height={160}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="w-full h-36 bg-white rounded-xl border border-slate-700 touch-none cursor-crosshair"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPodTarget(null)}
                className="px-3.5 py-2 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPod}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {savingPod ? 'Guardando POD...' : 'Confirmar Entrega POD'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Incident Report Modal */}
      {incTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveIncident}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                Reportar Novedad en Ruta · PV {incTarget.pv || incTarget.solicitudNo}
              </h2>
              <button
                type="button"
                onClick={() => setIncTarget(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Tipo de Novedad</label>
                <select
                  value={incTipo}
                  onChange={(e) => setIncTipo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                >
                  <option>Retraso en Ruta</option>
                  <option>Cierre Vial / Clima</option>
                  <option>Falla Mecánica</option>
                  <option>Rechazo en Cliente</option>
                  <option>Entrega Fallida (Logística Inversa)</option>
                  <option>Avería de Mercancía</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Título corto *</label>
                <input
                  required
                  value={incTitulo}
                  onChange={(e) => setIncTitulo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Detalle de la situación</label>
                <textarea
                  rows={3}
                  value={incDesc}
                  onChange={(e) => setIncDesc(e.target.value)}
                  placeholder="Describe ubicación, motivo de demora o novedad de entrega..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIncTarget(null)}
                className="px-3.5 py-2 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingInc}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {savingInc ? 'Enviando...' : 'Enviar Reporte'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Warehouse,
  Plus,
  QrCode,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
  PackageCheck,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { BodegaItem, BodegaMovimiento } from '../types/logistics';
import { num } from '../lib/utils';

/** Deterministic SVG barcode visual based on SKU / barcode string */
const BarcodeSvg: React.FC<{ code: string }> = ({ code }) => {
  const bars = useMemo(() => {
    const src = code || 'LP-0000';
    const arr: number[] = [];
    for (let i = 0; i < 28; i++) {
      const ch = src.charCodeAt(i % src.length);
      arr.push(((ch + i * 7) % 3) + 1);
    }
    return arr;
  }, [code]);

  let x = 2;
  return (
    <svg viewBox="0 0 112 28" className="w-24 h-6 bg-white rounded px-1 py-0.5 shrink-0">
      {bars.map((w, idx) => {
        const curX = x;
        x += w + 1.5;
        return idx % 2 === 0 ? (
          <rect key={idx} x={curX} y={2} width={w} height={24} fill="#0f172a" />
        ) : null;
      })}
    </svg>
  );
};

export const BodegaWmsView: React.FC = () => {
  const {
    bodegaItems,
    bodegaMovimientos,
    pedidos,
    saveBodegaItem,
    deleteBodegaItem,
    registrarMovimientoBodega,
    savePedido,
    notify,
  } = useLogistics();

  const [tab, setTab] = useState<'inventario' | 'picking' | 'kardex' | 'averias'>('inventario');
  const [search, setSearch] = useState('');

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [movModalOpen, setMovModalOpen] = useState(false);

  const [itemForm, setItemForm] = useState<Omit<BodegaItem, 'id' | 'updatedAt'>>({
    sku: '',
    codigoBarras: '',
    nombre: '',
    categoria: 'Producto Terminado',
    ubicacion: 'A-01-N1',
    stockActual: 0,
    stockMinimo: 10,
    unidad: 'Cajas',
    averiados: 0,
  });

  const [movForm, setMovForm] = useState<Omit<BodegaMovimiento, 'id' | 'timestamp'>>({
    fecha: new Date().toISOString().split('T')[0],
    tipo: 'Entrada',
    sku: '',
    productoNombre: '',
    cantidad: 1,
    ubicacion: '',
    pedidoPv: '',
    responsable: 'Coordinador Bodega',
    observacion: '',
  });

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bodegaItems.filter(
      (i) =>
        !q ||
        [i.sku, i.codigoBarras, i.nombre, i.ubicacion, i.categoria].some((v) =>
          String(v || '').toLowerCase().includes(q)
        )
    );
  }, [bodegaItems, search]);

  const pickingQueue = useMemo(
    () =>
      pedidos.filter(
        (p) =>
          p.estado !== 'Anulado' &&
          (p.estado === 'Pendiente' ||
            p.estado === 'En Cargue' ||
            p.estadoPicking === 'En Picking' ||
            p.estadoPicking === 'Empacado')
      ),
    [pedidos]
  );

  const totalUnidades = useMemo(
    () => bodegaItems.reduce((s, i) => s + num(i.stockActual), 0),
    [bodegaItems]
  );
  const totalAverias = useMemo(
    () => bodegaItems.reduce((s, i) => s + num(i.averiados), 0),
    [bodegaItems]
  );
  const bajoMinimo = useMemo(
    () => bodegaItems.filter((i) => i.stockActual <= i.stockMinimo).length,
    [bodegaItems]
  );

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.sku.trim() || !itemForm.nombre.trim()) {
      notify('SKU y Nombre del producto son obligatorios', 'warning');
      return;
    }
    await saveBodegaItem(null, {
      ...itemForm,
      sku: itemForm.sku.trim().toUpperCase(),
      codigoBarras: itemForm.codigoBarras.trim() || `770${Date.now().toString().slice(-9)}`,
      stockActual: num(itemForm.stockActual),
      stockMinimo: num(itemForm.stockMinimo),
      averiados: num(itemForm.averiados),
    });
    notify('Referencia agregada a bodega', 'success');
    setItemModalOpen(false);
  };

  const handleSaveMov = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movForm.sku.trim() || num(movForm.cantidad) <= 0) {
      notify('Seleccione referencia SKU y cantidad mayor a cero', 'warning');
      return;
    }
    const matched = bodegaItems.find(
      (i) => i.sku.trim().toUpperCase() === movForm.sku.trim().toUpperCase()
    );
    await registrarMovimientoBodega({
      ...movForm,
      sku: movForm.sku.trim().toUpperCase(),
      productoNombre: matched?.nombre || movForm.productoNombre || movForm.sku,
      ubicacion: matched?.ubicacion || movForm.ubicacion || 'General',
      cantidad: num(movForm.cantidad),
      timestamp: Date.now(),
    });
    notify(`Movimiento (${movForm.tipo}) registrado en Kardex`, 'success');
    setMovModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <Warehouse className="w-5 h-5 text-cyan-400" />
            Bodega e Inventarios (WMS)
          </h1>
          <p className="text-xs text-slate-400">
            Ubicaciones, códigos de barras/QR, preparación de pedidos (picking), empaque y control de averías
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMovForm({
                fecha: new Date().toISOString().split('T')[0],
                tipo: 'Entrada',
                sku: bodegaItems[0]?.sku || '',
                productoNombre: bodegaItems[0]?.nombre || '',
                cantidad: 1,
                ubicacion: bodegaItems[0]?.ubicacion || '',
                pedidoPv: '',
                responsable: 'Coordinador Bodega',
                observacion: '',
              });
              setMovModalOpen(true);
            }}
            className="px-3 py-2 text-xs font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            Registrar Entrada / Salida
          </button>
          <button
            type="button"
            onClick={() => setItemModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nueva Referencia SKU
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Referencias Activas (SKU)</span>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">
            {bodegaItems.length}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Stock Total Disponible</span>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {totalUnidades.toLocaleString('es-CO')}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Pedidos en Picking / Alistamiento</span>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            {pickingQueue.length}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400">Averías / Bajo Stock Mínimo</span>
          <div className="text-2xl font-bold font-mono text-rose-400 mt-1 tabular-nums">
            {totalAverias} / {bajoMinimo}
          </div>
        </div>
      </div>

      {/* Tabs + Scanner Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-3">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: 'inventario', label: 'Inventario & Ubicaciones' },
            { id: 'picking', label: `Picking & Empaque (${pickingQueue.length})` },
            { id: 'kardex', label: `Kardex Entradas/Salidas (${bodegaMovimientos.length})` },
            { id: 'averias', label: 'Control Averías / Pérdidas' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                tab === t.id
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'bg-slate-950 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <QrCode className="w-4 h-4 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Escanear código barras / SKU / Ubicación..."
            className="pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white w-72"
          />
        </div>
      </div>

      {tab === 'inventario' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                <tr>
                  <th className="px-3.5 py-3">SKU / Código Barras</th>
                  <th className="px-3.5 py-3">Producto / Categoría</th>
                  <th className="px-3.5 py-3">Ubicación</th>
                  <th className="px-3.5 py-3 text-right">Stock</th>
                  <th className="px-3.5 py-3 text-right">Mínimo</th>
                  <th className="px-3.5 py-3 text-right">Averiados</th>
                  <th className="px-3.5 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No hay referencias en bodega. Crea el primer SKU con ubicación y código de barras.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const low = item.stockActual <= item.stockMinimo;
                    return (
                      <tr key={item.id} className="hover:bg-slate-800/40">
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-3">
                            <BarcodeSvg code={item.codigoBarras || item.sku} />
                            <div>
                              <div className="font-mono font-bold text-cyan-400">{item.sku}</div>
                              <div className="font-mono text-[10px] text-slate-400">
                                {item.codigoBarras}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="font-semibold text-white">{item.nombre}</div>
                          <div className="text-[11px] text-slate-400">{item.categoria}</div>
                        </td>
                        <td className="px-3.5 py-3 font-mono text-amber-300">{item.ubicacion}</td>
                        <td
                          className={`px-3.5 py-3 text-right font-mono font-bold tabular-nums ${
                            low ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {item.stockActual} {item.unidad}
                        </td>
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-400">
                          {item.stockMinimo}
                        </td>
                        <td className="px-3.5 py-3 text-right font-mono tabular-nums text-rose-300">
                          {item.averiados || 0}
                        </td>
                        <td className="px-3.5 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => deleteBodegaItem(item.id)}
                            className="p-1.5 rounded border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                            title="Eliminar SKU"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'picking' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center gap-2 text-xs font-semibold text-white">
            <PackageCheck className="w-4 h-4 text-amber-400" />
            Cola de Preparación, Picking y Empaque de Pedidos
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                <tr>
                  <th className="px-3.5 py-3">PV / Solicitud</th>
                  <th className="px-3.5 py-3">Cliente / Ciudad</th>
                  <th className="px-3.5 py-3 text-right">Cajas / Peso</th>
                  <th className="px-3.5 py-3 text-center">Estado Picking</th>
                  <th className="px-3.5 py-3 text-center">Cambiar Fase Alistamiento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {pickingQueue.slice(0, 25).map((p) => {
                  const phase = p.estadoPicking || 'Sin Iniciar';
                  return (
                    <tr key={p.id} className="hover:bg-slate-800/40">
                      <td className="px-3.5 py-3 font-mono font-semibold text-cyan-400">
                        PV {p.pv || p.solicitudNo}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="text-white font-medium">{p.cliente}</div>
                        <div className="text-[11px] text-slate-400">{p.ciudad || '-'}</div>
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-200">
                        {num(p.cajas)} cj · {num(p.peso)} kg
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                            phase === 'Empacado' || phase === 'Despachado'
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : phase === 'En Picking'
                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                              : 'border-slate-700 bg-slate-950 text-slate-400'
                          }`}
                        >
                          {phase}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          {(['Sin Iniciar', 'En Picking', 'Empacado', 'Despachado'] as const).map(
                            (step) => (
                              <button
                                key={step}
                                type="button"
                                onClick={() =>
                                  savePedido(p.id, { estadoPicking: step }).then(() =>
                                    notify(`PV ${p.pv} actualizado a ${step}`, 'success')
                                  )
                                }
                                className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                                  phase === step
                                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                                }`}
                              >
                                {step}
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'kardex' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
                <tr>
                  <th className="px-3.5 py-3">Fecha</th>
                  <th className="px-3.5 py-3">Tipo</th>
                  <th className="px-3.5 py-3">SKU / Producto</th>
                  <th className="px-3.5 py-3">Ubicación / PV</th>
                  <th className="px-3.5 py-3 text-right">Cantidad</th>
                  <th className="px-3.5 py-3">Responsable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {bodegaMovimientos.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/40">
                    <td className="px-3.5 py-3 font-mono text-slate-300">{m.fecha}</td>
                    <td className="px-3.5 py-3 font-semibold text-cyan-300">{m.tipo}</td>
                    <td className="px-3.5 py-3">
                      <span className="font-mono text-slate-400">{m.sku}</span> ·{' '}
                      <span className="text-white">{m.productoNombre}</span>
                    </td>
                    <td className="px-3.5 py-3 text-slate-300">
                      {m.ubicacion} {m.pedidoPv ? `· PV ${m.pedidoPv}` : ''}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono font-bold text-white tabular-nums">
                      {m.cantidad}
                    </td>
                    <td className="px-3.5 py-3 text-slate-400">{m.responsable}</td>
                  </tr>
                ))}
                {bodegaMovimientos.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Aún no hay movimientos registrados en Kardex.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'averias' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
              <AlertTriangle className="w-4 h-4" />
              Control de Mercancía Averiada o Perdida
            </div>
            <button
              type="button"
              onClick={() => {
                setMovForm({
                  fecha: new Date().toISOString().split('T')[0],
                  tipo: 'Avería',
                  sku: bodegaItems[0]?.sku || '',
                  productoNombre: bodegaItems[0]?.nombre || '',
                  cantidad: 1,
                  ubicacion: bodegaItems[0]?.ubicacion || '',
                  pedidoPv: '',
                  responsable: 'Auditoría Bodega',
                  observacion: 'Daño detectado en inspección',
                });
                setMovModalOpen(true);
              }}
              className="px-3 py-1.5 text-xs font-semibold bg-rose-500/15 border border-rose-500/30 text-rose-300 rounded-lg cursor-pointer"
            >
              Reportar Avería
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {bodegaItems
              .filter((i) => num(i.averiados) > 0)
              .map((i) => (
                <div
                  key={i.id}
                  className="bg-slate-950 border border-rose-500/30 rounded-xl p-4 text-xs space-y-1"
                >
                  <div className="font-mono font-bold text-rose-400">{i.sku}</div>
                  <div className="font-semibold text-white">{i.nombre}</div>
                  <div className="text-slate-400">
                    Averiados: <strong className="text-rose-300">{i.averiados}</strong> {i.unidad}
                  </div>
                </div>
              ))}
            {bodegaItems.every((i) => num(i.averiados) === 0) && (
              <p className="text-xs text-slate-400 col-span-3">
                Sin mercancía averiada registrada en inventario.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Modal Nuevo SKU */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white">Nueva Referencia de Inventario</h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveItem} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">SKU *</label>
                  <input
                    required
                    value={itemForm.sku}
                    onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value.toUpperCase() })}
                    placeholder="LP-1020"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Código de Barras</label>
                  <input
                    value={itemForm.codigoBarras}
                    onChange={(e) => setItemForm({ ...itemForm, codigoBarras: e.target.value })}
                    placeholder="Auto EAN-13 si vacío"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Nombre del Producto *</label>
                <input
                  required
                  value={itemForm.nombre}
                  onChange={(e) => setItemForm({ ...itemForm, nombre: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Ubicación</label>
                  <input
                    value={itemForm.ubicacion}
                    onChange={(e) => setItemForm({ ...itemForm, ubicacion: e.target.value })}
                    placeholder="Pasillo A-01-N1"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Categoría</label>
                  <input
                    value={itemForm.categoria}
                    onChange={(e) => setItemForm({ ...itemForm, categoria: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Stock Inicial</label>
                  <input
                    type="number"
                    value={itemForm.stockActual}
                    onChange={(e) => setItemForm({ ...itemForm, stockActual: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Stock Mínimo</label>
                  <input
                    type="number"
                    value={itemForm.stockMinimo}
                    onChange={(e) => setItemForm({ ...itemForm, stockMinimo: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Unidad</label>
                  <input
                    value={itemForm.unidad}
                    onChange={(e) => setItemForm({ ...itemForm, unidad: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-400 text-slate-950 font-semibold rounded-lg cursor-pointer"
                >
                  Guardar SKU
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Movimiento */}
      {movModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white">Movimiento de Bodega</h3>
              <button
                type="button"
                onClick={() => setMovModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMov} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Tipo</label>
                  <select
                    value={movForm.tipo}
                    onChange={(e) =>
                      setMovForm({ ...movForm, tipo: e.target.value as BodegaMovimiento['tipo'] })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Entrada">Entrada</option>
                    <option value="Salida">Salida</option>
                    <option value="Picking">Picking</option>
                    <option value="Devolución">Devolución</option>
                    <option value="Avería">Avería</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={movForm.fecha}
                    onChange={(e) => setMovForm({ ...movForm, fecha: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">SKU Referencia *</label>
                <input
                  list="bodega-skus"
                  required
                  value={movForm.sku}
                  onChange={(e) => setMovForm({ ...movForm, sku: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                />
                <datalist id="bodega-skus">
                  {bodegaItems.map((b) => (
                    <option key={b.id} value={b.sku}>
                      {b.nombre}
                    </option>
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Cantidad *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={movForm.cantidad}
                    onChange={(e) => setMovForm({ ...movForm, cantidad: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">PV Relacionado</label>
                  <input
                    value={movForm.pedidoPv}
                    onChange={(e) => setMovForm({ ...movForm, pedidoPv: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Responsable</label>
                <input
                  value={movForm.responsable}
                  onChange={(e) => setMovForm({ ...movForm, responsable: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMovModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-400 text-slate-950 font-semibold rounded-lg cursor-pointer"
                >
                  Registrar Movimiento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

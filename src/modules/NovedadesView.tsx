import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Check,
  Printer,
  X,
  ExternalLink,
  Lock,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import { isSafeHttpUrl } from '../lib/utils';
import type { Novedad } from '../types/logistics';
import { PaginationBar } from '../components/PaginationBar';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';

const TIPOS_NOVEDAD = [
  'Observación General',
  'Avería / Daño',
  'Devolución',
  'Entrega Fallida (Logística Inversa)',
  'Faltante / Sobrante',
  'Retraso en Ruta',
  'Accidente / Siniestro',
  'Cita Reprogramada',
  'Costo Adicional / Stand-by',
];

export const NovedadesView: React.FC = () => {
  const {
    novedades,
    saveNovedad,
    deleteNovedad,
    marcarLeidaNovedad,
    cerrarNovedad,
    notify,
  } = useLogistics();

  const [filtroTexto, setFiltroTexto] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 7;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [printMode, setPrintMode] = useState<'none' | 'single' | 'all'>('none');
  const [printTarget, setPrintTarget] = useState<Novedad | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Novedad | null>(null);

  const [form, setForm] = useState<Omit<Novedad, 'id' | 'timestamp'>>({
    titulo: '',
    descripcion: '',
    imageUrl: '',
    tipo: 'Observación General',
    pv: '',
    cliente: '',
    responsable: '',
    estado: 'Abierta',
    fecha: new Date().toISOString().split('T')[0],
  });

  const filtered = useMemo(() => {
    const q = filtroTexto.trim().toLowerCase();
    return novedades.filter((n) => {
      if (filtroTipo && n.tipo !== filtroTipo) return false;
      if (filtroEstado && n.estado !== filtroEstado) return false;
      if (!q) return true;
      return [n.titulo, n.descripcion, n.pv, n.cliente, n.responsable]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [novedades, filtroTexto, filtroTipo, filtroEstado]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openNew = () => {
    setEditingId(null);
    setForm({
      titulo: '',
      descripcion: '',
      imageUrl: '',
      tipo: 'Observación General',
      pv: '',
      cliente: '',
      responsable: '',
      estado: 'Abierta',
      fecha: new Date().toISOString().split('T')[0],
    });
    setModalOpen(true);
  };

  const openEdit = (n: Novedad) => {
    setEditingId(n.id);
    setForm({
      titulo: n.titulo || '',
      descripcion: n.descripcion || '',
      imageUrl: n.imageUrl || '',
      tipo: n.tipo || 'Observación General',
      pv: n.pv || '',
      cliente: n.cliente || '',
      responsable: n.responsable || '',
      estado: n.estado || 'Abierta',
      fecha: n.fecha || new Date().toISOString().split('T')[0],
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.titulo.trim() || !form.descripcion.trim()) {
      notify('El título y la descripción son obligatorios', 'warning');
      return;
    }
    try {
      await saveNovedad(editingId, {
        ...form,
        titulo: form.titulo.trim(),
        descripcion: form.descripcion.trim(),
        pv: form.pv?.trim() || '-',
        cliente: form.cliente?.trim() || '-',
        responsable: form.responsable?.trim() || '-',
        timestamp: Date.now(),
      });
      notify(editingId ? 'Novedad actualizada' : 'Novedad registrada', 'success');
      setModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar novedad';
      notify(msg, 'error');
    }
  };

  const triggerPrint = (mode: 'single' | 'all', target?: Novedad) => {
    setPrintMode(mode);
    setPrintTarget(target || null);
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setPrintMode('none');
        setPrintTarget(null);
      }, 400);
    }, 100);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Registro de Novedades</h1>
          <p className="text-xs text-slate-400">
            Bitácora de incidencias logísticas, averías, devoluciones y evidencias
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => triggerPrint('all')}
            className="px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir Historial
          </button>
          <button
            type="button"
            onClick={openNew}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Registrar Novedad
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={filtroTexto}
            onChange={(e) => {
              setFiltroTexto(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar título, PV, cliente o responsable..."
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
          />
        </div>
        <select
          value={filtroTipo}
          onChange={(e) => {
            setFiltroTipo(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        >
          <option value="">Todos los tipos</option>
          {TIPOS_NOVEDAD.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={filtroEstado}
          onChange={(e) => {
            setFiltroEstado(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
        >
          <option value="">Todos los estados</option>
          <option value="Abierta">Abierta</option>
          <option value="En Proceso">En Proceso</option>
          <option value="Cerrada">Cerrada</option>
        </select>
      </div>

      {/* List */}
      <div className="space-y-3 no-print">
        {paginated.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center text-slate-400 text-sm">
            No se encontraron novedades registradas.
          </div>
        ) : (
          paginated.map((n) => (
            <div
              key={n.id}
              className={`bg-slate-900 border rounded-xl p-5 transition-colors ${
                !n.leida && n.estado !== 'Cerrada'
                  ? 'border-cyan-500/40'
                  : 'border-slate-800'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`px-2 py-0.5 rounded border font-semibold ${
                        n.estado === 'Cerrada'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : n.estado === 'En Proceso'
                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                          : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {n.estado}
                    </span>
                    <span className="text-slate-400">{n.tipo}</span>
                    <span className="text-slate-600">·</span>
                    <span className="font-mono text-slate-400">{n.fecha}</span>
                    {!n.leida && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="text-cyan-400 font-semibold">Sin leer</span>
                      </>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-white">{n.titulo}</h3>
                  <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {n.descripcion}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1">
                    <span>
                      PV: <strong className="font-mono text-cyan-400">{n.pv || '-'}</strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      Cliente: <strong className="text-slate-200">{n.cliente || '-'}</strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      Responsable: <strong className="text-slate-200">{n.responsable || '-'}</strong>
                    </span>
                    {isSafeHttpUrl(n.imageUrl) && (
                      <>
                        <span className="text-slate-600">·</span>
                        <a
                          href={n.imageUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                        >
                          Ver evidencia <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => marcarLeidaNovedad(n.id, Boolean(n.leida))}
                    title={n.leida ? 'Marcar sin leer' : 'Marcar como leída'}
                    className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  {n.estado !== 'Cerrada' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await cerrarNovedad(n.id);
                        notify('Novedad cerrada', 'success');
                      }}
                      title="Cerrar novedad"
                      className="p-2 rounded-lg border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => triggerPrint('single', n)}
                    title="Imprimir reporte individual"
                    className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(n)}
                    title="Editar"
                    className="p-2 rounded-lg border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(n)}
                    title="Eliminar"
                    className="p-2 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}

        <PaginationBar
          page={safePage}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white">
                {editingId ? 'Editar Novedad' : 'Registrar Novedad'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Título *</label>
                <input
                  required
                  value={form.titulo}
                  onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Tipo</label>
                  <select
                    value={form.tipo}
                    onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    {TIPOS_NOVEDAD.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Estado</label>
                  <select
                    value={form.estado}
                    onChange={(e) => setForm({ ...form, estado: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Abierta">Abierta</option>
                    <option value="En Proceso">En Proceso</option>
                    <option value="Cerrada">Cerrada</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">PV Relacionado</label>
                  <input
                    value={form.pv}
                    onChange={(e) => setForm({ ...form, pv: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Cliente</label>
                  <input
                    value={form.cliente}
                    onChange={(e) => setForm({ ...form, cliente: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={form.fecha}
                    onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Responsable</label>
                  <input
                    value={form.responsable}
                    onChange={(e) => setForm({ ...form, responsable: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Enlace Evidencia / Imagen</label>
                  <input
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Descripción Detallada *</label>
                <textarea
                  required
                  rows={4}
                  value={form.descripcion}
                  onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-400 text-slate-950 font-semibold rounded-lg cursor-pointer"
                >
                  Guardar Novedad
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Report */}
      {printMode !== 'none' && (
        <div className="print-area bg-white text-black p-6">
          <h2 className="text-lg font-bold border-b-2 border-black pb-2 mb-4">
            LATIN PRODUCTS SAS · REPORTE DE NOVEDADES LOGÍSTICAS
          </h2>
          {(printMode === 'single' && printTarget ? [printTarget] : filtered).map((item) => (
            <div key={item.id} className="border border-black p-3 mb-3 text-xs">
              <div className="flex justify-between font-bold mb-1">
                <span>
                  {item.titulo} ({item.tipo})
                </span>
                <span>
                  {item.fecha} · {item.estado}
                </span>
              </div>
              <div className="mb-1">
                PV: {item.pv || '-'} | Cliente: {item.cliente || '-'} | Responsable:{' '}
                {item.responsable || '-'}
              </div>
              <p>{item.descripcion}</p>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar Novedad"
        description={`¿Eliminar esta novedad (${deleteTarget?.titulo || ''})?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteNovedad(deleteTarget.id);
          notify('Novedad eliminada', 'info');
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

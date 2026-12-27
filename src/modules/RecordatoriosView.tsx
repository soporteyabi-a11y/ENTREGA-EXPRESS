import React, { useState } from 'react';
import { Plus, Pencil, Trash2, CheckCircle2, Clock, X } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import type { Recordatorio } from '../types/logistics';

export const RecordatoriosView: React.FC = () => {
  const {
    recordatorios,
    saveRecordatorio,
    deleteRecordatorio,
    toggleRecordatorio,
    notify,
  } = useLogistics();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recordatorio | null>(null);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState('');
  const [prioridad, setPrioridad] = useState<'Alta' | 'Media' | 'Baja'>('Alta');

  const openNew = () => {
    setEditingId(null);
    setTitulo('');
    setDescripcion('');
    setFecha('');
    setPrioridad('Alta');
    setModalOpen(true);
  };

  const openEdit = (r: Recordatorio) => {
    setEditingId(r.id);
    setTitulo(r.titulo || '');
    setDescripcion(r.descripcion || '');
    setFecha(r.fecha || '');
    setPrioridad((r.prioridad as 'Alta' | 'Media' | 'Baja') || 'Alta');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) {
      notify('El título del recordatorio es obligatorio', 'warning');
      return;
    }
    try {
      await saveRecordatorio(editingId, {
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        fecha,
        prioridad,
        estado: 'Pendiente',
      });
      notify(editingId ? 'Recordatorio actualizado' : 'Recordatorio programado', 'success');
      setModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar recordatorio';
      notify(msg, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Recordatorios</h1>
          <p className="text-xs text-slate-400">
            Agenda logística de seguimientos, citas y pendientes operativos
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Programar Recordatorio
        </button>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-cyan-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Fecha Creación</th>
                <th className="px-4 py-3">Título / Novedad</th>
                <th className="px-4 py-3">Recordatorio Para</th>
                <th className="px-4 py-3">Prioridad</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {recordatorios.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No hay recordatorios programados.
                  </td>
                </tr>
              ) : (
                recordatorios.map((r) => {
                  const done = r.estado === 'Completado';
                  const overdue =
                    r.fecha && new Date(r.fecha).getTime() < Date.now() && !done;
                  return (
                    <tr key={r.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono text-slate-400 whitespace-nowrap">
                        {r.createdAt
                          ? new Date(r.createdAt).toLocaleString('es-CO', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}
                      </td>
                      <td className="px-4 py-3 max-w-md">
                        <div className="font-semibold text-cyan-400 uppercase">{r.titulo}</div>
                        {r.descripcion && (
                          <div className="text-slate-400 mt-0.5 whitespace-pre-wrap">
                            {r.descripcion}
                          </div>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 font-mono whitespace-nowrap ${
                          overdue ? 'text-rose-400 font-semibold' : 'text-slate-300'
                        }`}
                      >
                        {r.fecha
                          ? new Date(r.fecha).toLocaleString('es-CO', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-semibold ${
                            r.prioridad === 'Alta'
                              ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                              : r.prioridad === 'Media'
                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                              : 'border-slate-700 bg-slate-800 text-slate-300'
                          }`}
                        >
                          {r.prioridad || 'Media'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded border text-[11px] font-semibold ${
                            done
                              ? 'border-violet-500/30 bg-violet-500/10 text-violet-300'
                              : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                          }`}
                        >
                          {done ? 'LEÍDA' : 'PENDIENTE'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          {!done && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(r)}
                                className="px-2.5 py-1 rounded border border-amber-500/30 text-amber-300 hover:bg-amber-500/15 flex items-center gap-1 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await toggleRecordatorio(r.id, r.estado);
                                  notify('Recordatorio marcado como leído', 'success');
                                }}
                                className="px-2.5 py-1 rounded border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15 flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Leída
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            className="p-1.5 rounded border border-slate-700 text-slate-400 hover:text-rose-400 hover:border-rose-500/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div className="flex items-center gap-2 text-cyan-400">
                <Clock className="w-4 h-4" />
                <h3 className="text-base font-semibold text-white">
                  {editingId ? 'Editar Recordatorio' : 'Programar Recordatorio'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Título *</label>
                <input
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Descripción / Detalles</label>
                <textarea
                  rows={3}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Fecha y Hora</label>
                  <input
                    type="datetime-local"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Prioridad</label>
                  <select
                    value={prioridad}
                    onChange={(e) => setPrioridad(e.target.value as 'Alta' | 'Media' | 'Baja')}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Baja">Baja</option>
                  </select>
                </div>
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
                  {editingId ? 'Actualizar Recordatorio' : 'Guardar Recordatorio'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar Recordatorio"
        description={`¿Eliminar el recordatorio "${deleteTarget?.titulo || ''}"?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteRecordatorio(deleteTarget.id);
          notify('Recordatorio eliminado', 'info');
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

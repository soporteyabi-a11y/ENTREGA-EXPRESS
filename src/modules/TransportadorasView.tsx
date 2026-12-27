import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X, Sparkles } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Transportadora } from '../types/logistics';
import { PaginationBar } from '../components/PaginationBar';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';

export const TransportadorasView: React.FC = () => {
  const {
    transportadoras,
    saveTransportadora,
    deleteTransportadora,
    limpiarDuplicadosTransportadoras,
    notify,
  } = useLogistics();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmMode, setConfirmMode] = useState<{ type: 'clean' } | { type: 'delete'; item: Transportadora } | null>(null);
  const [form, setForm] = useState<Omit<Transportadora, 'id'>>({
    nombre: '',
    nit: '',
    ciudad: '',
    direccion: '',
    contacto: '',
    telefono: '',
    correo: '',
    costo: '0',
  });

  const pageSize = 8;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return transportadoras;
    return transportadoras.filter((t) =>
      [t.nombre, t.nit, t.ciudad, t.contacto].some((v) => (v || '').toLowerCase().includes(q))
    );
  }, [transportadoras, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openNew = () => {
    setEditingId(null);
    setForm({
      nombre: '',
      nit: '',
      ciudad: '',
      direccion: '',
      contacto: '',
      telefono: '',
      correo: '',
      costo: '0',
    });
    setModalOpen(true);
  };

  const openEdit = (t: Transportadora) => {
    setEditingId(t.id);
    setForm({
      nombre: t.nombre || '',
      nit: t.nit || '',
      ciudad: t.ciudad || '',
      direccion: t.direccion || '',
      contacto: t.contacto || '',
      telefono: t.telefono || '',
      correo: t.correo || '',
      costo: t.costo || '0',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      notify('El nombre del operador es obligatorio', 'warning');
      return;
    }
    try {
      await saveTransportadora(editingId, {
        ...form,
        nombre: form.nombre.trim().toUpperCase(),
      });
      notify(editingId ? 'Operador actualizado' : 'Operador registrado', 'success');
      setModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar operador';
      notify(msg, 'error');
    }
  };

  const handleCleanDuplicates = () => {
    setConfirmMode({ type: 'clean' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Operadores Logísticos</h1>
          <p className="text-xs text-slate-400">
            Directorio maestro de transportadoras · {transportadoras.length} registradas
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar operador, NIT o ciudad..."
              className="pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white w-60 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <button
            type="button"
            onClick={handleCleanDuplicates}
            className="px-3 py-2 text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Limpiar Duplicados
          </button>
          <button
            type="button"
            onClick={openNew}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Operador
          </button>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">NIT</th>
                <th className="px-4 py-3">Ciudad</th>
                <th className="px-4 py-3">Teléfono</th>
                <th className="px-4 py-3">Contacto</th>
                <th className="px-4 py-3">Correo</th>
                <th className="px-4 py-3 text-center">Estado</th>
                <th className="px-4 py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No hay operadores logísticos registrados.
                  </td>
                </tr>
              ) : (
                paginated.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-white">{t.nombre}</td>
                    <td className="px-4 py-3 font-mono text-slate-400">{t.nit || '---'}</td>
                    <td className="px-4 py-3 text-slate-300">{t.ciudad || '---'}</td>
                    <td className="px-4 py-3 font-mono text-slate-300">{t.telefono || '---'}</td>
                    <td className="px-4 py-3 text-slate-300">{t.contacto || '---'}</td>
                    <td className="px-4 py-3 text-slate-400">{t.correo || '---'}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[11px] font-semibold">
                        ACTIVO
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="p-1.5 rounded-md border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmMode({ type: 'delete', item: t })}
                          className="p-1.5 rounded-md border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4">
          <PaginationBar
            page={safePage}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white">
                {editingId ? 'Editar Operador Logístico' : 'Registrar Operador Logístico'}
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
                <label className="block text-slate-400 mb-1">Nombre / Razón Social *</label>
                <input
                  required
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white uppercase"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">NIT</label>
                  <input
                    value={form.nit}
                    onChange={(e) => setForm({ ...form, nit: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Ciudad</label>
                  <input
                    value={form.ciudad}
                    onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Dirección</label>
                <input
                  value={form.direccion}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Contacto</label>
                  <input
                    value={form.contacto}
                    onChange={(e) => setForm({ ...form, contacto: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Teléfono / Celular</label>
                  <input
                    value={form.telefono}
                    onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Correo</label>
                  <input
                    type="email"
                    value={form.correo}
                    onChange={(e) => setForm({ ...form, correo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Costo Base ($)</label>
                  <input
                    type="number"
                    value={form.costo}
                    onChange={(e) => setForm({ ...form, costo: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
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
                  Guardar Operador
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmMode)}
        title={
          confirmMode?.type === 'clean'
            ? 'Limpiar Operadores Duplicados'
            : 'Eliminar Operador Logístico'
        }
        description={
          confirmMode?.type === 'clean'
            ? 'Se eliminarán los registros de operadores duplicados conservando el primero por nombre.'
            : `¿Eliminar operador ${confirmMode?.type === 'delete' ? confirmMode.item.nombre : ''}?`
        }
        confirmLabel={confirmMode?.type === 'clean' ? 'Limpiar Duplicados' : 'Eliminar Operador'}
        danger
        onConfirm={async () => {
          if (!confirmMode) return;
          if (confirmMode.type === 'clean') {
            const removed = await limpiarDuplicadosTransportadoras();
            notify(`Limpieza completada: ${removed} duplicados eliminados`, 'info');
          } else {
            await deleteTransportadora(confirmMode.item.id);
            notify('Operador eliminado', 'info');
          }
          setConfirmMode(null);
        }}
        onCancel={() => setConfirmMode(null)}
      />
    </div>
  );
};

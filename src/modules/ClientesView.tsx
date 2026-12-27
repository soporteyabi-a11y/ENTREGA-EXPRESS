import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X, Download } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Cliente } from '../types/logistics';
import { PaginationBar } from '../components/PaginationBar';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { downloadJson } from '../lib/utils';

const MALLA_OPCIONES = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Mercancía Lista',
  'Pedido Empleado',
];

export const ClientesView: React.FC = () => {
  const { clientes, saveCliente, deleteCliente, notify } = useLogistics();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Cliente | null>(null);
  const [form, setForm] = useState<Omit<Cliente, 'id'>>({
    nombre: '',
    sucursales: '',
    nit: '',
    zona: '',
    ruta: '',
    contacto: '',
    celular: '',
    fijo: '',
    correo: '',
    cita: 'NO',
    malla: [],
    obs: '',
  });

  const pageSize = 12;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter((c) =>
      [c.nombre, c.contacto, c.sucursales, c.ruta, c.zona].some((v) =>
        (v || '').toLowerCase().includes(q)
      )
    );
  }, [clientes, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openNew = () => {
    setEditingId(null);
    setForm({
      nombre: '',
      sucursales: '',
      nit: '',
      zona: '',
      ruta: '',
      contacto: '',
      celular: '',
      fijo: '',
      correo: '',
      cita: 'NO',
      malla: [],
      obs: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Cliente) => {
    setEditingId(c.id);
    setForm({
      nombre: c.nombre || '',
      sucursales: c.sucursales || c.ciudad || '',
      nit: c.nit || '',
      zona: c.zona || '',
      ruta: c.ruta || c.direccion || '',
      contacto: c.contacto || '',
      celular: c.celular || '',
      fijo: c.fijo || '',
      correo: c.correo || '',
      cita: c.cita || 'NO',
      malla: Array.isArray(c.malla) ? c.malla : [],
      obs: c.obs || '',
    });
    setModalOpen(true);
  };

  const toggleMalla = (day: string) => {
    const current = form.malla || [];
    setForm({
      ...form,
      malla: current.includes(day) ? current.filter((d) => d !== day) : [...current, day],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombre.trim()) {
      notify('La Razón Social / Nombre es obligatorio', 'warning');
      return;
    }
    try {
      await saveCliente(editingId, {
        ...form,
        nombre: form.nombre.trim().toUpperCase(),
      });
      notify(editingId ? 'Cliente actualizado' : 'Cliente registrado', 'success');
      setModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar cliente';
      notify(msg, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display">Directorio de Clientes</h1>
          <p className="text-xs text-slate-400">
            Control de direcciones, citas de entrega y mallas de despacho · {clientes.length} clientes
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
              placeholder="Buscar cliente, contacto o ciudad..."
              className="pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white w-60 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (!clientes.length) return notify('No hay clientes para exportar', 'warning');
              downloadJson(clientes, `base_datos_clientes_${new Date().toISOString().split('T')[0]}.json`);
              notify('Base de datos de clientes exportada', 'success');
            }}
            className="px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar JSON
          </button>
          <button
            type="button"
            onClick={openNew}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Cliente
          </button>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Razón Social</th>
                <th className="px-4 py-3">Ciudad / Dirección</th>
                <th className="px-4 py-3">Contacto</th>
                <th className="px-4 py-3">Celular</th>
                <th className="px-4 py-3">Correo</th>
                <th className="px-4 py-3 text-center">Cita</th>
                <th className="px-4 py-3">Malla de Entrega</th>
                <th className="px-4 py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No hay clientes registrados.
                  </td>
                </tr>
              ) : (
                paginated.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-white">{c.nombre}</td>
                    <td className="px-4 py-3">
                      <div className="text-cyan-400 font-medium">{c.sucursales || c.ciudad || 'CALI'}</div>
                      <div className="text-slate-400 text-[11px] max-w-[220px] truncate">
                        {c.ruta || c.zona || c.direccion || 'Sin dirección'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{c.contacto || '-'}</td>
                    <td className="px-4 py-3 font-mono text-emerald-400">{c.celular || '-'}</td>
                    <td className="px-4 py-3 text-slate-400">{c.correo || '-'}</td>
                    <td className="px-4 py-3 text-center">
                      {c.cita === 'SI' || c.cita === 'SÍ' ? (
                        <span className="text-emerald-400 font-semibold">SÍ</span>
                      ) : (
                        <span className="text-slate-500">NO</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {(c.malla || []).length > 0 ? (c.malla || []).join(' · ') : '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded-md border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/15 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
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
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white">
                {editingId ? 'Editar Cliente' : 'Registrar Nuevo Cliente'}
              </h3>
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
                <label className="block text-slate-400 mb-1">Razón Social / Nombre *</label>
                <input
                  required
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white uppercase"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Sucursal / Ciudad</label>
                  <input
                    value={form.sucursales}
                    onChange={(e) => setForm({ ...form, sucursales: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">NIT</label>
                  <input
                    value={form.nit}
                    onChange={(e) => setForm({ ...form, nit: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Dirección Exacta / Ruta</label>
                  <input
                    value={form.ruta}
                    onChange={(e) => setForm({ ...form, ruta: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Zona</label>
                  <input
                    value={form.zona}
                    onChange={(e) => setForm({ ...form, zona: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Contacto Principal</label>
                  <input
                    value={form.contacto}
                    onChange={(e) => setForm({ ...form, contacto: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Celular / WhatsApp</label>
                  <input
                    value={form.celular}
                    onChange={(e) => setForm({ ...form, celular: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Requiere Cita</label>
                  <select
                    value={form.cita}
                    onChange={(e) => setForm({ ...form, cita: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="NO">NO</option>
                    <option value="SI">SI</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Correo Contacto</label>
                <input
                  type="email"
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1.5">Malla de Entrega</label>
                <div className="flex flex-wrap gap-2">
                  {MALLA_OPCIONES.map((day) => {
                    const active = (form.malla || []).includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleMalla(day)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Observaciones</label>
                <textarea
                  rows={2}
                  value={form.obs}
                  onChange={(e) => setForm({ ...form, obs: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-400 text-slate-950 font-semibold rounded-lg cursor-pointer"
                >
                  Guardar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Eliminar Cliente"
        description={`¿Eliminar definitivamente a ${deleteTarget?.nombre || ''}?`}
        confirmLabel="Eliminar Cliente"
        danger
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteCliente(deleteTarget.id);
          notify('Cliente eliminado', 'info');
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

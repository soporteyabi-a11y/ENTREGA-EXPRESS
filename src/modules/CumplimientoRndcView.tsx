import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  Plus,
  ShieldAlert,
  ExternalLink,
  Trash2,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import { uploadEvidenceFile } from '../lib/firebase';
import { isSafeHttpUrl } from '../lib/utils';
import type { DocumentoCumplimiento } from '../types/logistics';

const ENTIDADES: DocumentoCumplimiento['entidadTipo'][] = [
  'Conductor',
  'Propietario',
  'Vehículo',
  'Transportadora',
  'Cliente',
  'Mercancía',
  'Orden Transporte',
  'Remesa',
  'Manifiesto RNDC',
];

const MODALIDADES_OBLIGACIONES: Record<
  DocumentoCumplimiento['modalidadRNDC'],
  { reqs: string[]; desc: string }
> = {
  'Carga General': {
    desc: 'Transporte público terrestre automotor de carga nacional (Decreto 1079 / MinTransporte)',
    reqs: [
      'Manifiesto Electrónico de Carga RNDC',
      'Remesa Terrestre de Carga',
      'SOAT vigente',
      'Revisión Técnico-Mecánica (RTM)',
      'Licencia de Conducción C2/C3',
      'Póliza RCE / Responsabilidad Civil',
    ],
  },
  Terceros: {
    desc: 'Subcontratación mediante empresa transportadora habilitada ante el Ministerio de Transporte',
    reqs: [
      'Resolución de Habilitación Transportadora',
      'Manifiesto Electrónico de Carga RNDC',
      'Orden de Transporte y Contrato Aliado',
      'SOAT + RTM del Vehículo',
      'Seguridad Social Conductor (ARL/EPS)',
    ],
  },
  'Flota Propia': {
    desc: 'Movilización de mercancía propia en vehículos propiedad de Latin Products SAS',
    reqs: [
      'Remisión / Factura Electrónica de Venta',
      'SOAT vigente',
      'Revisión Técnico-Mecánica (RTM)',
      'Tarjeta de Propiedad a nombre empresa',
      'Licencia de Conducción vigente',
    ],
  },
  'Paqueteo Urbano': {
    desc: 'Distribución urbana / última milla dentro de área metropolitana',
    reqs: [
      'Orden de Transporte / Guía de Reparto',
      'SOAT vigente',
      'Revisión Técnico-Mecánica (RTM)',
      'Comprobante POD firmado',
    ],
  },
};

export const CumplimientoRndcView: React.FC = () => {
  const {
    documentosCumplimiento,
    saveDocumentoCumplimiento,
    deleteDocumentoCumplimiento,
    notify,
  } = useLogistics();

  const [modalidadEval, setModalidadEval] =
    useState<DocumentoCumplimiento['modalidadRNDC']>('Carga General');
  const [filtroEntidad, setFiltroEntidad] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [form, setForm] = useState<Omit<DocumentoCumplimiento, 'id' | 'updatedAt'>>({
    entidadTipo: 'Manifiesto RNDC',
    entidadNombre: '',
    documentoNombre: '',
    numeroDoc: '',
    modalidadRNDC: 'Carga General',
    fechaEmision: new Date().toISOString().split('T')[0],
    fechaVencimiento: '',
    obligatorioColombia: true,
    estado: 'Vigente',
    urlAdjunto: '',
    observaciones: '',
    historialCambios: `[${new Date().toISOString().slice(0, 10)}] Registro inicial`,
  });

  const filtered = useMemo(() => {
    return documentosCumplimiento.filter(
      (d) => !filtroEntidad || d.entidadTipo === filtroEntidad
    );
  }, [documentosCumplimiento, filtroEntidad]);

  const evalSummary = useMemo(() => {
    const modInfo = MODALIDADES_OBLIGACIONES[modalidadEval];
    const docsModalidad = documentosCumplimiento.filter((d) => d.modalidadRNDC === modalidadEval);
    const checks = modInfo.reqs.map((reqName) => {
      const key = reqName.toLowerCase().split(' ')[0];
      const match = docsModalidad.find(
        (d) =>
          d.documentoNombre.toLowerCase().includes(key) ||
          d.entidadTipo.toLowerCase().includes(key)
      );
      return {
        reqName,
        covered: Boolean(match && match.estado !== 'Vencido'),
        doc: match,
      };
    });
    return { ...modInfo, checks };
  }, [modalidadEval, documentosCumplimiento]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const url = await uploadEvidenceFile(`cumplimiento/${Date.now()}_${safeName}`, file);
      setForm((prev) => ({ ...prev, urlAdjunto: url }));
      notify('Archivo subido a Firebase Storage', 'success');
    } catch {
      notify('No se pudo subir a Storage; puedes pegar un enlace https:// válido', 'warning');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.entidadNombre.trim() || !form.documentoNombre.trim()) {
      notify('Entidad y nombre del documento son obligatorios', 'warning');
      return;
    }
    if (form.urlAdjunto && !isSafeHttpUrl(form.urlAdjunto)) {
      notify('La URL del adjunto debe iniciar por https:// o http://', 'warning');
      return;
    }
    await saveDocumentoCumplimiento(null, {
      ...form,
      updatedAt: Date.now(),
    });
    notify('Documento de cumplimiento guardado con trazabilidad', 'success');
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-cyan-400" />
            Gestión Documental y Cumplimiento MinTransporte / RNDC
          </h1>
          <p className="text-xs text-slate-400">
            Control documental de conductores, propietarios, vehículos, transportadoras, clientes, mercancías, remesas y manifiestos RNDC
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Registrar Documento / Manifiesto
        </button>
      </div>

      {/* Colombia Regulatory Rules Verifier */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Verificador de Obligaciones Legales Colombia por Modalidad
            </h2>
            <p className="text-xs text-slate-400">{evalSummary.desc}</p>
          </div>
          <select
            value={modalidadEval}
            onChange={(e) =>
              setModalidadEval(e.target.value as DocumentoCumplimiento['modalidadRNDC'])
            }
            className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-cyan-300 font-semibold"
          >
            <option value="Carga General">Carga General Nacional (RNDC)</option>
            <option value="Terceros">Terceros / Subcontratación</option>
            <option value="Flota Propia">Flota Propia (Mercancía Propia)</option>
            <option value="Paqueteo Urbano">Paqueteo / Distribución Urbana</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {evalSummary.checks.map((c) => (
            <div
              key={c.reqName}
              className={`p-3 rounded-lg border text-xs flex items-start justify-between gap-2 ${
                c.covered
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
              }`}
            >
              <div>
                <div className="font-semibold">{c.reqName}</div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  {c.doc ? `Ref: ${c.doc.numeroDoc || c.doc.entidadNombre}` : 'Sin soporte cargado en esta modalidad'}
                </div>
              </div>
              {c.covered ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Filter & Registry Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <select
            value={filtroEntidad}
            onChange={(e) => setFiltroEntidad(e.target.value)}
            className="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
          >
            <option value="">Todas las entidades documentales (9)</option>
            {ENTIDADES.map((en) => (
              <option key={en} value={en}>
                {en}
              </option>
            ))}
          </select>
          <span className="text-xs font-mono text-slate-400">{filtered.length} registros</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px] uppercase">
              <tr>
                <th className="px-3.5 py-3">Entidad / Nombre</th>
                <th className="px-3.5 py-3">Documento / Número</th>
                <th className="px-3.5 py-3">Modalidad RNDC</th>
                <th className="px-3.5 py-3">Emisión / Vence</th>
                <th className="px-3.5 py-3 text-center">Estado</th>
                <th className="px-3.5 py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No hay documentos cargados en la matriz de cumplimiento.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-800/40">
                    <td className="px-3.5 py-3">
                      <div className="text-[11px] text-cyan-400 font-semibold">{d.entidadTipo}</div>
                      <div className="text-white font-medium">{d.entidadNombre}</div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="text-slate-200 font-medium">{d.documentoNombre}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        N° {d.numeroDoc || '-'}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-slate-300">{d.modalidadRNDC}</td>
                    <td className="px-3.5 py-3 font-mono text-[11px]">
                      <div className="text-slate-400">Emi: {d.fechaEmision || '-'}</div>
                      <div className="text-amber-300">Venc: {d.fechaVencimiento || 'No aplica'}</div>
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <select
                        value={d.estado}
                        onChange={(e) =>
                          saveDocumentoCumplimiento(d.id, {
                            ...d,
                            estado: e.target.value as DocumentoCumplimiento['estado'],
                            historialCambios: `${d.historialCambios || ''}\n[${new Date().toISOString().slice(0, 10)}] Estado -> ${e.target.value}`,
                          })
                        }
                        className="px-2 py-1 bg-slate-950 border border-slate-700 rounded text-[11px] text-white"
                      >
                        <option value="Vigente">Vigente</option>
                        <option value="Por Vencer">Por Vencer</option>
                        <option value="Vencido">Vencido</option>
                        <option value="Pendiente">Pendiente</option>
                      </select>
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        {isSafeHttpUrl(d.urlAdjunto) && (
                          <a
                            href={d.urlAdjunto}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="p-1.5 text-cyan-400 hover:bg-cyan-500/15 rounded"
                            title="Abrir adjunto"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteDocumentoCumplimiento(d.id)}
                          className="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded cursor-pointer"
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
      </div>

      {/* Modal Nuevo Documento */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-base font-semibold text-white">
                Registrar Documento o Manifiesto RNDC
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Entidad</label>
                  <select
                    value={form.entidadTipo}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        entidadTipo: e.target.value as DocumentoCumplimiento['entidadTipo'],
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    {ENTIDADES.map((en) => (
                      <option key={en} value={en}>
                        {en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Modalidad RNDC</label>
                  <select
                    value={form.modalidadRNDC}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        modalidadRNDC: e.target.value as DocumentoCumplimiento['modalidadRNDC'],
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  >
                    <option value="Carga General">Carga General</option>
                    <option value="Terceros">Terceros</option>
                    <option value="Flota Propia">Flota Propia</option>
                    <option value="Paqueteo Urbano">Paqueteo Urbano</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Nombre Entidad / Placa *</label>
                  <input
                    required
                    value={form.entidadNombre}
                    onChange={(e) => setForm({ ...form, entidadNombre: e.target.value })}
                    placeholder="Ej: WXY-123 o Juan Pérez"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Nombre Documento *</label>
                  <input
                    required
                    value={form.documentoNombre}
                    onChange={(e) => setForm({ ...form, documentoNombre: e.target.value })}
                    placeholder="Ej: Manifiesto RNDC / SOAT"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Número / Radicado</label>
                  <input
                    value={form.numeroDoc}
                    onChange={(e) => setForm({ ...form, numeroDoc: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Fecha Emisión</label>
                  <input
                    type="date"
                    value={form.fechaEmision}
                    onChange={(e) => setForm({ ...form, fechaEmision: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Fecha Vencimiento</label>
                  <input
                    type="date"
                    value={form.fechaVencimiento}
                    onChange={(e) => setForm({ ...form, fechaVencimiento: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-slate-400">Adjunto (Storage o URL https://)</label>
                  <label className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-300 rounded cursor-pointer">
                    {uploadingFile ? 'Subiendo...' : 'Subir PDF / Imagen'}
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={handleFileUpload}
                      disabled={uploadingFile}
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  value={form.urlAdjunto}
                  onChange={(e) => setForm({ ...form, urlAdjunto: e.target.value })}
                  placeholder="https://..."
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
                  Guardar Documento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

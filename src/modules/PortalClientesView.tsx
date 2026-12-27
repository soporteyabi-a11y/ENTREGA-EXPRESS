import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Printer,
  FileCheck2,
  MessageSquareWarning,
  X,
  CheckCircle2,
  Package,
  Truck,
  Clock,
} from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { Pedido } from '../types/logistics';
import { StatusBadge } from '../components/StatusBadge';
import { fmt, num, getNextSolicitudNo, getMesNombreDesdeFecha } from '../lib/utils';

interface PortalClientesViewProps {
  onTrackOnMap: (id: string) => void;
  onPrintSolicitud: (p: Pedido) => void;
}

export const PortalClientesView: React.FC<PortalClientesViewProps> = ({
  onTrackOnMap,
  onPrintSolicitud,
}) => {
  const { pedidos, clientes, novedades, savePedido, saveNovedad, notify } = useLogistics();

  const clientNames = useMemo(() => {
    const set = new Set<string>();
    clientes.forEach((c) => {
      if (c.nombre && c.nombre.trim()) set.add(c.nombre.trim());
    });
    pedidos.forEach((p) => {
      if (p.cliente && p.cliente.trim()) set.add(p.cliente.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [clientes, pedidos]);

  const [selectedClient, setSelectedClient] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<'pedidos' | 'reclamaciones'>('pedidos');

  // New Transport Request modal
  const [reqOpen, setReqOpen] = useState(false);
  const [reqCliente, setReqCliente] = useState('');
  const [reqCiudad, setReqCiudad] = useState('');
  const [reqOc, setReqOc] = useState('');
  const [reqCajas, setReqCajas] = useState('');
  const [reqPeso, setReqPeso] = useState('');
  const [reqValor, setReqValor] = useState('');
  const [reqObs, setReqObs] = useState('');
  const [savingReq, setSavingReq] = useState(false);

  // POD Preview modal
  const [podPreview, setPodPreview] = useState<Pedido | null>(null);

  // Claim / PQRS modal
  const [pqrsOpen, setPqrsOpen] = useState(false);
  const [pqrsPv, setPqrsPv] = useState('');
  const [pqrsCliente, setPqrsCliente] = useState('');
  const [pqrsTipo, setPqrsTipo] = useState('Reclamación Cliente');
  const [pqrsTitulo, setPqrsTitulo] = useState('');
  const [pqrsDesc, setPqrsDesc] = useState('');
  const [savingPqrs, setSavingPqrs] = useState(false);

  const clientOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pedidos.filter((p) => {
      if (selectedClient !== 'ALL') {
        if ((p.cliente || '').trim().toLowerCase() !== selectedClient.toLowerCase()) return false;
      }
      if (!q) return true;
      return [p.solicitudNo, p.pv, p.oc, p.factura, p.ciudad, p.cliente]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [pedidos, selectedClient, search]);

  const clientClaims = useMemo(() => {
    return novedades.filter((n) => {
      if (selectedClient === 'ALL') return true;
      return (n.cliente || '').trim().toLowerCase() === selectedClient.toLowerCase();
    });
  }, [novedades, selectedClient]);

  const summary = useMemo(() => {
    const active = clientOrders.filter((p) => p.estado !== 'Anulado');
    const enCurso = active.filter((p) =>
      ['Pendiente', 'En Cargue', 'En Tránsito', 'En Sitio / Bodega', 'Despachado'].includes(
        p.estado || 'Pendiente'
      )
    ).length;
    const entregados = active.filter(
      (p) => p.entregaConfirmada || ['Entregado', 'Finalizado'].includes(p.estado || '')
    ).length;
    const abiertas = clientClaims.filter((n) => n.estado !== 'Cerrada').length;
    return { total: active.length, enCurso, entregados, abiertas };
  }, [clientOrders, clientClaims]);

  const openNewRequest = () => {
    setReqCliente(selectedClient !== 'ALL' ? selectedClient : clientNames[0] || '');
    setReqCiudad('');
    setReqOc('');
    setReqCajas('');
    setReqPeso('');
    setReqValor('');
    setReqObs('');
    setReqOpen(true);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqCliente.trim() || !reqCiudad.trim()) {
      notify('Cliente y ciudad de destino son obligatorios', 'warning');
      return;
    }
    setSavingReq(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const solNo = getNextSolicitudNo(pedidos);
      await savePedido(null, {
        solicitudNo: solNo,
        fecha: today,
        mes: getMesNombreDesdeFecha(today),
        pv: solNo,
        oc: reqOc.trim(),
        cliente: reqCliente.trim(),
        origen: 'ACOPI-YUMBO',
        ciudad: reqCiudad.trim(),
        cajas: reqCajas || '0',
        peso: reqPeso || '0',
        subtotal: reqValor || '0',
        estado: 'Pendiente',
        estadoPicking: 'Sin Iniciar',
        observaciones: reqObs.trim()
          ? `[SOLICITUD PORTAL CLIENTE] ${reqObs.trim()}`
          : '[SOLICITUD PORTAL CLIENTE]',
      });
      notify(`Solicitud ${solNo} creada en torre de despachos`, 'success');
      setReqOpen(false);
    } catch {
      notify('No se pudo registrar la solicitud de transporte', 'error');
    } finally {
      setSavingReq(false);
    }
  };

  const openClaimModal = (pedido?: Pedido) => {
    setPqrsPv(pedido ? pedido.pv || pedido.solicitudNo || '' : '');
    setPqrsCliente(
      pedido?.cliente || (selectedClient !== 'ALL' ? selectedClient : clientNames[0] || '')
    );
    setPqrsTitulo(pedido ? `Reclamación pedido PV ${pedido.pv || pedido.solicitudNo}` : '');
    setPqrsDesc('');
    setPqrsOpen(true);
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pqrsTitulo.trim()) {
      notify('Describe el motivo de tu reclamación', 'warning');
      return;
    }
    setSavingPqrs(true);
    try {
      await saveNovedad(null, {
        titulo: pqrsTitulo.trim(),
        descripcion: pqrsDesc.trim() || 'Reclamación registrada desde Portal de Clientes',
        tipo: pqrsTipo,
        pv: pqrsPv.trim(),
        cliente: pqrsCliente.trim(),
        responsable: 'Servicio al Cliente',
        estado: 'Abierta',
        fecha: new Date().toISOString().slice(0, 10),
        origenModulo: 'Portal Cliente',
        timestamp: Date.now(),
      });
      notify('Reclamación radicada en módulo de Novedades & PQRS', 'success');
      setPqrsOpen(false);
    } catch {
      notify('No se pudo radicar la reclamación', 'error');
    } finally {
      setSavingPqrs(false);
    }
  };

  const getStageIndex = (p: Pedido): number => {
    if (p.entregaConfirmada || ['Entregado', 'Finalizado'].includes(p.estado || '')) return 3;
    if (['En Tránsito', 'Despachado', 'En Sitio / Bodega'].includes(p.estado || '')) return 2;
    if (
      p.estado === 'En Cargue' ||
      p.estadoPicking === 'En Picking' ||
      p.estadoPicking === 'Empacado'
    ) {
      return 1;
    }
    return 0;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white font-display flex items-center gap-2">
            <Building2 className="w-5 h-5 text-cyan-400" />
            Portal de Clientes · Autogestión & Rastreo
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Solicita servicios de transporte, consulta el estado en vivo, descarga comprobantes POD y radica PQRS
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500 max-w-[230px]"
          >
            <option value="ALL">Vista Global (Todos los Clientes)</option>
            {clientNames.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => openClaimModal()}
            className="px-3 py-2 text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MessageSquareWarning className="w-3.5 h-3.5" />
            Radicar PQRS
          </button>

          <button
            type="button"
            onClick={openNewRequest}
            className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Solicitar Transporte
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Solicitudes</span>
            <Package className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">{summary.total}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Envíos en Curso</span>
            <Truck className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-blue-400 mt-1 tabular-nums">{summary.enCurso}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Entregados (POD)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">{summary.entregados}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>PQRS / Novedades Abiertas</span>
            <Clock className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-rose-400 mt-1 tabular-nums">{summary.abiertas}</div>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pedidos')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'pedidos'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Mis Envíos & Historial ({clientOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reclamaciones')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === 'reclamaciones'
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Reclamaciones / PQRS ({clientClaims.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar PV, OC, Factura o Destino..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Main Content */}
      {activeTab === 'pedidos' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800 text-[11px]">
                <tr>
                  <th className="p-3">Solicitud / PV</th>
                  <th className="p-3">Cliente / Destino</th>
                  <th className="p-3">Carga</th>
                  <th className="p-3">Progreso Operativo</th>
                  <th className="p-3 text-center">Estado</th>
                  <th className="p-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {clientOrders.slice(0, 60).map((p) => {
                  const stage = getStageIndex(p);
                  const hasPod = Boolean(p.entregaConfirmada || p.podFirmaDataUrl || p.podFotoDataUrl);
                  return (
                    <tr key={p.id} className="hover:bg-slate-800/40">
                      <td className="p-3">
                        <div className="font-mono font-semibold text-cyan-400">
                          {p.solicitudNo || `PV ${p.pv}`}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {p.fecha || '-'} · OC {p.oc || '-'}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-medium text-white truncate max-w-[190px]">
                          {p.cliente}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {p.origen || 'YUMBO'} → {p.ciudad || '-'}
                        </div>
                      </td>
                      <td className="p-3 font-mono tabular-nums text-slate-300">
                        <div>{num(p.cajas)} cajas</div>
                        <div className="text-[11px] text-slate-400">{fmt(p.peso)} kg</div>
                      </td>
                      <td className="p-3 min-w-[200px]">
                        <div className="flex items-center gap-1.5 text-[10px]">
                          {['Solicitud', 'Bodega', 'En Ruta', 'Entregado'].map((lbl, idx) => (
                            <div key={lbl} className="flex-1">
                              <div
                                className={`h-1.5 rounded-full mb-1 ${
                                  p.estado === 'Anulado'
                                    ? 'bg-rose-500/40'
                                    : idx <= stage
                                    ? 'bg-cyan-400'
                                    : 'bg-slate-800'
                                }`}
                              />
                              <span className={idx <= stage ? 'text-slate-200' : 'text-slate-500'}>
                                {lbl}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        <StatusBadge estado={p.estado} />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onTrackOnMap(p.id)}
                            title="Rastrear en Mapa"
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-rose-400 cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintSolicitud(p)}
                            title="Descargar Comprobante / Remesa"
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {hasPod && (
                            <button
                              type="button"
                              onClick={() => setPodPreview(p)}
                              title="Ver Prueba de Entrega (POD)"
                              className="p-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 cursor-pointer"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openClaimModal(p)}
                            title="Presentar Reclamación"
                            className="p-1.5 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 cursor-pointer"
                          >
                            <MessageSquareWarning className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {clientOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-500">
                      No hay pedidos registrados para el filtro seleccionado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {clientClaims.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No hay reclamaciones o PQRS registradas para este cliente.
            </div>
          ) : (
            clientClaims.map((n) => (
              <div key={n.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-white">{n.titulo}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                      {n.tipo}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{n.descripcion}</p>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono">
                    {n.fecha} · PV {n.pv || 'N/A'} · {n.cliente || 'General'}
                  </div>
                </div>
                <span
                  className={`px-2 py-1 rounded text-[11px] font-medium shrink-0 ${
                    n.estado === 'Cerrada'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {n.estado}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* New Transport Request Modal */}
      {reqOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRequest}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Nueva Solicitud de Transporte</h2>
              <button
                type="button"
                onClick={() => setReqOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Empresa / Cliente *</label>
                <input
                  required
                  value={reqCliente}
                  onChange={(e) => setReqCliente(e.target.value)}
                  placeholder="Razón social del cliente"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Ciudad Destino *</label>
                  <input
                    required
                    value={reqCiudad}
                    onChange={(e) => setReqCiudad(e.target.value)}
                    placeholder="Ej: Bogotá"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Orden de Compra</label>
                  <input
                    value={reqOc}
                    onChange={(e) => setReqOc(e.target.value)}
                    placeholder="OC-..."
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Cajas</label>
                  <input
                    type="number"
                    min="0"
                    value={reqCajas}
                    onChange={(e) => setReqCajas(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Peso (kg)</label>
                  <input
                    type="number"
                    min="0"
                    value={reqPeso}
                    onChange={(e) => setReqPeso(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Valor Decl.</label>
                  <input
                    type="number"
                    min="0"
                    value={reqValor}
                    onChange={(e) => setReqValor(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Instrucciones de entrega</label>
                <textarea
                  rows={2}
                  value={reqObs}
                  onChange={(e) => setReqObs(e.target.value)}
                  placeholder="Cita de recibo, dirección exacta o requisitos especiales..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReqOpen(false)}
                className="px-3.5 py-2 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingReq}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {savingReq ? 'Enviando...' : 'Crear Solicitud'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PQRS / Claim Modal */}
      {pqrsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitClaim}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Radicar Reclamación / PQRS</h2>
              <button
                type="button"
                onClick={() => setPqrsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">PV / Solicitud</label>
                  <input
                    value={pqrsPv}
                    onChange={(e) => setPqrsPv(e.target.value)}
                    placeholder="Opcional"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Categoría</label>
                  <select
                    value={pqrsTipo}
                    onChange={(e) => setPqrsTipo(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                  >
                    <option>Reclamación Cliente</option>
                    <option>Faltante de Mercancía</option>
                    <option>Producto Averiado</option>
                    <option>Demora en Entrega</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Cliente</label>
                <input
                  value={pqrsCliente}
                  onChange={(e) => setPqrsCliente(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Asunto *</label>
                <input
                  required
                  value={pqrsTitulo}
                  onChange={(e) => setPqrsTitulo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Descripción detallada</label>
                <textarea
                  rows={3}
                  value={pqrsDesc}
                  onChange={(e) => setPqrsDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPqrsOpen(false)}
                className="px-3.5 py-2 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPqrs}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {savingPqrs ? 'Radicando...' : 'Radicar PQRS'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* POD Preview Modal */}
      {podPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Comprobante POD · PV {podPreview.pv || podPreview.solicitudNo}
                </h2>
                <p className="text-[11px] text-slate-400">
                  Recibido por: {podPreview.podReceptor || 'Registrado'} · {podPreview.fechaPOD || podPreview.fechaEntrega || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPodPreview(null)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {podPreview.podFotoDataUrl ? (
                <div>
                  <div className="text-[11px] text-slate-400 mb-1">Fotografía de entrega</div>
                  <img
                    src={podPreview.podFotoDataUrl}
                    alt="Evidencia entrega"
                    className="w-full max-h-52 object-contain rounded-xl border border-slate-800 bg-slate-950"
                  />
                </div>
              ) : (
                <div className="text-xs text-slate-500">Sin fotografía adjunta</div>
              )}

              {podPreview.podFirmaDataUrl ? (
                <div>
                  <div className="text-[11px] text-slate-400 mb-1">Firma digital del receptor</div>
                  <div className="bg-white rounded-xl p-2 border border-slate-700 flex items-center justify-center">
                    <img
                      src={podPreview.podFirmaDataUrl}
                      alt="Firma receptor"
                      className="max-h-32 object-contain"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500">Sin firma digital adjunta</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

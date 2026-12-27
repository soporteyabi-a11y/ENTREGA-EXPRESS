import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  Home,
  FileSpreadsheet,
  Truck,
  Clock,
  CarFront,
  Building2,
  Users,
  ClipboardList,
  Receipt,
  Scale,
  BarChart3,
  PieChart,
  Bell,
  Route,
  MapPin,
  AlertOctagon,
  Search,
  FileUp,
  Plus,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Info,
  XCircle,
  Loader2,
  Database,
  Radar,
  Bot,
  DollarSign,
  Warehouse,
  FileCheck2,
  ShoppingCart,
  Navigation,
  Briefcase,
  ShieldCheck,
} from 'lucide-react';
import { LogisticsProvider, useLogistics } from './context/LogisticsContext';
import { AuthGate } from './components/AuthGate';
import { OperacionModal } from './components/modals/OperacionModal';
import { PdfImportModal } from './components/modals/PdfImportModal';
import { ConsolidadoModal } from './components/modals/ConsolidadoModal';
import { EstadoQuickModal } from './components/modals/EstadoQuickModal';
import { AnulacionPinModal } from './components/modals/AnulacionPinModal';
import { InicioView } from './modules/InicioView';
import { SolicitudesView } from './modules/SolicitudesView';
import { DespachadosView } from './modules/DespachadosView';
import { PendientesView } from './modules/PendientesView';
import { VehiculosView } from './modules/VehiculosView';
import { TransportadorasView } from './modules/TransportadorasView';
import { ClientesView } from './modules/ClientesView';
import { SolicitudVehiculoView } from './modules/SolicitudVehiculoView';
import { ProvisionesView } from './modules/ProvisionesView';
import { DiferenciasView } from './modules/DiferenciasView';
import { DashboardView } from './modules/DashboardView';
import { ReportesView } from './modules/ReportesView';
import { RecordatoriosView } from './modules/RecordatoriosView';
import { SeguimientoView } from './modules/SeguimientoView';
import { MapasView } from './modules/MapasView';
import { NovedadesView } from './modules/NovedadesView';
import { TorreControlView } from './modules/TorreControlView';
import { IaLogisticaView } from './modules/IaLogisticaView';
import { FinanzasErpView } from './modules/FinanzasErpView';
import { BodegaWmsView } from './modules/BodegaWmsView';
import { CumplimientoRndcView } from './modules/CumplimientoRndcView';
import { ComprasGastosView } from './modules/ComprasGastosView';
import { AppConductorView } from './modules/AppConductorView';
import { PortalClientesView } from './modules/PortalClientesView';
import type { ModuleId, Pedido, WorkspaceId } from './types/logistics';
import { fmt, num, getFleteEfectivo } from './lib/utils';

interface WorkspaceMeta {
  id: WorkspaceId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultModule: ModuleId;
}

const WORKSPACES: WorkspaceMeta[] = [
  {
    id: 'gerencial',
    label: 'Panel Gerencial',
    shortLabel: 'Gerencial',
    icon: Radar,
    defaultModule: 'torre-control',
  },
  {
    id: 'operaciones',
    label: 'Operaciones',
    shortLabel: 'Operaciones',
    icon: Briefcase,
    defaultModule: 'inicio',
  },
  {
    id: 'administracion',
    label: 'Administración',
    shortLabel: 'Admin',
    icon: ShieldCheck,
    defaultModule: 'vehiculos',
  },
  {
    id: 'conductores',
    label: 'Conductores',
    shortLabel: 'Conductores',
    icon: Navigation,
    defaultModule: 'app-conductor',
  },
  {
    id: 'clientes_portal',
    label: 'Clientes',
    shortLabel: 'Clientes',
    icon: Building2,
    defaultModule: 'portal-clientes',
  },
];

interface NavItem {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  workspace: WorkspaceId;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  // 1. Panel Gerencial
  { id: 'torre-control', label: 'Torre de Control', icon: Radar, workspace: 'gerencial', group: 'Dirección & IA' },
  { id: 'ia-logistica', label: 'Asistente IA (7 Agentes)', icon: Bot, workspace: 'gerencial', group: 'Dirección & IA' },
  { id: 'dashboard', label: 'Dashboard Ejecutivo', icon: BarChart3, workspace: 'gerencial', group: 'Analítica & KPI' },
  { id: 'reportes', label: 'Reportes Gerenciales', icon: PieChart, workspace: 'gerencial', group: 'Analítica & KPI' },
  { id: 'finanzas', label: 'Finanzas & Liquidación', icon: DollarSign, workspace: 'gerencial', group: 'Finanzas & Auditoría' },
  { id: 'provision', label: 'Provisiones & Fletes', icon: Receipt, workspace: 'gerencial', group: 'Finanzas & Auditoría' },
  { id: 'diferencias', label: 'Auditoría Diferencias', icon: Scale, workspace: 'gerencial', group: 'Finanzas & Auditoría' },

  // 2. Operaciones
  { id: 'inicio', label: 'Centro Operativo', icon: Home, workspace: 'operaciones', group: 'Despachos & Pedidos' },
  { id: 'facturacion', label: 'Solicitudes', icon: FileSpreadsheet, workspace: 'operaciones', group: 'Despachos & Pedidos' },
  { id: 'pendiente', label: 'Pendientes', icon: Clock, workspace: 'operaciones', group: 'Despachos & Pedidos' },
  { id: 'despachado', label: 'Despachados', icon: Truck, workspace: 'operaciones', group: 'Despachos & Pedidos' },
  { id: 'bodega', label: 'Bodega & Inventarios', icon: Warehouse, workspace: 'operaciones', group: 'Bodega & Rutas' },
  { id: 'mapas', label: 'Mapas Pro & Rutas IA', icon: MapPin, workspace: 'operaciones', group: 'Bodega & Rutas' },
  { id: 'seguimiento', label: 'Seguimiento Live', icon: Route, workspace: 'operaciones', group: 'Bodega & Rutas' },
  { id: 'dialogo', label: 'Novedades & Devoluciones', icon: AlertOctagon, workspace: 'operaciones', group: 'Incidencias & Alertas' },
  { id: 'recordatorios', label: 'Recordatorios', icon: Bell, workspace: 'operaciones', group: 'Incidencias & Alertas' },

  // 3. Administración
  { id: 'vehiculos', label: 'Flota & Mantenimiento', icon: CarFront, workspace: 'administracion', group: 'Flota & Cumplimiento' },
  { id: 'cumplimiento', label: 'Documentos & RNDC', icon: FileCheck2, workspace: 'administracion', group: 'Flota & Cumplimiento' },
  { id: 'solicitud-vehiculo', label: 'Solicitud Vehículo', icon: ClipboardList, workspace: 'administracion', group: 'Flota & Cumplimiento' },
  { id: 'transportadoras', label: 'Transportadoras & Terceros', icon: Building2, workspace: 'administracion', group: 'Directorio & Gastos' },
  { id: 'clientes', label: 'Clientes & Contratos', icon: Users, workspace: 'administracion', group: 'Directorio & Gastos' },
  { id: 'compras-gastos', label: 'Compras, Combustible & Peajes', icon: ShoppingCart, workspace: 'administracion', group: 'Directorio & Gastos' },

  // 4. Conductores
  { id: 'app-conductor', label: 'App Conductores & POD', icon: Navigation, workspace: 'conductores', group: 'Operación en Ruta' },

  // 5. Clientes
  { id: 'portal-clientes', label: 'Portal de Clientes', icon: Building2, workspace: 'clientes_portal', group: 'Autogestión Clientes' },
];

const AppShell: React.FC = () => {
  const {
    user,
    authReady,
    dbConnected,
    pedidos,
    novedades,
    recordatorios,
    toasts,
    dismissToast,
    logout,
  } = useLogistics();

  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>('operaciones');
  const [activeModule, setActiveModule] = useState<ModuleId>('inicio');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Global quick search
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Modal states
  const [opModalOpen, setOpModalOpen] = useState(false);
  const [opModalInitial, setOpModalInitial] = useState<Partial<Pedido> | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [consolidadoOrders, setConsolidadoOrders] = useState<Pedido[] | null>(null);
  const [quickStatusPedido, setQuickStatusPedido] = useState<Pedido | null>(null);
  const [anularPedido, setAnularPedido] = useState<Pedido | null>(null);
  const [printPedido, setPrintPedido] = useState<Pedido | null>(null);

  // Selected order on map
  const [mapSelectedId, setMapSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const unreadNovedades = useMemo(
    () => novedades.filter((n) => !n.leida && n.estado !== 'Cerrada').length,
    [novedades]
  );

  const pendingRecordatorios = useMemo(
    () => recordatorios.filter((r) => r.estado !== 'Completado').length,
    [recordatorios]
  );

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    return pedidos
      .filter((p) =>
        [p.solicitudNo, p.pv, p.oc, p.factura, p.cliente, p.ciudad, p.placaVehiculo]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [pedidos, globalSearch]);

  const workspaceItems = useMemo(
    () => NAV_ITEMS.filter((item) => item.workspace === activeWorkspace),
    [activeWorkspace]
  );

  const workspaceGroups = useMemo(() => {
    const seen = new Set<string>();
    const groups: string[] = [];
    workspaceItems.forEach((it) => {
      if (!seen.has(it.group)) {
        seen.add(it.group);
        groups.push(it.group);
      }
    });
    return groups;
  }, [workspaceItems]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-7 h-7 text-cyan-400 animate-spin" />
        <p className="text-xs font-medium tracking-wide text-slate-400">
          Iniciando plataforma ERP logística Entrega Express...
        </p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const openNewPedido = () => {
    setOpModalInitial(null);
    setOpModalOpen(true);
  };

  const openEditPedido = (p: Pedido) => {
    setOpModalInitial(p);
    setOpModalOpen(true);
  };

  const handleNavigate = (id: ModuleId) => {
    const found = NAV_ITEMS.find((i) => i.id === id);
    if (found) {
      setActiveWorkspace(found.workspace);
    }
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const handleSelectWorkspace = (wsId: WorkspaceId) => {
    const ws = WORKSPACES.find((w) => w.id === wsId);
    setActiveWorkspace(wsId);
    if (ws) {
      setActiveModule(ws.defaultModule);
    }
    setMobileMenuOpen(false);
  };

  const handleTrackOnMap = (id: string) => {
    setMapSelectedId(id);
    handleNavigate('mapas');
  };

  const activeNavItem = NAV_ITEMS.find((i) => i.id === activeModule);
  const activeWorkspaceMeta = WORKSPACES.find((w) => w.id === activeWorkspace);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/75 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen bg-slate-900 border-r border-slate-800 flex flex-col transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-64'
        } ${mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand */}
        <div className="h-16 px-4 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold text-white font-display tracking-tight truncate">
                  Entrega Express
                </div>
                <div className="text-[11px] text-slate-400 truncate">ERP Logístico Integral</div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Workspace Selector inside Drawer */}
        {!sidebarCollapsed && (
          <div className="p-3 border-b border-slate-800 lg:hidden">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Espacio de Trabajo
            </div>
            <select
              value={activeWorkspace}
              onChange={(e) => handleSelectWorkspace(e.target.value as WorkspaceId)}
              className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
            >
              {WORKSPACES.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Navigation Links for Active Workspace */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
          {workspaceGroups.map((group) => {
            const items = workspaceItems.filter((i) => i.group === group);
            return (
              <div key={group} className="space-y-1">
                {!sidebarCollapsed && (
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {group}
                  </div>
                )}
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  const badge =
                    item.id === 'dialogo' && unreadNovedades > 0
                      ? unreadNovedades
                      : item.id === 'recordatorios' && pendingRecordatorios > 0
                      ? pendingRecordatorios
                      : 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : ''}`} />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </div>
                      {badge > 0 && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono font-bold rounded ${
                            item.id === 'dialogo'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}

          {/* Cross-Workspace Quick Access when collapsed or for convenience */}
          {!sidebarCollapsed && (
            <div className="pt-3 border-t border-slate-800/80 space-y-1">
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Cambiar Espacio
              </div>
              {WORKSPACES.map((ws) => {
                const WIcon = ws.icon;
                const isWsActive = activeWorkspace === ws.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => handleSelectWorkspace(ws.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      isWsActive
                        ? 'bg-slate-800 text-white border border-slate-700'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                    }`}
                  >
                    <WIcon className={`w-3.5 h-3.5 shrink-0 ${isWsActive ? 'text-cyan-400' : ''}`} />
                    <span className="truncate">{ws.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        {/* Bottom User / Sync */}
        <div className="p-3 border-t border-slate-800 space-y-2 shrink-0">
          {!sidebarCollapsed && (
            <div className="px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] flex items-center justify-between gap-2">
              <span className="text-slate-400 truncate">{user.email}</span>
              <span
                title={dbConnected ? 'Firestore sincronizado' : 'Conectando...'}
                className={`inline-flex items-center gap-1 font-mono shrink-0 ${
                  dbConnected ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                <Database className="w-3 h-3" />
                {dbConnected ? 'OK' : '...'}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            title="Cerrar Sesión"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 bg-slate-800/80 hover:bg-rose-500/15 hover:text-rose-300 border border-slate-800 hover:border-rose-500/30 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Cerrar Sesión</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
          <div className="h-16 px-4 lg:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Abrir menú"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                className="hidden lg:inline-flex p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Alternar barra lateral"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
              <div className="min-w-0">
                <div className="text-[11px] text-cyan-400/90 font-medium hidden sm:block truncate">
                  {activeWorkspaceMeta?.label} · {activeNavItem?.group}
                </div>
                <div className="text-sm font-semibold text-white truncate">
                  {activeNavItem?.label || 'Entrega Express'}
                </div>
              </div>
            </div>

            {/* Global Quick Search */}
            <div ref={searchBoxRef} className="relative flex-1 max-w-md hidden md:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={globalSearch}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Búsqueda rápida: PV, OC, Factura, Cliente o Placa..."
                className="w-full pl-9 pr-8 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-cyan-500"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {searchOpen && globalSearch.trim().length >= 2 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden z-50">
                  {searchResults.length === 0 ? (
                    <div className="p-3 text-xs text-slate-400 text-center">
                      Sin coincidencias para &ldquo;{globalSearch}&rdquo;
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-800 max-h-80 overflow-y-auto">
                      {searchResults.map((r) => (
                        <div
                          key={r.id}
                          className="p-2.5 hover:bg-slate-800/70 flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              openEditPedido(r);
                              setSearchOpen(false);
                            }}
                            className="flex-1 text-left min-w-0 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 font-mono">
                              <span className="text-cyan-400 font-semibold">
                                PV {r.pv || r.solicitudNo}
                              </span>
                              {r.factura && <span className="text-slate-400">· Fac {r.factura}</span>}
                              <span className="text-amber-300">· {r.estado}</span>
                            </div>
                            <div className="text-slate-200 truncate mt-0.5">
                              {r.cliente} · {r.ciudad || 'Sin destino'}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleTrackOnMap(r.id);
                              setSearchOpen(false);
                            }}
                            title="Ver en Mapa"
                            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-rose-400 cursor-pointer shrink-0"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPdfModalOpen(true)}
                className="px-3 py-1.5 text-xs font-medium text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cargar PDF</span>
              </button>
              <button
                type="button"
                onClick={openNewPedido}
                className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Nueva Solicitud</span>
              </button>
            </div>
          </div>

          {/* 5-Workspace Strip (Desktop) */}
          <div className="hidden lg:flex items-center gap-1 px-6 py-2 bg-slate-950/70 border-t border-slate-800/80 overflow-x-auto">
            {WORKSPACES.map((ws) => {
              const Icon = ws.icon;
              const active = activeWorkspace === ws.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => handleSelectWorkspace(ws.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-cyan-400' : ''}`} />
                  <span>{ws.label}</span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto no-print">
          {/* Panel Gerencial */}
          {activeModule === 'torre-control' && (
            <TorreControlView
              onNavigate={handleNavigate}
              onTrackOnMap={handleTrackOnMap}
              onEditPedido={openEditPedido}
            />
          )}
          {activeModule === 'ia-logistica' && <IaLogisticaView />}
          {activeModule === 'dashboard' && <DashboardView />}
          {activeModule === 'reportes' && <ReportesView />}
          {activeModule === 'finanzas' && <FinanzasErpView />}
          {activeModule === 'provision' && <ProvisionesView />}
          {activeModule === 'diferencias' && <DiferenciasView />}

          {/* Operaciones */}
          {activeModule === 'inicio' && (
            <InicioView
              onEditPedido={openEditPedido}
              onNewPedido={openNewPedido}
              onOpenPdf={() => setPdfModalOpen(true)}
              onTrackOnMap={handleTrackOnMap}
              onOpenConsolidado={(orders) => setConsolidadoOrders(orders)}
              onQuickStatus={(p) => setQuickStatusPedido(p)}
            />
          )}
          {activeModule === 'facturacion' && (
            <SolicitudesView
              onEditPedido={openEditPedido}
              onNewPedido={openNewPedido}
              onOpenPdf={() => setPdfModalOpen(true)}
              onQuickStatus={(p) => setQuickStatusPedido(p)}
              onRequestAnular={(p) => setAnularPedido(p)}
              onPrintSolicitud={(p) => setPrintPedido(p)}
            />
          )}
          {activeModule === 'despachado' && (
            <DespachadosView
              onEditPedido={openEditPedido}
              onQuickStatus={(p) => setQuickStatusPedido(p)}
            />
          )}
          {activeModule === 'pendiente' && (
            <PendientesView
              onEditPedido={openEditPedido}
              onQuickStatus={(p) => setQuickStatusPedido(p)}
              onOpenConsolidado={(orders) => setConsolidadoOrders(orders)}
            />
          )}
          {activeModule === 'bodega' && <BodegaWmsView />}
          {activeModule === 'mapas' && (
            <MapasView selectedPedidoId={mapSelectedId} onSelectPedidoId={setMapSelectedId} />
          )}
          {activeModule === 'seguimiento' && <SeguimientoView onTrackOnMap={handleTrackOnMap} />}
          {activeModule === 'dialogo' && <NovedadesView />}
          {activeModule === 'recordatorios' && <RecordatoriosView />}

          {/* Administración */}
          {activeModule === 'vehiculos' && <VehiculosView />}
          {activeModule === 'cumplimiento' && <CumplimientoRndcView />}
          {activeModule === 'solicitud-vehiculo' && <SolicitudVehiculoView />}
          {activeModule === 'transportadoras' && <TransportadorasView />}
          {activeModule === 'clientes' && <ClientesView />}
          {activeModule === 'compras-gastos' && <ComprasGastosView />}

          {/* Conductores */}
          {activeModule === 'app-conductor' && (
            <AppConductorView onTrackOnMap={handleTrackOnMap} />
          )}

          {/* Portal de Clientes */}
          {activeModule === 'portal-clientes' && (
            <PortalClientesView
              onTrackOnMap={handleTrackOnMap}
              onPrintSolicitud={(p) => setPrintPedido(p)}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <OperacionModal
        open={opModalOpen}
        initialPedido={opModalInitial}
        onClose={() => setOpModalOpen(false)}
        onRequestAnular={(p) => setAnularPedido(p)}
      />

      <PdfImportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        onFillEditor={(prefill) => {
          setOpModalInitial(prefill);
          setOpModalOpen(true);
        }}
      />

      <ConsolidadoModal
        open={Boolean(consolidadoOrders && consolidadoOrders.length > 0)}
        selectedOrders={consolidadoOrders || []}
        onClose={() => setConsolidadoOrders(null)}
        onSuccess={() => setConsolidadoOrders(null)}
      />

      <EstadoQuickModal
        pedido={quickStatusPedido}
        onClose={() => setQuickStatusPedido(null)}
        onRequestAnular={(p) => setAnularPedido(p)}
      />

      <AnulacionPinModal pedido={anularPedido} onClose={() => setAnularPedido(null)} />

      {/* Printable Official Single-Order Voucher */}
      {printPedido && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl space-y-4">
            <div className="no-print flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl px-5 py-3">
              <span className="text-sm font-semibold text-white">
                Vista Previa de Comprobante · {printPedido.solicitudNo || `PV ${printPedido.pv}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintPedido(null)}
                  className="px-3 py-1.5 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>

            <div className="print-area bg-white text-slate-900 rounded-xl p-8 shadow-2xl space-y-5">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">LATIN PRODUCTS SAS</h2>
                  <p className="text-xs text-slate-600">NIT: 800.123.456-7 · División Logística</p>
                  <p className="text-xs text-slate-600">Centro de Distribución: Acopi, Yumbo - Valle</p>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase font-bold text-slate-500">
                    Orden de Transporte
                  </div>
                  <div className="text-lg font-mono font-bold">
                    {printPedido.solicitudNo || `SOL-${printPedido.pv}`}
                  </div>
                  <div className="text-xs text-slate-600">Fecha: {printPedido.fecha || '-'}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-100 p-4 rounded-lg">
                <div>
                  <div className="text-slate-500 font-semibold uppercase">Cliente</div>
                  <div className="font-bold text-sm">{printPedido.cliente || 'N/A'}</div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold uppercase">Ruta</div>
                  <div className="font-bold text-sm">
                    {printPedido.origen || 'ACOPI-YUMBO'} → {printPedido.ciudad || 'Sin ciudad'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold uppercase">Documentos</div>
                  <div className="font-mono">
                    PV: {printPedido.pv || '-'} · OC: {printPedido.oc || '-'} · Fac:{' '}
                    {printPedido.factura || 'Pendiente'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-semibold uppercase">Estado</div>
                  <div className="font-bold">{printPedido.estado || 'Pendiente'}</div>
                </div>
              </div>

              <table className="w-full text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-200 text-left">
                    <th className="p-2.5 border border-slate-300">Cajas</th>
                    <th className="p-2.5 border border-slate-300">Peso (kg)</th>
                    <th className="p-2.5 border border-slate-300">Valor Declarado</th>
                    <th className="p-2.5 border border-slate-300">Valor Facturado</th>
                    <th className="p-2.5 border border-slate-300">Flete Pactado</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  <tr>
                    <td className="p-2.5 border border-slate-300">{num(printPedido.cajas)}</td>
                    <td className="p-2.5 border border-slate-300">{fmt(printPedido.peso)} kg</td>
                    <td className="p-2.5 border border-slate-300">${fmt(printPedido.subtotal)}</td>
                    <td className="p-2.5 border border-slate-300">${fmt(printPedido.facturado)}</td>
                    <td className="p-2.5 border border-slate-300 font-bold">
                      ${fmt(getFleteEfectivo(printPedido))}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="grid grid-cols-2 gap-4 text-xs border border-slate-300 rounded-lg p-4">
                <div>
                  <span className="text-slate-500">Transportadora:</span>{' '}
                  <strong>{printPedido.transportadora || 'Por asignar'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Placa Vehículo:</span>{' '}
                  <strong className="font-mono">{printPedido.placaVehiculo || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Conductor:</span>{' '}
                  <strong>{printPedido.conductor || '-'}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Celular / Salida:</span>{' '}
                  <strong className="font-mono">
                    {printPedido.telefono || '-'} · {printPedido.horaSalida || '-'}
                  </strong>
                </div>
              </div>

              {printPedido.observaciones && (
                <div className="text-xs border-t border-slate-200 pt-3">
                  <div className="font-semibold text-slate-600 mb-1">Observaciones:</div>
                  <p className="whitespace-pre-line text-slate-700">{printPedido.observaciones}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-12 pt-10 text-xs text-center">
                <div className="border-t border-slate-800 pt-2">Despacho / Coordinador Logístico</div>
                <div className="border-t border-slate-800 pt-2">Conductor / Transportadora</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Stack */}
      <div className="no-print fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const styles =
            t.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-200'
              : t.type === 'warning'
              ? 'bg-amber-950/95 border-amber-500/40 text-amber-200'
              : t.type === 'error'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
              : 'bg-slate-900/95 border-cyan-500/40 text-slate-100';
          const Icon =
            t.type === 'success'
              ? CheckCircle2
              : t.type === 'warning'
              ? AlertTriangle
              : t.type === 'error'
              ? XCircle
              : Info;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-xl border shadow-xl backdrop-blur-md text-xs ${styles}`}
            >
              <Icon className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="flex-1 leading-relaxed">{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-current opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <LogisticsProvider>
      <AppShell />
    </LogisticsProvider>
  );
}

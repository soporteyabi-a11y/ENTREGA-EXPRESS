export type WorkspaceId =
  | 'gerencial'
  | 'operaciones'
  | 'administracion'
  | 'conductores'
  | 'clientes_portal';

export type ModuleId =
  | 'inicio'
  | 'torre-control'
  | 'ia-logistica'
  | 'finanzas'
  | 'bodega'
  | 'cumplimiento'
  | 'compras-gastos'
  | 'app-conductor'
  | 'portal-clientes'
  | 'facturacion'
  | 'despachado'
  | 'pendiente'
  | 'vehiculos'
  | 'transportadoras'
  | 'clientes'
  | 'solicitud-vehiculo'
  | 'provision'
  | 'diferencias'
  | 'dashboard'
  | 'reportes'
  | 'recordatorios'
  | 'seguimiento'
  | 'mapas'
  | 'dialogo';

export type EstadoPedido =
  | 'Pendiente'
  | 'En Cargue'
  | 'En Tránsito'
  | 'En Sitio / Bodega'
  | 'Despachado'
  | 'Entregado'
  | 'Finalizado'
  | 'Anulado';

export interface FacturaParcial {
  numero?: string;
  factura?: string;
  valor?: string | number;
  facturado?: string | number;
  cajas?: string | number;
  peso?: string | number;
  transportadora?: string;
  transporte?: string | number;
  provision?: string;
}

export interface Pedido {
  id: string;
  solicitudNo?: string;
  fecha?: string;
  mes?: string;
  pv?: string;
  oc?: string;
  estado?: EstadoPedido | string;
  cliente?: string;
  origen?: string;
  ciudad_origen?: string;
  ciudad?: string;
  destino?: string;
  peso?: string | number;
  cajas?: string | number;
  subtotal?: string | number;
  venta?: string | number;
  facturado?: string | number;
  subtotalFacturado?: string | number;
  cajasFact?: string | number;
  cajasDespachadas?: string | number;
  pesoFact?: string | number;
  pesoDespachado?: string | number;
  difCajas?: string | number;
  difPeso?: string | number;
  difSubtotal?: string | number;
  factura?: string;
  facturas?: FacturaParcial[];
  transporte?: string | number;
  precioR1?: string | number;
  flete?: string | number;
  facturaProv?: string;
  transportadora?: string;
  placaVehiculo?: string;
  placa?: string;
  conductor?: string;
  telefono?: string;
  horaSalida?: string;
  fechaSalida?: string;
  fechaEntrega?: string;
  fechaDespacho?: string;
  fechaAjuste?: string;
  fechaEntrada?: string;
  horaLlegada?: string;
  horaCita?: string;
  fechaFactura?: string;
  observaciones?: string;
  saldoFinalizado?: boolean;
  // ERP Extensions (POD, Picking, RNDC, Routing, Reverse Logistics)
  estadoPicking?: 'Sin Iniciar' | 'En Picking' | 'Empacado' | 'Despachado' | string;
  recogidaConfirmada?: boolean;
  fechaRecogida?: string;
  entregaConfirmada?: boolean;
  fechaPOD?: string;
  podReceptor?: string;
  podFotoDataUrl?: string;
  podFirmaDataUrl?: string;
  manifiestoRNDC?: string;
  remesaNo?: string;
  modalidadTransporte?: string;
  devolucionMotivo?: string;
  estadoDevolucion?: 'Sin Devolución' | 'En Retorno' | 'Reingresado Bodega' | 'Cerrada' | string;
  createdAt?: number;
  updatedAt?: number;
}

export interface Transportadora {
  id: string;
  nombre: string;
  nit?: string;
  ciudad?: string;
  direccion?: string;
  contacto?: string;
  telefono?: string;
  correo?: string;
  costo?: string | number;
  tipoVinculo?: 'Propia' | 'Aliado / Tercero' | string;
  contratoHasta?: string;
  tarifaBaseKm?: string | number;
}

export interface Cliente {
  id: string;
  nombre: string;
  sucursales?: string;
  ciudad?: string;
  nit?: string;
  direccion?: string;
  zona?: string;
  ruta?: string;
  contacto?: string;
  celular?: string;
  fijo?: string;
  correo?: string;
  cita?: string;
  malla?: string[];
  obs?: string;
  tarifaAcordadaPct?: string | number;
  contratoVigenteHasta?: string;
  timestamp?: number;
}

export interface Novedad {
  id: string;
  titulo: string;
  descripcion: string;
  imageUrl?: string;
  tipo: string;
  pv?: string;
  cliente?: string;
  responsable?: string;
  estado: 'Abierta' | 'En Proceso' | 'Cerrada' | string;
  fecha: string;
  leida?: boolean;
  origenModulo?: 'Operaciones' | 'Conductor' | 'Portal Cliente' | string;
  devolucionCajas?: number;
  devolucionEstado?: 'Pendiente Retorno' | 'Recibido en Bodega' | 'Nota Crédito' | string;
  timestamp: number;
}

export interface Recordatorio {
  id: string;
  titulo: string;
  descripcion?: string;
  fecha: string;
  prioridad: 'Alta' | 'Media' | 'Baja' | string;
  estado: 'Pendiente' | 'Completado' | string;
  createdAt?: number;
}

export interface SolicitudVehiculoItem {
  pv: string;
  cliente: string;
  direccion: string;
  cajas: string;
  peso: string;
  valor: string;
}

export interface ParsedPDFData {
  pv: string;
  oc: string;
  cliente: string;
  ciudad: string;
  cajas: string;
  peso: string;
  subtotal: string;
  rawText?: string;
}

// --- New ERP Modules Entities ---

export interface VehiculoFlota {
  id: string;
  placa: string;
  propiedad: 'Propio' | 'Tercero';
  transportadora?: string;
  conductorHabitual?: string;
  telefonoConductor?: string;
  marcaModelo: string;
  tipoVehiculo: 'TURBO' | 'LIVIANO' | 'SENCILLO' | 'MULA' | 'PATINETA';
  capacidadKg: number;
  kilometrajeActual: number;
  disponibilidad: 'Disponible' | 'En Ruta' | 'En Mantenimiento';
  fechaVencSOAT: string;
  fechaVencRTM: string;
  fechaVencSeguro: string;
  polizaSeguro?: string;
  updatedAt?: number;
}

export interface MantenimientoOrden {
  id: string;
  vehiculoId?: string;
  placa: string;
  tipo: 'Preventivo' | 'Correctivo';
  taller: string;
  descripcion: string;
  repuestos?: string;
  costo: number;
  kilometraje: number;
  fechaProgramada: string;
  fechaEjecucion?: string;
  estado: 'Programado' | 'En Taller' | 'Completado';
  createdAt?: number;
}

export interface CombustibleCarga {
  id: string;
  fecha: string;
  placa: string;
  conductor?: string;
  estacion: string;
  galones: number;
  valorTotal: number;
  kilometraje: number;
  kmRecorridos?: number;
  createdAt?: number;
}

export interface PeajeGasto {
  id: string;
  fecha: string;
  placa: string;
  ruta: string;
  estacionPeaje: string;
  valor: number;
  pedidoPv?: string;
  conciliado: boolean;
  soporte?: string;
  createdAt?: number;
}

export interface BodegaItem {
  id: string;
  sku: string;
  codigoBarras: string;
  nombre: string;
  categoria: string;
  ubicacion: string;
  stockActual: number;
  stockMinimo: number;
  unidad: string;
  averiados: number;
  updatedAt?: number;
}

export interface BodegaMovimiento {
  id: string;
  fecha: string;
  tipo: 'Entrada' | 'Salida' | 'Picking' | 'Devolución' | 'Avería';
  sku: string;
  productoNombre: string;
  cantidad: number;
  ubicacion: string;
  pedidoPv?: string;
  responsable: string;
  observacion?: string;
  timestamp: number;
}

export interface FinanzaMovimiento {
  id: string;
  fecha: string;
  tipo:
    | 'Liquidación Viaje'
    | 'Anticipo Conductor'
    | 'Cuenta por Cobrar'
    | 'Cuenta por Pagar'
    | 'Nómina Operativa';
  concepto: string;
  tercero: string;
  pedidoPv?: string;
  placa?: string;
  valorBruto: number;
  deducciones: number;
  valorNeto: number;
  estado: 'Pendiente' | 'Aprobado' | 'Pagado' | 'Conciliado';
  observaciones?: string;
  timestamp: number;
}

export interface CompraOrden {
  id: string;
  fecha: string;
  numeroOC: string;
  proveedor: string;
  categoria: 'Repuestos' | 'Combustible / Lubricantes' | 'Insumos Bodega' | 'Seguros / Pólizas' | 'Servicios';
  descripcion: string;
  valorTotal: number;
  estado: 'Cotización' | 'Aprobada' | 'Recibida';
  createdAt?: number;
}

export interface DocumentoCumplimiento {
  id: string;
  entidadTipo:
    | 'Conductor'
    | 'Propietario'
    | 'Vehículo'
    | 'Transportadora'
    | 'Cliente'
    | 'Mercancía'
    | 'Orden Transporte'
    | 'Remesa'
    | 'Manifiesto RNDC';
  entidadNombre: string;
  documentoNombre: string;
  numeroDoc: string;
  modalidadRNDC: 'Carga General' | 'Terceros' | 'Flota Propia' | 'Paqueteo Urbano';
  fechaEmision: string;
  fechaVencimiento: string;
  obligatorioColombia: boolean;
  estado: 'Vigente' | 'Por Vencer' | 'Vencido' | 'Pendiente';
  urlAdjunto?: string;
  observaciones?: string;
  historialCambios?: string;
  updatedAt?: number;
}

export type AgentRoleId =
  | 'director'
  | 'rutas'
  | 'despachos'
  | 'flota'
  | 'financiero'
  | 'servicio'
  | 'auditoria';


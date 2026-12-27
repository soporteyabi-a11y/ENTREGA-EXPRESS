export type ModuleId =
  | 'inicio'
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

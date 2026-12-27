import * as XLSX from 'xlsx';
import type { Pedido, Cliente, Transportadora, Novedad } from '../types/logistics';

export const SOLD_STATUSES = ['Despachado', 'En Tránsito', 'En Sitio / Bodega', 'Entregado', 'Finalizado', 'En Cargue'];

export const MESES_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const MESES_CORTO = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

export function num(x: unknown): number {
  if (x === null || x === undefined || x === '') return 0;
  if (typeof x === 'number') return isNaN(x) ? 0 : x;
  let s = String(x).trim().replace(/[^\d.,-]/g, '');
  const dots = (s.match(/\./g) || []).length;
  const commas = (s.match(/,/g) || []).length;
  if (dots > 0 && commas > 0) {
    if (s.lastIndexOf('.') > s.lastIndexOf(',')) {
      s = s.replace(/,/g, '');
    } else {
      s = s.replace(/\./g, '').replace(',', '.');
    }
  } else if (dots > 1) {
    s = s.replace(/\./g, '');
  } else if (commas > 1) {
    s = s.replace(/,/g, '');
  } else if (dots === 1) {
    if (/\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  } else if (commas === 1) {
    s = s.replace(',', '.');
  }
  return Number(s) || 0;
}

export function fmt(x: number | string | undefined | null): string {
  const n = typeof x === 'number' ? x : num(x);
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtCOP(x: number | string | undefined | null): string {
  const n = Math.round(typeof x === 'number' ? x : num(x));
  return '$ ' + n.toLocaleString('es-CO');
}

export function normalizarTexto(t: string | undefined | null): string {
  if (!t) return '';
  return String(t)
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getMesEfectivo(d: Pedido): string {
  if (d.mes && d.mes.trim()) return d.mes.trim().toLowerCase();
  const fecha = d.fechaDespacho || d.fechaFactura || d.fecha || '';
  if (fecha && fecha.includes('-')) {
    const [year, month] = fecha.split('-');
    const idx = parseInt(month, 10) - 1;
    if (idx >= 0 && idx < 12) return `${MESES_ES[idx]} ${year}`;
  }
  return '';
}

export function getMesNombreDesdeFecha(fecha: string): string {
  if (!fecha || !fecha.includes('-')) {
    const now = new Date();
    return `${MESES_ES[now.getMonth()]} ${now.getFullYear()}`;
  }
  const [y, m] = fecha.split('-');
  const idx = parseInt(m, 10) - 1;
  if (idx >= 0 && idx < 12) return `${MESES_ES[idx]} ${y}`;
  return '';
}

/**
 * Clasificación automática de vehículo según peso en kg
 */
export type TipoVehiculo = 'TURBO' | 'LIVIANO' | 'SENCILLO' | 'MULA' | 'PATINETA' | 'MUY LIVIANO (< 4.5t)' | 'SOBREPESO (> 30t)' | 'DESCONOCIDO';

export function clasificarVehiculo(pesoStr: unknown): TipoVehiculo {
  const val = num(String(pesoStr || '').replace(/kg|t|tons/gi, '').trim());
  if (!val || isNaN(val)) return 'DESCONOCIDO';
  const toneladas = val / 1000;
  if (toneladas >= 4.5 && toneladas < 5) return 'TURBO';
  if (toneladas >= 5 && toneladas < 7) return 'LIVIANO';
  if (toneladas >= 7 && toneladas <= 10) return 'SENCILLO';
  if (toneladas > 10 && toneladas <= 18) return 'MULA';
  if (toneladas > 18 && toneladas <= 30) return 'PATINETA';
  if (toneladas < 4.5) return 'MUY LIVIANO (< 4.5t)';
  return 'SOBREPESO (> 30t)';
}

/**
 * Fórmula oficial Fredy Hernández: (Vlr Facturado × 3.5%) + (Math.ceil(Cajas) × $400)
 */
export function calcularFleteFredy(valorFacturado: number, cajas: number): number {
  const cajasEnteras = Math.ceil(Math.max(0, cajas));
  return Math.round(valorFacturado * 0.035 + cajasEnteras * 400);
}

export function esOperadorFredy(nombre: string | undefined | null): boolean {
  const up = (nombre || '').toUpperCase();
  return up.includes('FREDY') || up.includes('TRANSGLOBAL');
}

export function getFleteEfectivo(d: Pedido): number {
  if (esOperadorFredy(d.transportadora)) {
    const vlr = num(d.facturado) > 0 ? num(d.facturado) : num(d.subtotal);
    const cj = num(d.cajasFact) > 0 ? num(d.cajasFact) : num(d.cajas);
    if (vlr > 0 || cj > 0) {
      const stored = num(d.transporte || d.precioR1 || d.flete);
      return stored > 0 ? stored : calcularFleteFredy(vlr, cj);
    }
  }
  return num(d.transporte || d.precioR1 || d.flete || 0);
}

export function getRegionGeografica(ciudad: string | undefined | null): string {
  const s = normalizarTexto(ciudad);
  if (s.includes('ANTIOQUIA') || s.includes('MEDELLIN') || s.includes('ITAGUI') || s.includes('BELLO') || s.includes('ENVIGADO') || s.includes('SABANETA') || s.includes('RIONEGRO') || s.includes('APARTADO') || s.includes('ESTRELLA')) return 'ANTIOQUIA';
  if (s.includes('BUCARAMANGA') || s.includes('FLORIDABLANCA') || s.includes('GIRON') || s.includes('PIEDECUESTA') || s.includes('SANTANDER')) return 'BUCARAMANGA';
  if (s.includes('NEIVA') || s.includes('HUILA') || s.includes('PITALITO')) return 'NEIVA';
  if (s.includes('IBAGUE') || s.includes('TOLIMA') || s.includes('ESPINAL')) return 'IBAGUE';
  if (s.includes('BOGOTA') || s.includes('CUNDINAMARCA') || s.includes('SOACHA') || s.includes('CHIA') || s.includes('ZIPAQUIRA') || s.includes('FUNZA') || s.includes('MOSQUERA') || s.includes('MADRID') || s.includes('SIBERIA') || s.includes('CAJICA') || s.includes('FACATATIVA')) return 'BOGOTA';
  if (s.includes('BARRANQUILLA') || s.includes('SOLEDAD') || s.includes('ATLANTICO') || s.includes('MALAMBO') || s.includes('PUERTO COLOMBIA') || s.includes('GALAPA')) return 'BARRANQUILLA';
  if (s.includes('CARTAGENA') || s.includes('BOLIVAR') || s.includes('TURBACO')) return 'CARTAGENA';
  if (s.includes('YUMBO') || s.includes('ACOPI')) return 'YUMBO';
  if (s.includes('CALI') || s.includes('VALLE') || s.includes('JAMUNDI') || s.includes('PALMIRA') || s.includes('CANDELARIA') || s.includes('TULUA') || s.includes('CARTAGO') || s.includes('BUENAVENTURA')) return 'CALI';
  return 'CALI';
}

export const COORDENADAS_CIUDADES: Record<string, [number, number]> = {
  'YUMBO': [3.5311, -76.4911],
  'CALI': [3.4516, -76.5320],
  'ACOPI': [3.5181, -76.4981],
  'ACOPI-YUMBO': [3.5181, -76.4981],
  'BOGOTA': [4.7110, -74.0721],
  'MEDELLIN': [6.2442, -75.5812],
  'ANTIOQUIA': [6.2442, -75.5812],
  'BARRANQUILLA': [10.9639, -74.7964],
  'BUCARAMANGA': [7.1254, -73.1198],
  'NEIVA': [2.9273, -75.2819],
  'IBAGUE': [4.4389, -75.2322],
  'CARTAGENA': [10.3910, -75.4794],
  'PASTO': [1.2136, -77.2811],
  'POPAYAN': [2.4419, -76.6063],
  'PEREIRA': [4.8133, -75.6961],
  'MANIZALES': [5.0689, -75.5174],
  'ARMENIA': [4.5339, -75.6811],
  'CUCUTA': [7.8939, -72.5078],
  'MONTERIA': [8.7480, -75.8810],
  'SANTA MARTA': [11.2404, -74.1990],
  'VALLEDUPAR': [10.4631, -73.2532],
  'VILLAVICENCIO': [4.1420, -73.6266],
  'TUNJA': [5.5353, -73.3678],
  'FLORENCIA': [1.6144, -75.6062],
  'SINCELEJO': [9.3047, -75.3978],
  'RIOHACHA': [11.5444, -72.9069],
  'QUIBDO': [5.6983, -76.6583],
  'YOPAL': [5.3378, -72.3958],
  'MOCOA': [1.1478, -76.6481],
  'PALMIRA': [3.5394, -76.3036],
  'TULUA': [4.0847, -76.1954],
  'SOACHA': [4.5794, -74.2168],
  'FUNZA': [4.7164, -74.2120],
  'MOSQUERA': [4.7059, -74.2302],
  'ITAGUI': [6.1846, -75.5991],
};

export function resolverCoordenadas(ciudad: string | undefined | null): [number, number] {
  const norm = normalizarTexto(ciudad);
  if (COORDENADAS_CIUDADES[norm]) return COORDENADAS_CIUDADES[norm];
  for (const [key, coords] of Object.entries(COORDENADAS_CIUDADES)) {
    if (norm.includes(key) || key.includes(norm)) {
      return coords;
    }
  }
  const region = getRegionGeografica(ciudad);
  return COORDENADAS_CIUDADES[region] || COORDENADAS_CIUDADES['BOGOTA'];
}

export function calcularDistanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(pin.trim());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function getNextSolicitudNo(pedidos: Pedido[]): string {
  let maxNumber = 1000;
  pedidos.forEach((obj) => {
    const g = String(obj.solicitudNo || obj.pv || obj.id || '');
    const match = g.match(/\d+/);
    if (match && g.startsWith('SOL-')) {
      const n = parseInt(match[0], 10);
      if (n > maxNumber) maxNumber = n;
    }
  });
  return `SOL-${maxNumber + 1}`;
}

export function buildWhatsAppClienteMsg(d: Pedido): string {
  return (
    `*CENTRAL LOGÍSTICA - REPORTE DE DESPACHO*\n\n` +
    `Estimado cliente *${d.cliente}*,\n\n` +
    `Le informamos que su pedido ha sido despachado y se encuentra en ruta.\n\n` +
    `*Detalles del Envío:*\n` +
    `• *Solicitud:* ${d.solicitudNo || 'S/N'}\n` +
    `• *Orden de Compra:* ${d.oc || 'N/A'}\n` +
    `• *Pedido de Venta (PV):* ${d.pv || 'N/A'}\n` +
    `• *Ciudad Destino:* ${d.ciudad || 'N/A'}\n` +
    `• *Cajas:* ${d.cajas || 0}\n` +
    `• *Peso:* ${d.peso || '0 kg'}\n\n` +
    `*Información de Transporte:*\n` +
    `• *Operador Logístico:* ${d.transportadora || 'N/A'}\n` +
    `• *Vehículo Placa:* ${d.placaVehiculo || 'N/A'}\n` +
    `• *Conductor:* ${d.conductor || 'N/A'}\n` +
    `• *Hora Salida:* ${d.horaSalida || 'N/A'}\n\n` +
    `Agradecemos su confianza. Quedamos a su entera disposición.`
  );
}

export function buildWhatsAppConductorMsg(d: Pedido): string {
  return (
    `*CENTRAL LOGÍSTICA - INSTRUCCIONES DE VIAJE*\n\n` +
    `Estimado conductor *${d.conductor || 'N/A'}*,\n\n` +
    `Se le ha asignado la siguiente ruta de despacho:\n\n` +
    `*Datos del Despacho:*\n` +
    `• *Placa Vehículo:* ${d.placaVehiculo || 'N/A'}\n` +
    `• *Cliente:* ${d.cliente || 'N/A'}\n` +
    `• *Ciudad Destino:* ${d.ciudad || 'N/A'}\n` +
    `• *Cajas:* ${d.cajas || 0}\n` +
    `• *Peso:* ${d.peso || '0 kg'}\n` +
    `• *Hora Salida:* ${d.horaSalida || 'N/A'}\n\n` +
    `*Instrucciones de Reporte:*\n` +
    `Por favor reportar novedades en el camino y al llegar al destino enviar una foto del soporte firmado y sellado.\n\n` +
    `¡Buen viaje y conduzca con precaución!`
  );
}

export function exportPedidosExcel(arrayDatos: Pedido[], nombreArchivo: string): boolean {
  if (arrayDatos.length === 0) return false;
  const datosExcel = arrayDatos.map((d) => {
    const vlrBilled = num(d.facturado) || num(d.subtotal);
    const costTransp = getFleteEfectivo(d);
    const pctFinal = vlrBilled > 0 ? ((costTransp / vlrBilled) * 100).toFixed(2) : '0.00';
    return {
      Fecha: d.fecha || '',
      Mes: d.mes || '',
      PV: d.pv || '',
      OC: d.oc || '',
      Factura: d.factura || '',
      Cliente: d.cliente || '',
      Ciudad: d.ciudad || '',
      Teléfono: d.telefono || '',
      'Subtotal ($)': num(d.subtotal),
      'Valor Facturado ($)': num(d.facturado),
      'Dif. Subtotal ($)': num(d.difSubtotal),
      'Cajas PV': Number(d.cajas) || 0,
      'Cajas Facturadas': num(d.cajasFact) || 0,
      'Dif. Cajas': num(d.difCajas) || 0,
      'Peso PV (kg)': num(d.peso) || 0,
      'Peso Facturado (kg)': num(d.pesoFact) || 0,
      'Dif. Peso': num(d.difPeso) || 0,
      Transportadora: d.transportadora || '',
      'Costo Transporte ($)': costTransp,
      'Fact. Provisión': d.facturaProv || '',
      '% Logístico': parseFloat(pctFinal),
      'Placa Vehículo': d.placaVehiculo || '',
      Conductor: d.conductor || '',
      'Hora Llegada': d.horaLlegada || '',
      'Hora Salida': d.horaSalida || '',
      Estado: d.estado || '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(datosExcel);
  const headerRow = Object.keys(datosExcel[0]);
  const moneyCols = [
    'Subtotal ($)',
    'Valor Facturado ($)',
    'Dif. Subtotal ($)',
    'Costo Transporte ($)',
    'Peso PV (kg)',
    'Peso Facturado (kg)',
    'Dif. Peso',
  ];
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
  for (let R = 1; R <= range.e.r; R++) {
    headerRow.forEach((col, C) => {
      const cellRef = XLSX.utils.encode_cell({ r: R, c: C });
      if (!ws[cellRef]) return;
      if (moneyCols.includes(col)) ws[cellRef].z = '#,##0.00';
      if (col === '% Logístico') ws[cellRef].z = '0.00"%"';
    });
  }
  ws['!cols'] = headerRow.map((h) => ({ wch: Math.max(h.length + 2, 14) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Registros');
  const fecha = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `${nombreArchivo}_${fecha}.xlsx`);
  return true;
}

export function exportProvisionesExcel(items: Pedido[]): boolean {
  if (items.length === 0) return false;
  const rows = items.map((d) => ({
    'Solicitud / PV': d.solicitudNo || d.pv || '',
    PV: d.pv || '',
    OC: d.oc || '',
    Factura: d.factura || '',
    Cliente: d.cliente || '',
    Ciudad: d.ciudad || '',
    Mes: d.mes || '',
    Transportadora: d.transportadora || '',
    'Costo Flete ($)': getFleteEfectivo(d),
    'Factura Provisión': esOperadorFredy(d.transportadora) ? 'N/A' : d.facturaProv || 'PENDIENTE',
    Estado: d.estado || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = Object.keys(rows[0]).map((h) => ({ wch: Math.max(h.length + 2, 15) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Provisiones');
  XLSX.writeFile(wb, `PROVISIONES_${new Date().toISOString().slice(0, 10)}.xlsx`);
  return true;
}

export function downloadJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportFullBackupJson(payload: {
  pedidos: Pedido[];
  transportadoras: Transportadora[];
  clientes: Cliente[];
  novedades: Novedad[];
}): void {
  downloadJson(
    {
      export_date: new Date().toISOString(),
      ...payload,
    },
    `BACKUP_LATIN_PRODUCTS_${new Date().toISOString().split('T')[0]}.json`
  );
}

export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ParsedPDFData } from '../types/logistics';
import { num } from './utils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const KEYWORDS = [
  'Zona', 'Principal', 'Cliente', 'Vendedor', 'Ciudad', 'Bodega', 'Sucursal',
  'Razón', 'Nit', 'Fecha', 'Teléfono', 'Tel', 'Tel.', 'Celular', 'Cel', 'Dirección',
];

function isKeyword(str: string): boolean {
  if (!str) return false;
  const clean = str.replace(/[:\s.]/g, '').toLowerCase();
  return KEYWORDS.some((k) => k.replace(/[:\s.]/g, '').toLowerCase() === clean);
}

export function parseOrderText(t: string): ParsedPDFData {
  let ocValue = '';
  let pvValue = '';

  // 1. Extract PV (Pedido de Venta) avoiding 10-digit SAP PO numbers (starting with 45)
  const pvDirectMatch = t.match(/PV\s*:?\s*(\d{3,6})\b/i);
  if (pvDirectMatch) pvValue = pvDirectMatch[1];

  const allPVMatches = [...t.matchAll(/(?:PV|Pedido|Venta|No\.)\s*:?\s*([A-Z0-9]+)/gi)];
  for (const m of allPVMatches) {
    const numStr = m[1];
    if (numStr.startsWith('45') && numStr.length >= 8) {
      if (!ocValue) ocValue = numStr;
      continue;
    }
    if (!pvValue && /^\d{3,6}$/.test(numStr)) {
      pvValue = numStr;
    }
  }

  if (!pvValue) {
    const genericMatches = [...t.matchAll(/\b(\d{4,6})\b/g)];
    for (const m of genericMatches) {
      const val = parseInt(m[1], 10);
      if (val >= 1000 && val <= 99999 && val !== 2024 && val !== 2025 && val !== 2026) {
        pvValue = m[1];
        break;
      }
    }
  }

  // 2. Extract OC (Orden de Compra)
  if (!ocValue) {
    const explicitOC = t.match(/(OC-[A-Z0-9-]{5,})/i);
    if (explicitOC) ocValue = explicitOC[1].trim();
  }
  if (!ocValue) {
    const commonLabels = t.match(/(?:OC|Orden de Compra|Pedido Cliente)[:\s]+([A-Z0-9-/]{5,})/i);
    if (commonLabels) ocValue = commonLabels[1].trim();
  }
  if (!ocValue) {
    const sapMatches = t.match(/\b(45\d{8})\b/);
    if (sapMatches) ocValue = sapMatches[1];
  }
  if (!ocValue) {
    const obsMatch = t.match(/Observaciones:?\s*([A-Z0-9-/]{5,})/i);
    if (obsMatch) {
      const candidate = obsMatch[1].trim();
      if (!isKeyword(candidate) && /\d/.test(candidate)) ocValue = candidate;
    }
  }
  if (!ocValue) {
    const pureDigitsOC = t.match(/\b\d{8}\b/);
    if (pureDigitsOC) ocValue = pureDigitsOC[0];
  }

  // 3. Ciudad / Destino
  let ciudad = '';
  const ciudadMatch = t.match(
    /(?:Ciudad|Destino|Lugar Entrega)[:\s]+([A-Z\s]+?)(?=\s+(?:Bodega|NIT|Tel|Vendedor|OC|Sucursal|Direcci[óo]n|$|\n|\r))/i
  );
  if (ciudadMatch && !isKeyword(ciudadMatch[1].trim())) {
    ciudad = ciudadMatch[1].trim();
  } else {
    const regions = ['ANTIOQUIA', 'MEDELLIN', 'CALI', 'BOGOTA', 'BARRANQUILLA', 'BUCARAMANGA', 'NEIVA', 'IBAGUE', 'YUMBO', 'CARTAGENA', 'PEREIRA'];
    for (const r of regions) {
      if (t.toUpperCase().includes(r)) {
        ciudad = r;
        break;
      }
    }
  }

  // 4. Subtotal
  const subtotalMatch = t.match(/(?:Subtotal|Total Venta|Vlr\.?\s*Bruto|Valor Neto|Neto|Valor|Total|Valor Total)\s*\$?\s*([0-9.,]{5,})/i);
  const subtotal = subtotalMatch ? String(num(subtotalMatch[1])) : '';

  // 5. Cajas & Peso
  let cajas = '';
  let peso = '';
  const matchDirecto = t.match(/Cajas\s+([\d.,]+)\s+Peso\s+([\d.,]+)/i);
  const combinedMatch = t.match(/Cajas\s+Peso\s+([0-9.,]+)\s+([0-9.,]+)/i);
  if (matchDirecto) {
    cajas = num(matchDirecto[1]).toFixed(2);
    peso = num(matchDirecto[2]).toFixed(2);
  } else if (combinedMatch) {
    const val1 = num(combinedMatch[1]);
    const val2 = num(combinedMatch[2]);
    if (val1 > val2) {
      peso = val1.toFixed(2);
      cajas = val2.toFixed(2);
    } else {
      peso = val2.toFixed(2);
      cajas = val1.toFixed(2);
    }
  } else {
    const cajasMatch = t.match(/Cajas\s+([\d.,]+)/i);
    if (cajasMatch) cajas = num(cajasMatch[1]).toFixed(2);
    const pesoMatch = t.match(/Peso\s+([0-9.,]+)/i);
    if (pesoMatch) peso = num(pesoMatch[1]).toFixed(2);
  }

  // 6. Cliente
  let clienteTexto = '';
  const clienteConTel = t.match(/Cliente:?\s*(?:Teléfono|Tel|Celular|Cel)?[:\s.]*\d*\s*([A-Z0-9\s.&]{3,})/i);
  if (clienteConTel) {
    const candidate = clienteConTel[1].trim();
    if (!isKeyword(candidate)) clienteTexto = candidate;
  }
  if (!clienteTexto || clienteTexto.length < 3 || isKeyword(clienteTexto)) {
    const clienteAlt = t.match(/Cliente:?\s*([A-Z\s.&]{3,})/i);
    if (clienteAlt && !isKeyword(clienteAlt[1].trim())) {
      clienteTexto = clienteAlt[1].trim();
    }
  }
  if (clienteTexto.toUpperCase().startsWith('TEL') && clienteTexto.length < 10) {
    clienteTexto = '';
  }

  const textUpper = t.toUpperCase();
  if (textUpper.includes('OLIMPICA') || textUpper.includes('DROGURIAS') || textUpper.includes('DROGUERIAS')) {
    clienteTexto = 'SUPERTIENDAS Y DROGUERIAS OLIMPICA';
  } else if (textUpper.includes('PLAN B') || textUpper.includes('PLAN-B')) {
    clienteTexto = 'PLAN B INVESTMENTS SAS';
  } else if (textUpper.includes('FLORALIA')) {
    clienteTexto = 'COMERCIALIZADORA FLORALIA SA';
  }

  return {
    pv: pvValue,
    oc: ocValue,
    cliente: clienteTexto,
    ciudad,
    cajas,
    peso,
    subtotal,
    rawText: t,
  };
}

export async function parseOrderPdfFile(file: File): Promise<ParsedPDFData> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map((item) => ('str' in item ? item.str : ''));
    fullText += strings.join(' ') + '\n';
  }
  return parseOrderText(fullText);
}

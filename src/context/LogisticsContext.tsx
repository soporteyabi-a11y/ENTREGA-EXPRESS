import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  onSnapshot,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp,
  runTransaction,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type {
  Pedido,
  Transportadora,
  Cliente,
  Novedad,
  Recordatorio,
  EstadoPedido,
  VehiculoFlota,
  MantenimientoOrden,
  CombustibleCarga,
  PeajeGasto,
  BodegaItem,
  BodegaMovimiento,
  FinanzaMovimiento,
  CompraOrden,
  DocumentoCumplimiento,
} from '../types/logistics';
import {
  num,
  fmt,
  hashPin,
  getMesNombreDesdeFecha,
  calcularFleteFredy,
  esOperadorFredy,
} from '../lib/utils';

export interface ToastMessage {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

interface LogisticsContextValue {
  user: User | null;
  authReady: boolean;
  dbConnected: boolean;
  pedidos: Pedido[];
  transportadoras: Transportadora[];
  clientes: Cliente[];
  novedades: Novedad[];
  recordatorios: Recordatorio[];

  // ERP Collections
  vehiculosFlota: VehiculoFlota[];
  mantenimientos: MantenimientoOrden[];
  combustibleCargas: CombustibleCarga[];
  peajesGastos: PeajeGasto[];
  bodegaItems: BodegaItem[];
  bodegaMovimientos: BodegaMovimiento[];
  finanzasMovimientos: FinanzaMovimiento[];
  comprasOrdenes: CompraOrden[];
  documentosCumplimiento: DocumentoCumplimiento[];

  toasts: ToastMessage[];
  notify: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;

  // Pedidos CRUD & Repairs
  savePedido: (id: string | null, data: Partial<Pedido>) => Promise<string>;
  deletePedido: (id: string, motivo?: string) => Promise<void>;
  updateEstadoPedido: (id: string, estado: EstadoPedido | string) => Promise<void>;
  verificarPinYAnular: (id: string, pin: string, motivo: string) => Promise<{ ok: boolean; error?: string; responsable?: string }>;
  repararMesesInconsistentes: () => Promise<number>;
  repararTodoDespacho: () => Promise<number>;
  recalcularFletesFredy: (items: Pedido[]) => Promise<number>;

  // Transportadoras
  saveTransportadora: (id: string | null, data: Omit<Transportadora, 'id'>) => Promise<void>;
  deleteTransportadora: (id: string) => Promise<void>;
  limpiarDuplicadosTransportadoras: () => Promise<number>;

  // Clientes
  saveCliente: (id: string | null, data: Omit<Cliente, 'id'>) => Promise<void>;
  deleteCliente: (id: string) => Promise<void>;

  // Novedades
  saveNovedad: (id: string | null, data: Omit<Novedad, 'id'>) => Promise<void>;
  deleteNovedad: (id: string) => Promise<void>;
  marcarLeidaNovedad: (id: string, current: boolean) => Promise<void>;
  cerrarNovedad: (id: string) => Promise<void>;

  // Recordatorios
  saveRecordatorio: (id: string | null, data: Omit<Recordatorio, 'id'>) => Promise<void>;
  deleteRecordatorio: (id: string) => Promise<void>;
  toggleRecordatorio: (id: string, currentEstado: string) => Promise<void>;

  // Solicitud Vehículo
  obtenerSiguienteSolVehiculoNo: () => Promise<number>;
  registrarSolicitudVehiculo: (data: {
    numero: number;
    numeroFormato: string;
    fecha: string;
    transportadora: string;
    totalValor: string;
  }) => Promise<void>;

  // ERP CRUD Helpers
  saveVehiculoFlota: (id: string | null, data: Omit<VehiculoFlota, 'id'>) => Promise<void>;
  deleteVehiculoFlota: (id: string) => Promise<void>;

  saveMantenimiento: (id: string | null, data: Omit<MantenimientoOrden, 'id'>) => Promise<void>;
  deleteMantenimiento: (id: string) => Promise<void>;

  saveCombustible: (id: string | null, data: Omit<CombustibleCarga, 'id'>) => Promise<void>;
  deleteCombustible: (id: string) => Promise<void>;

  savePeaje: (id: string | null, data: Omit<PeajeGasto, 'id'>) => Promise<void>;
  deletePeaje: (id: string) => Promise<void>;

  saveBodegaItem: (id: string | null, data: Omit<BodegaItem, 'id'>) => Promise<void>;
  deleteBodegaItem: (id: string) => Promise<void>;
  registrarMovimientoBodega: (data: Omit<BodegaMovimiento, 'id'>) => Promise<void>;

  saveFinanza: (id: string | null, data: Omit<FinanzaMovimiento, 'id'>) => Promise<void>;
  deleteFinanza: (id: string) => Promise<void>;

  saveCompra: (id: string | null, data: Omit<CompraOrden, 'id'>) => Promise<void>;
  deleteCompra: (id: string) => Promise<void>;

  saveDocumentoCumplimiento: (id: string | null, data: Omit<DocumentoCumplimiento, 'id'>) => Promise<void>;
  deleteDocumentoCumplimiento: (id: string) => Promise<void>;
}

const LogisticsContext = createContext<LogisticsContextValue | null>(null);

export const LogisticsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dbConnected, setDbConnected] = useState(false);

  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [transportadoras, setTransportadoras] = useState<Transportadora[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [novedades, setNovedades] = useState<Novedad[]>([]);
  const [recordatorios, setRecordatorios] = useState<Recordatorio[]>([]);

  const [vehiculosFlota, setVehiculosFlota] = useState<VehiculoFlota[]>([]);
  const [mantenimientos, setMantenimientos] = useState<MantenimientoOrden[]>([]);
  const [combustibleCargas, setCombustibleCargas] = useState<CombustibleCarga[]>([]);
  const [peajesGastos, setPeajesGastos] = useState<PeajeGasto[]>([]);
  const [bodegaItems, setBodegaItems] = useState<BodegaItem[]>([]);
  const [bodegaMovimientos, setBodegaMovimientos] = useState<BodegaMovimiento[]>([]);
  const [finanzasMovimientos, setFinanzasMovimientos] = useState<FinanzaMovimiento[]>([]);
  const [comprasOrdenes, setComprasOrdenes] = useState<CompraOrden[]>([]);
  const [documentosCumplimiento, setDocumentosCumplimiento] = useState<DocumentoCumplimiento[]>([]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-4), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) {
      setPedidos([]);
      setTransportadoras([]);
      setClientes([]);
      setNovedades([]);
      setRecordatorios([]);
      setVehiculosFlota([]);
      setMantenimientos([]);
      setCombustibleCargas([]);
      setPeajesGastos([]);
      setBodegaItems([]);
      setBodegaMovimientos([]);
      setFinanzasMovimientos([]);
      setComprasOrdenes([]);
      setDocumentosCumplimiento([]);
      setDbConnected(false);
      return;
    }

    const unsubPedidos = onSnapshot(
      collection(db, 'pedidos'),
      (snap) => {
        const list: Pedido[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Pedido, 'id'>) }));
        list.sort((a, b) => {
          const na = parseInt(String(a.pv || '').replace(/\D/g, ''), 10) || 0;
          const nb = parseInt(String(b.pv || '').replace(/\D/g, ''), 10) || 0;
          return nb - na;
        });
        setPedidos(list);
        setDbConnected(true);
      },
      (err) => {
        console.error('Error syncing pedidos:', err);
        setDbConnected(false);
        notify('Error de conexión con pedidos en Firestore', 'error');
      }
    );

    const unsubTrans = onSnapshot(
      collection(db, 'transportadoras'),
      (snap) => {
        const list: Transportadora[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Transportadora, 'id'>) }))
          .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
        setTransportadoras(list);
      },
      (err) => console.error('Error syncing transportadoras:', err)
    );

    const unsubCli = onSnapshot(
      collection(db, 'clientes'),
      (snap) => {
        const list: Cliente[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Cliente, 'id'>) }))
          .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
        setClientes(list);
      },
      (err) => console.error('Error syncing clientes:', err)
    );

    const unsubNov = onSnapshot(
      query(collection(db, 'novedades'), orderBy('timestamp', 'desc')),
      (snap) => {
        setNovedades(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Novedad, 'id'>) })));
      },
      (err) => console.error('Error syncing novedades:', err)
    );

    const unsubRec = onSnapshot(
      collection(db, 'recordatorios'),
      (snap) => {
        const list: Recordatorio[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Recordatorio, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setRecordatorios(list);
      },
      (err) => console.error('Error syncing recordatorios:', err)
    );

    const unsubFlota = onSnapshot(
      collection(db, 'vehiculos_flota'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<VehiculoFlota, 'id'>) }))
          .sort((a, b) => (a.placa || '').localeCompare(b.placa || ''));
        setVehiculosFlota(list);
      },
      (err) => console.error('Error syncing vehiculos_flota:', err)
    );

    const unsubMant = onSnapshot(
      collection(db, 'mantenimientos'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MantenimientoOrden, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setMantenimientos(list);
      },
      (err) => console.error('Error syncing mantenimientos:', err)
    );

    const unsubComb = onSnapshot(
      collection(db, 'combustible_cargas'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CombustibleCarga, 'id'>) }))
          .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
        setCombustibleCargas(list);
      },
      (err) => console.error('Error syncing combustible_cargas:', err)
    );

    const unsubPeajes = onSnapshot(
      collection(db, 'peajes_gastos'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PeajeGasto, 'id'>) }))
          .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
        setPeajesGastos(list);
      },
      (err) => console.error('Error syncing peajes_gastos:', err)
    );

    const unsubBodega = onSnapshot(
      collection(db, 'bodega_inventario'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BodegaItem, 'id'>) }))
          .sort((a, b) => (a.sku || '').localeCompare(b.sku || ''));
        setBodegaItems(list);
      },
      (err) => console.error('Error syncing bodega_inventario:', err)
    );

    const unsubBodegaMov = onSnapshot(
      collection(db, 'bodega_movimientos'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BodegaMovimiento, 'id'>) }))
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        setBodegaMovimientos(list);
      },
      (err) => console.error('Error syncing bodega_movimientos:', err)
    );

    const unsubFin = onSnapshot(
      collection(db, 'finanzas_movimientos'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FinanzaMovimiento, 'id'>) }))
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        setFinanzasMovimientos(list);
      },
      (err) => console.error('Error syncing finanzas_movimientos:', err)
    );

    const unsubComp = onSnapshot(
      collection(db, 'compras_ordenes'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CompraOrden, 'id'>) }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setComprasOrdenes(list);
      },
      (err) => console.error('Error syncing compras_ordenes:', err)
    );

    const unsubDocs = onSnapshot(
      collection(db, 'documentos_cumplimiento'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentoCumplimiento, 'id'>) }))
          .sort((a, b) => (a.fechaVencimiento || '9999').localeCompare(b.fechaVencimiento || '9999'));
        setDocumentosCumplimiento(list);
      },
      (err) => console.error('Error syncing documentos_cumplimiento:', err)
    );

    return () => {
      unsubPedidos();
      unsubTrans();
      unsubCli();
      unsubNov();
      unsubRec();
      unsubFlota();
      unsubMant();
      unsubComb();
      unsubPeajes();
      unsubBodega();
      unsubBodegaMov();
      unsubFin();
      unsubComp();
      unsubDocs();
    };
  }, [user, notify]);

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const savePedido = async (id: string | null, data: Partial<Pedido>): Promise<string> => {
    if (id) {
      await setDoc(doc(db, 'pedidos', id), { ...data, updatedAt: Date.now() }, { merge: true });
      return id;
    } else {
      const ref = await addDoc(collection(db, 'pedidos'), {
        ...data,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      return ref.id;
    }
  };

  const registrarAuditoria = async (
    accion: string,
    coleccion: string,
    documentoId: string,
    detalle: string
  ) => {
    try {
      await addDoc(collection(db, 'auditoria_eventos'), {
        accion,
        coleccion,
        documentoId,
        detalle,
        actorUid: user?.uid || 'anon',
        actorEmail: user?.email || '',
        timestamp: Date.now(),
      });
    } catch (err) {
      console.error('Error registrando auditoria_eventos:', err);
    }
  };

  const deletePedido = async (id: string, motivo?: string) => {
    const target = pedidos.find((p) => p.id === id);
    await registrarAuditoria(
      'DELETE_PEDIDO',
      'pedidos',
      id,
      `PV: ${target?.pv || target?.solicitudNo || id} | Cliente: ${target?.cliente || '-'} | Motivo: ${motivo || 'Sin especificar'}`
    );
    await deleteDoc(doc(db, 'pedidos', id));
  };

  const updateEstadoPedido = async (id: string, estado: EstadoPedido | string) => {
    await updateDoc(doc(db, 'pedidos', id), { estado, updatedAt: Date.now() });
  };

  const verificarPinYAnular = async (id: string, pin: string, motivo: string) => {
    let responsable = '';
    const idToken = await user?.getIdToken();

    // 1. Validate against server-side ADMIN_PIN_CODES if configured
    if (idToken) {
      try {
        const resp = await fetch('/api/security/verify-pin', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ pin }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          responsable?: string;
          error?: string;
          fallbackToFirestore?: boolean;
        };
        if (resp.status === 429 || (resp.status === 403 && !data.fallbackToFirestore)) {
          return { ok: false, error: data.error || 'PIN de autorización incorrecto.' };
        }
        if (data.ok) {
          responsable = data.responsable || user?.email || 'Autorizado';
        }
      } catch {
        // Proceed to Firestore hash lookup if backend call is unreachable
      }
    }

    // 2. Read-only lookup against existing seguridad_pines hashes in Firestore
    if (!responsable) {
      const hashedInput = await hashPin(pin);
      const pinDoc = await getDoc(doc(db, 'seguridad_pines', hashedInput));
      if (!pinDoc.exists() || pinDoc.data()?.activo === false) {
        return { ok: false, error: 'PIN de autorización incorrecto o no configurado.' };
      }
      responsable = pinDoc.data()?.nombre || 'Autorizado';
    }

    const target = pedidos.find((p) => p.id === id);
    const fechaHora = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });
    const nuevaNota = `\n[ANULADO - Fecha: ${fechaHora} - Responsable: ${responsable} - Motivo: ${motivo}]`;
    await updateDoc(doc(db, 'pedidos', id), {
      estado: 'Anulado',
      observaciones: (target?.observaciones || '') + nuevaNota,
      updatedAt: Date.now(),
    });
    await registrarAuditoria(
      'ANULAR_PEDIDO',
      'pedidos',
      id,
      `PV: ${target?.pv || target?.solicitudNo || id} | Autorizó: ${responsable} | Motivo: ${motivo}`
    );
    return { ok: true, responsable };
  };

  const repararMesesInconsistentes = async () => {
    let count = 0;
    for (const p of pedidos) {
      const fechaRef = p.fechaDespacho || p.fechaFactura || p.fecha || '';
      if (!fechaRef) continue;
      const expectedMes = getMesNombreDesdeFecha(fechaRef);
      if (expectedMes && (p.mes || '').toLowerCase().trim() !== expectedMes) {
        await updateDoc(doc(db, 'pedidos', p.id), { mes: expectedMes });
        count++;
      }
    }
    return count;
  };

  const repararTodoDespacho = async () => {
    let count = 0;
    for (const p of pedidos) {
      const updates: Partial<Pedido> = {};
      if (p.estado === 'Pendiente' && (num(p.facturado) > 0 || (p.factura && p.factura.trim() !== ''))) {
        updates.estado = 'Despachado';
      }
      if (!p.mes && p.fecha) {
        updates.mes = getMesNombreDesdeFecha(p.fecha);
      }
      if (Object.keys(updates).length > 0) {
        await updateDoc(doc(db, 'pedidos', p.id), updates);
        count++;
      }
    }
    return count;
  };

  const recalcularFletesFredy = async (items: Pedido[]) => {
    let count = 0;
    for (const d of items) {
      if (!esOperadorFredy(d.transportadora)) continue;
      const vlr = num(d.facturado) > 0 ? num(d.facturado) : num(d.subtotal);
      const cj = num(d.cajasFact) > 0 ? num(d.cajasFact) : num(d.cajas);
      const flete = calcularFleteFredy(vlr, cj);
      await updateDoc(doc(db, 'pedidos', d.id), {
        transporte: fmt(flete),
        precioR1: String(flete),
        updatedAt: Date.now(),
      });
      count++;
    }
    return count;
  };

  const saveTransportadora = async (id: string | null, data: Omit<Transportadora, 'id'>) => {
    if (id) await updateDoc(doc(db, 'transportadoras', id), data);
    else await addDoc(collection(db, 'transportadoras'), data);
  };

  const deleteTransportadora = async (id: string) => {
    await deleteDoc(doc(db, 'transportadoras', id));
  };

  const limpiarDuplicadosTransportadoras = async () => {
    const seen = new Set<string>();
    let removed = 0;
    for (const t of transportadoras) {
      const key = (t.nombre || '').trim().toUpperCase();
      if (seen.has(key)) {
        await deleteDoc(doc(db, 'transportadoras', t.id));
        removed++;
      } else {
        seen.add(key);
      }
    }
    return removed;
  };

  const saveCliente = async (id: string | null, data: Omit<Cliente, 'id'>) => {
    if (id) await updateDoc(doc(db, 'clientes', id), data);
    else await addDoc(collection(db, 'clientes'), { ...data, timestamp: Date.now() });
  };

  const deleteCliente = async (id: string) => {
    await deleteDoc(doc(db, 'clientes', id));
  };

  const saveNovedad = async (id: string | null, data: Omit<Novedad, 'id'>) => {
    if (id) await updateDoc(doc(db, 'novedades', id), data);
    else await addDoc(collection(db, 'novedades'), { ...data, leida: false, timestamp: Date.now() });
  };

  const deleteNovedad = async (id: string) => {
    await deleteDoc(doc(db, 'novedades', id));
  };

  const marcarLeidaNovedad = async (id: string, current: boolean) => {
    await updateDoc(doc(db, 'novedades', id), { leida: !current });
  };

  const cerrarNovedad = async (id: string) => {
    await updateDoc(doc(db, 'novedades', id), { estado: 'Cerrada', leida: true });
  };

  const saveRecordatorio = async (id: string | null, data: Omit<Recordatorio, 'id'>) => {
    if (id) await updateDoc(doc(db, 'recordatorios', id), data);
    else await addDoc(collection(db, 'recordatorios'), { ...data, createdAt: Date.now() });
  };

  const deleteRecordatorio = async (id: string) => {
    await deleteDoc(doc(db, 'recordatorios', id));
  };

  const toggleRecordatorio = async (id: string, currentEstado: string) => {
    const next = currentEstado === 'Completado' ? 'Pendiente' : 'Completado';
    await updateDoc(doc(db, 'recordatorios', id), { estado: next });
  };

  const obtenerSiguienteSolVehiculoNo = async () => {
    try {
      const q = query(collection(db, 'solicitudes_vehiculo'), orderBy('timestamp', 'desc'), limit(1));
      const snap = await getDocs(q);
      let proximo = 1000;
      if (!snap.empty) {
        const last = parseInt(String(snap.docs[0].data()?.numero || 999), 10);
        if (!isNaN(last)) proximo = last + 1;
      }
      if (proximo > 10999) proximo = 1000;
      return proximo;
    } catch {
      return 1000;
    }
  };

  const registrarSolicitudVehiculo = async (data: {
    numero: number;
    numeroFormato: string;
    fecha: string;
    transportadora: string;
    totalValor: string;
  }) => {
    await addDoc(collection(db, 'solicitudes_vehiculo'), {
      ...data,
      timestamp: serverTimestamp(),
    });
  };

  // --- New ERP CRUD Helpers ---
  const saveVehiculoFlota = async (id: string | null, data: Omit<VehiculoFlota, 'id'>) => {
    if (id) await setDoc(doc(db, 'vehiculos_flota', id), { ...data, updatedAt: Date.now() }, { merge: true });
    else await addDoc(collection(db, 'vehiculos_flota'), { ...data, updatedAt: Date.now() });
  };
  const deleteVehiculoFlota = async (id: string) => {
    await deleteDoc(doc(db, 'vehiculos_flota', id));
  };

  const saveMantenimiento = async (id: string | null, data: Omit<MantenimientoOrden, 'id'>) => {
    if (id) await setDoc(doc(db, 'mantenimientos', id), data, { merge: true });
    else await addDoc(collection(db, 'mantenimientos'), { ...data, createdAt: Date.now() });
  };
  const deleteMantenimiento = async (id: string) => {
    await deleteDoc(doc(db, 'mantenimientos', id));
  };

  const saveCombustible = async (id: string | null, data: Omit<CombustibleCarga, 'id'>) => {
    if (id) await setDoc(doc(db, 'combustible_cargas', id), data, { merge: true });
    else await addDoc(collection(db, 'combustible_cargas'), { ...data, createdAt: Date.now() });
  };
  const deleteCombustible = async (id: string) => {
    await deleteDoc(doc(db, 'combustible_cargas', id));
  };

  const savePeaje = async (id: string | null, data: Omit<PeajeGasto, 'id'>) => {
    if (id) await setDoc(doc(db, 'peajes_gastos', id), data, { merge: true });
    else await addDoc(collection(db, 'peajes_gastos'), { ...data, createdAt: Date.now() });
  };
  const deletePeaje = async (id: string) => {
    await deleteDoc(doc(db, 'peajes_gastos', id));
  };

  const saveBodegaItem = async (id: string | null, data: Omit<BodegaItem, 'id'>) => {
    if (id) await setDoc(doc(db, 'bodega_inventario', id), { ...data, updatedAt: Date.now() }, { merge: true });
    else await addDoc(collection(db, 'bodega_inventario'), { ...data, updatedAt: Date.now() });
  };
  const deleteBodegaItem = async (id: string) => {
    await deleteDoc(doc(db, 'bodega_inventario', id));
  };

  const registrarMovimientoBodega = async (data: Omit<BodegaMovimiento, 'id'>) => {
    const item = bodegaItems.find(
      (i) => i.sku.trim().toUpperCase() === data.sku.trim().toUpperCase()
    );
    const movRef = doc(collection(db, 'bodega_movimientos'));
    const movPayload = {
      ...data,
      timestamp: data.timestamp || Date.now(),
    };

    if (!item) {
      await setDoc(movRef, movPayload);
      return;
    }

    const itemRef = doc(db, 'bodega_inventario', item.id);
    await runTransaction(db, async (tx) => {
      const itemSnap = await tx.get(itemRef);
      tx.set(movRef, movPayload);
      if (!itemSnap.exists()) return;
      const cur = itemSnap.data() as BodegaItem;
      let nextStock = num(cur.stockActual);
      let nextAveriados = num(cur.averiados);
      if (data.tipo === 'Entrada' || data.tipo === 'Devolución') {
        nextStock += data.cantidad;
      } else if (data.tipo === 'Salida' || data.tipo === 'Picking') {
        nextStock = Math.max(0, nextStock - data.cantidad);
      } else if (data.tipo === 'Avería') {
        nextStock = Math.max(0, nextStock - data.cantidad);
        nextAveriados += data.cantidad;
      }
      tx.update(itemRef, {
        stockActual: nextStock,
        averiados: nextAveriados,
        updatedAt: Date.now(),
      });
    });
  };

  const saveFinanza = async (id: string | null, data: Omit<FinanzaMovimiento, 'id'>) => {
    if (id) await setDoc(doc(db, 'finanzas_movimientos', id), data, { merge: true });
    else await addDoc(collection(db, 'finanzas_movimientos'), { ...data, timestamp: data.timestamp || Date.now() });
  };
  const deleteFinanza = async (id: string) => {
    await deleteDoc(doc(db, 'finanzas_movimientos', id));
  };

  const saveCompra = async (id: string | null, data: Omit<CompraOrden, 'id'>) => {
    if (id) await setDoc(doc(db, 'compras_ordenes', id), data, { merge: true });
    else await addDoc(collection(db, 'compras_ordenes'), { ...data, createdAt: Date.now() });
  };
  const deleteCompra = async (id: string) => {
    await deleteDoc(doc(db, 'compras_ordenes', id));
  };

  const saveDocumentoCumplimiento = async (id: string | null, data: Omit<DocumentoCumplimiento, 'id'>) => {
    if (id) await setDoc(doc(db, 'documentos_cumplimiento', id), { ...data, updatedAt: Date.now() }, { merge: true });
    else await addDoc(collection(db, 'documentos_cumplimiento'), { ...data, updatedAt: Date.now() });
  };
  const deleteDocumentoCumplimiento = async (id: string) => {
    await deleteDoc(doc(db, 'documentos_cumplimiento', id));
  };

  return (
    <LogisticsContext.Provider
      value={{
        user,
        authReady,
        dbConnected,
        pedidos,
        transportadoras,
        clientes,
        novedades,
        recordatorios,
        vehiculosFlota,
        mantenimientos,
        combustibleCargas,
        peajesGastos,
        bodegaItems,
        bodegaMovimientos,
        finanzasMovimientos,
        comprasOrdenes,
        documentosCumplimiento,
        toasts,
        notify,
        dismissToast,
        login,
        logout,
        savePedido,
        deletePedido,
        updateEstadoPedido,
        verificarPinYAnular,
        repararMesesInconsistentes,
        repararTodoDespacho,
        recalcularFletesFredy,
        saveTransportadora,
        deleteTransportadora,
        limpiarDuplicadosTransportadoras,
        saveCliente,
        deleteCliente,
        saveNovedad,
        deleteNovedad,
        marcarLeidaNovedad,
        cerrarNovedad,
        saveRecordatorio,
        deleteRecordatorio,
        toggleRecordatorio,
        obtenerSiguienteSolVehiculoNo,
        registrarSolicitudVehiculo,
        saveVehiculoFlota,
        deleteVehiculoFlota,
        saveMantenimiento,
        deleteMantenimiento,
        saveCombustible,
        deleteCombustible,
        savePeaje,
        deletePeaje,
        saveBodegaItem,
        deleteBodegaItem,
        registrarMovimientoBodega,
        saveFinanza,
        deleteFinanza,
        saveCompra,
        deleteCompra,
        saveDocumentoCumplimiento,
        deleteDocumentoCumplimiento,
      }}
    >
      {children}
    </LogisticsContext.Provider>
  );
};

export function useLogistics(): LogisticsContextValue {
  const ctx = useContext(LogisticsContext);
  if (!ctx) throw new Error('useLogistics must be used inside LogisticsProvider');
  return ctx;
}

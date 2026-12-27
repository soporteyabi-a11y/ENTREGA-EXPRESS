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
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type {
  Pedido,
  Transportadora,
  Cliente,
  Novedad,
  Recordatorio,
  EstadoPedido,
} from '../types/logistics';
import {
  num,
  fmt,
  hashPin,
  getMesNombreDesdeFecha,
  calcularFleteFredy,
  esOperadorFredy,
  SOLD_STATUSES,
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
  toasts: ToastMessage[];
  notify: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;

  // Pedidos CRUD & Repairs
  savePedido: (id: string | null, data: Partial<Pedido>) => Promise<string>;
  deletePedido: (id: string) => Promise<void>;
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
        const list: Novedad[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Novedad, 'id'>) }));
        setNovedades(list);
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

    return () => {
      unsubPedidos();
      unsubTrans();
      unsubCli();
      unsubNov();
      unsubRec();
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

  const deletePedido = async (id: string) => {
    await deleteDoc(doc(db, 'pedidos', id));
  };

  const updateEstadoPedido = async (id: string, estado: EstadoPedido | string) => {
    await updateDoc(doc(db, 'pedidos', id), { estado, updatedAt: Date.now() });
  };

  const verificarPinYAnular = async (id: string, pin: string, motivo: string) => {
    const snap = await getDocs(collection(db, 'seguridad_pines'));
    let necesitaSembrar = snap.empty;
    if (!necesitaSembrar) {
      snap.forEach((d) => {
        const data = d.data();
        if (
          d.id.length === 4 ||
          ['FREDY HERNANDEZ', 'JAIR RAMIREZ', 'DIANA', 'MARIO', 'ANGELICA', 'JUAN'].includes(data?.nombre) ||
          ['1010', '2020', '3030'].includes(data?.pin)
        ) {
          necesitaSembrar = true;
        }
      });
    }

    if (necesitaSembrar) {
      for (const d of snap.docs) {
        await deleteDoc(doc(db, 'seguridad_pines', d.id));
      }
      const predeterminados = [
        { pin: '8431', nombre: 'WASHINGTON QUIÑONES' },
        { pin: '2695', nombre: 'DEYCI MAGALY' },
        { pin: '7158', nombre: 'JUAN BARRIOS' },
        { pin: '4927', nombre: 'DIEGO PLAZA' },
        { pin: '6384', nombre: 'ANTONIO CALDERON' },
      ];
      for (const item of predeterminados) {
        const hashed = await hashPin(item.pin);
        await setDoc(doc(db, 'seguridad_pines', hashed), {
          pin: hashed,
          nombre: item.nombre,
          activo: true,
          fechaCreado: new Date().toISOString(),
        });
      }
    }

    const hashedInput = await hashPin(pin);
    const pinDoc = await getDoc(doc(db, 'seguridad_pines', hashedInput));
    if (!pinDoc.exists() || pinDoc.data()?.activo === false) {
      return { ok: false, error: 'PIN de autorización incorrecto.' };
    }

    const responsable = pinDoc.data()?.nombre || 'Autorizado';
    const target = pedidos.find((p) => p.id === id);
    const fechaHora = new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' });
    const nuevaNota = `\n[ANULADO - Fecha: ${fechaHora} - Responsable: ${responsable} - Motivo: ${motivo}]`;
    await updateDoc(doc(db, 'pedidos', id), {
      estado: 'Anulado',
      observaciones: (target?.observaciones || '') + nuevaNota,
      updatedAt: Date.now(),
    });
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
    if (id) {
      await updateDoc(doc(db, 'transportadoras', id), data);
    } else {
      await addDoc(collection(db, 'transportadoras'), data);
    }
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
    if (id) {
      await updateDoc(doc(db, 'clientes', id), data);
    } else {
      await addDoc(collection(db, 'clientes'), { ...data, timestamp: Date.now() });
    }
  };

  const deleteCliente = async (id: string) => {
    await deleteDoc(doc(db, 'clientes', id));
  };

  const saveNovedad = async (id: string | null, data: Omit<Novedad, 'id'>) => {
    if (id) {
      await updateDoc(doc(db, 'novedades', id), data);
    } else {
      await addDoc(collection(db, 'novedades'), { ...data, leida: false, timestamp: Date.now() });
    }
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
    if (id) {
      await updateDoc(doc(db, 'recordatorios', id), data);
    } else {
      await addDoc(collection(db, 'recordatorios'), { ...data, createdAt: Date.now() });
    }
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

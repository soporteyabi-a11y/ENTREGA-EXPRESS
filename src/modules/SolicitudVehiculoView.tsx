import React, { useEffect, useState } from 'react';
import { Printer, Mail, RotateCcw, Search } from 'lucide-react';
import { useLogistics } from '../context/LogisticsContext';
import type { SolicitudVehiculoItem } from '../types/logistics';
import { num } from '../lib/utils';

const TIPOS_VEHICULO = [
  'Turbo',
  'Liviano',
  'Sencillo',
  'Doble Troque',
  'Minimula',
  'Mula',
  'Patineta',
];

const emptyItem = (): SolicitudVehiculoItem => ({
  pv: '',
  cliente: '',
  direccion: '',
  cajas: '',
  peso: '',
  valor: '',
});

export const SolicitudVehiculoView: React.FC = () => {
  const {
    pedidos,
    clientes,
    transportadoras,
    obtenerSiguienteSolVehiculoNo,
    registrarSolicitudVehiculo,
    notify,
  } = useLogistics();

  const [solNoNum, setSolNoNum] = useState(1000);
  const [fecha, setFecha] = useState(() => new Date().toISOString().split('T')[0]);
  const [ciudadOrigen, setCiudadOrigen] = useState('ACOPI-YUMBO');
  const [destinos, setDestinos] = useState(['', '', '']);
  const [tipoVehiculo, setTipoVehiculo] = useState('Sencillo');
  const [observaciones, setObservaciones] = useState('');

  const [transNombre, setTransNombre] = useState('');
  const [transNit, setTransNit] = useState('');
  const [transDir, setTransDir] = useState('');
  const [transTel, setTransTel] = useState('');
  const [transCiudad, setTransCiudad] = useState('');
  const [transCorreo, setTransCorreo] = useState('');
  const [costoMasivo, setCostoMasivo] = useState('');

  const [items, setItems] = useState<SolicitudVehiculoItem[]>(() =>
    Array.from({ length: 12 }, emptyItem)
  );
  const [showPrintVoucher, setShowPrintVoucher] = useState(false);

  useEffect(() => {
    obtenerSiguienteSolVehiculoNo().then(setSolNoNum);
  }, [obtenerSiguienteSolVehiculoNo]);

  const handleSelectTransportadora = (nombre: string) => {
    setTransNombre(nombre);
    const t = transportadoras.find(
      (x) => x.nombre?.toUpperCase() === nombre.toUpperCase()
    );
    if (t) {
      setTransNit(t.nit || '');
      setTransDir(t.direccion || '');
      setTransTel(t.telefono || '');
      setTransCiudad(t.ciudad || '');
      setTransCorreo(t.correo || '');
      setCostoMasivo(String(t.costo || ''));
    }
  };

  const buscarPV = (idx: number, pvVal: string) => {
    const q = pvVal.trim();
    if (!q) return;
    const p = pedidos.find((d) => String(d.pv || '').trim() === q);
    if (!p) {
      notify(`PV ${q} no encontrado en Solicitudes`, 'warning');
      return;
    }
    const cliName = p.cliente || '';
    let dirDest = p.ciudad || '';
    const cObj = clientes.find(
      (c) =>
        c.nombre?.trim().toUpperCase() === cliName.trim().toUpperCase() ||
        c.nombre?.toUpperCase().includes(cliName.trim().toUpperCase())
    );
    if (cObj) {
      const dirCli = cObj.ruta || cObj.zona || cObj.sucursales || '';
      if (dirCli) {
        dirDest =
          dirCli +
          (p.ciudad && !dirCli.toUpperCase().includes(p.ciudad.toUpperCase())
            ? ` (${p.ciudad})`
            : '');
      }
    }

    setItems((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              pv: q,
              cliente: cliName,
              direccion: dirDest,
              cajas: String(num(p.cajas) || ''),
              peso: String(num(p.peso) || ''),
              valor: String(num(p.subtotal) || ''),
            }
          : row
      )
    );
    notify(`PV ${q} cargado en fila ${idx + 1}`, 'success');
  };

  const totalCajas = items.reduce((s, r) => s + num(r.cajas), 0);
  const totalPeso = items.reduce((s, r) => s + num(r.peso), 0);
  const totalValor = items.reduce((s, r) => s + num(r.valor), 0);

  const handlePrint = async () => {
    const numeroFormato = `LP-${solNoNum}`;
    try {
      await registrarSolicitudVehiculo({
        numero: solNoNum,
        numeroFormato,
        fecha,
        transportadora: transNombre,
        totalValor: totalValor.toLocaleString('es-CO'),
      });
    } catch (e) {
      console.error('Error saving vehicle request:', e);
    }
    setShowPrintVoucher(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setShowPrintVoucher(false);
        obtenerSiguienteSolVehiculoNo().then(setSolNoNum);
      }, 400);
    }, 100);
  };

  const handleMail = () => {
    if (!transCorreo.trim()) {
      notify('Seleccione una transportadora con correo o ingréselo manualmente', 'warning');
      return;
    }
    const solNo = `LP-${solNoNum}`;
    const subject = `Solicitud de Vehículo No. ${solNo} - LATIN PRODUCTS SAS`;
    const body = `Señores ${transNombre},\n\nAdjunto enviamos la Solicitud de Vehículo No. ${solNo}.\n\nQuedamos atentos a la confirmación de la asignación del vehículo.\n\nCordialmente,\nCOORDINADOR LOGISTICO\nCel. 3176362128`;
    window.location.href = `mailto:${encodeURIComponent(transCorreo)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
  };

  const handleLimpiar = () => {
    setItems(Array.from({ length: 12 }, emptyItem));
    setDestinos(['', '', '']);
    setObservaciones('');
    setTransNombre('');
    setTransNit('');
    setTransDir('');
    setTransTel('');
    setTransCiudad('');
    setTransCorreo('');
    setCostoMasivo('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-xl font-bold text-white font-display">
            Orden de Solicitud de Vehículo
          </h1>
          <p className="text-xs text-slate-400">
            Formato oficial Latin Products SAS · Consecutivo automático LP-{solNoNum}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLimpiar}
            className="px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpiar
          </button>
          <button
            type="button"
            onClick={handleMail}
            className="px-3.5 py-2 text-xs font-medium text-cyan-300 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            Enviar por Correo
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Guardar e Imprimir Orden
          </button>
        </div>
      </div>

      {/* Form Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5 text-xs no-print">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="block text-slate-400 mb-1">Seleccionar Operador Logístico</label>
            <select
              value={transNombre}
              onChange={(e) => handleSelectTransportadora(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
            >
              <option value="">-- Seleccionar --</option>
              {transportadoras.map((t) => (
                <option key={t.id} value={t.nombre}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Solicitud No.</label>
            <input
              readOnly
              value={`LP-${solNoNum}`}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg font-mono font-bold text-cyan-400"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Fecha Solicitud</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">NIT</label>
            <input
              value={transNit}
              onChange={(e) => setTransNit(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Teléfono</label>
            <input
              value={transTel}
              onChange={(e) => setTransTel(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Correo Operador</label>
            <input
              value={transCorreo}
              onChange={(e) => setTransCorreo(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Costo Flete Pactado ($)</label>
            <input
              type="number"
              value={costoMasivo}
              onChange={(e) => setCostoMasivo(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-emerald-400 font-mono font-semibold"
            />
          </div>

          <div>
            <label className="block text-slate-400 mb-1">Ciudad Origen</label>
            <input
              value={ciudadOrigen}
              onChange={(e) => setCiudadOrigen(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
            />
          </div>
          {destinos.map((d, i) => (
            <div key={i}>
              <label className="block text-slate-400 mb-1">Destino {i + 1}</label>
              <input
                value={d}
                onChange={(e) =>
                  setDestinos((prev) => prev.map((v, idx) => (idx === i ? e.target.value : v)))
                }
                placeholder={`Ciudad / Bodega ${i + 1}`}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
              />
            </div>
          ))}
        </div>

        {/* Vehicle Type */}
        <div>
          <label className="block text-slate-400 mb-1.5">Tipo de Vehículo Solicitado</label>
          <div className="flex flex-wrap gap-2">
            {TIPOS_VEHICULO.map((tipo) => (
              <button
                key={tipo}
                type="button"
                onClick={() => setTipoVehiculo(tipo)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  tipoVehiculo === tipo
                    ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {tipo}
              </button>
            ))}
          </div>
        </div>

        {/* Items table */}
        <div className="border border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/70 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-3 py-2.5 w-32">PV (Buscar)</th>
                <th className="px-3 py-2.5">Cliente</th>
                <th className="px-3 py-2.5">Dirección / Destino</th>
                <th className="px-3 py-2.5 w-24">Cajas</th>
                <th className="px-3 py-2.5 w-28">Peso (kg)</th>
                <th className="px-3 py-2.5 w-32">Valor ($)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {items.map((row, idx) => (
                <tr key={idx}>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center gap-1">
                      <input
                        value={row.pv}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, pv: e.target.value } : r))
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            buscarPV(idx, row.pv);
                          }
                        }}
                        placeholder="PV"
                        className="w-20 px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-white"
                      />
                      <button
                        type="button"
                        onClick={() => buscarPV(idx, row.pv)}
                        title="Cargar PV"
                        className="p-1 text-cyan-400 hover:bg-slate-800 rounded cursor-pointer"
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      value={row.cliente}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, cliente: e.target.value } : r))
                        )
                      }
                      className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded text-white"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      value={row.direccion}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, direccion: e.target.value } : r))
                        )
                      }
                      className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded text-white"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      value={row.cajas}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, cajas: e.target.value } : r))
                        )
                      }
                      className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-white"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      value={row.peso}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, peso: e.target.value } : r))
                        )
                      }
                      className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-white"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="number"
                      value={row.valor}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, valor: e.target.value } : r))
                        )
                      }
                      className="w-full px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-emerald-300"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-950 font-mono font-bold text-white border-t border-slate-800">
              <tr>
                <td colSpan={3} className="px-3 py-2.5 text-right text-slate-400">
                  TOTALES CONSOLIDADOS
                </td>
                <td className="px-3 py-2.5">{totalCajas.toLocaleString('es-CO')}</td>
                <td className="px-3 py-2.5">{totalPeso.toLocaleString('es-CO')} kg</td>
                <td className="px-3 py-2.5 text-emerald-400">
                  $ {totalValor.toLocaleString('es-CO')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Observaciones de Despacho</label>
          <textarea
            rows={2}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white"
          />
        </div>
      </div>

      {/* Printable Official Voucher */}
      {showPrintVoucher && (
        <div className="print-area bg-white text-black p-6">
          <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-4">
            <div>
              <h2 className="text-lg font-bold">LATIN PRODUCTS SAS</h2>
              <p className="text-xs">ORDEN DE SOLICITUD DE VEHÍCULO · {`LP-${solNoNum}`}</p>
            </div>
            <div className="text-right text-xs">
              <div>
                <strong>Fecha:</strong> {fecha}
              </div>
              <div>
                <strong>Origen:</strong> {ciudadOrigen}
              </div>
              <div>
                <strong>Tipo Vehículo:</strong> {tipoVehiculo}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs border border-black p-3 mb-4">
            <div>
              <strong>Transportadora:</strong> {transNombre || '---'}
            </div>
            <div>
              <strong>NIT:</strong> {transNit || '---'}
            </div>
            <div>
              <strong>Dirección:</strong> {transDir || '---'} ({transCiudad || '---'})
            </div>
            <div>
              <strong>Teléfono:</strong> {transTel || '---'} · <strong>Flete:</strong> ${' '}
              {num(costoMasivo).toLocaleString('es-CO')}
            </div>
            <div className="col-span-2">
              <strong>Destinos:</strong> {destinos.filter(Boolean).join(' · ') || '---'}
            </div>
          </div>

          <table className="w-full border-collapse border border-black text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-black p-1.5">PV</th>
                <th className="border border-black p-1.5">CLIENTE</th>
                <th className="border border-black p-1.5">DIRECCIÓN ENTREGA</th>
                <th className="border border-black p-1.5">CAJAS</th>
                <th className="border border-black p-1.5">PESO (KG)</th>
                <th className="border border-black p-1.5">VALOR</th>
              </tr>
            </thead>
            <tbody>
              {items
                .filter((i) => i.pv || i.cliente)
                .map((row, idx) => (
                  <tr key={idx}>
                    <td className="border border-black p-1.5 text-center">{row.pv}</td>
                    <td className="border border-black p-1.5">{row.cliente}</td>
                    <td className="border border-black p-1.5">{row.direccion}</td>
                    <td className="border border-black p-1.5 text-center">{row.cajas}</td>
                    <td className="border border-black p-1.5 text-center">{row.peso}</td>
                    <td className="border border-black p-1.5 text-right">
                      $ {num(row.valor).toLocaleString('es-CO')}
                    </td>
                  </tr>
                ))}
            </tbody>
            <tfoot>
              <tr className="font-bold bg-slate-100">
                <td colSpan={3} className="border border-black p-1.5 text-right">
                  TOTALES
                </td>
                <td className="border border-black p-1.5 text-center">
                  {totalCajas.toLocaleString('es-CO')}
                </td>
                <td className="border border-black p-1.5 text-center">
                  {totalPeso.toLocaleString('es-CO')}
                </td>
                <td className="border border-black p-1.5 text-right">
                  $ {totalValor.toLocaleString('es-CO')}
                </td>
              </tr>
            </tfoot>
          </table>

          <div className="mt-4 text-xs">
            <strong>Observaciones:</strong> {observaciones || '---'}
          </div>
          <div className="mt-8 grid grid-cols-2 gap-10 text-xs text-center">
            <div className="border-t border-black pt-2">COORDINADOR LOGÍSTICO</div>
            <div className="border-t border-black pt-2">RECIBIDO TRANSPORTADORA</div>
          </div>
        </div>
      )}
    </div>
  );
};

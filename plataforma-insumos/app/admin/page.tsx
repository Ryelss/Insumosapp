"use client";

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

type EstadoSolicitud = 'Pendiente' | 'Entregada' | 'Eliminada';

interface DetallePedidoUI {
  tinta_id: number;
  nombre_producto: string;
  marca: string;
  tipo: string;
  cantidad: number;
}

interface PedidoUI {
  id: number;
  fecha: string;
  establecimiento_rbd: number;
  establecimiento_nombre: string;
  estado: EstadoSolicitud;
  items: DetallePedidoUI[];
  totalUnidades: number;
}

const normalizarEstado = (valor?: string | null): EstadoSolicitud => {
  const limpio = (valor || '').trim().toLowerCase();
  if (limpio === 'entregada' || limpio === 'entregado') return 'Entregada';
  if (limpio === 'eliminada' || limpio === 'eliminado') return 'Eliminada';
  return 'Pendiente';
};

export default function AdminPage() {
  const [autenticado, setAutenticado] = useState(false);
  const [password, setPassword] = useState('');
  const [pestana, setPestana] = useState<'stock' | 'pedidos' | 'logs'>('stock');

  const [tintas, setTintas] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [pedidos, setPedidos] = useState<PedidoUI[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<EstadoSolicitud | 'Todos'>('Pendiente');
  const [estadosEditados, setEstadosEditados] = useState<Record<number, EstadoSolicitud>>({});
  const [guardandoId, setGuardandoId] = useState<number | null>(null);
  const [cargando, setCargando] = useState(false);

  const CLAVE_SECRETA = "BodegaDaem2026";

  const cargarInventario = async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from('tintas')
      .select('*')
      .order('nombre_producto', { ascending: true });

    if (!error && data) setTintas(data);
    setCargando(false);
  };

  const cargarLogs = async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from('logs_acceso')
      .select('*')
      .order('fecha_acceso', { ascending: false })
      .limit(200);

    if (!error && data) setLogs(data);
    setCargando(false);
  };

  const cargarPedidos = async () => {
    setCargando(true);
    try {
      const [resSolicitudes, resEstablecimientos, resTintas] = await Promise.all([
        supabase
          .from('solicitudes')
          .select('id, establecimiento_rbd, fecha, estado')
          .order('fecha', { ascending: false })
          .limit(200),
        supabase
          .from('establecimientos')
          .select('rbd, nombre'),
        supabase
          .from('tintas')
          .select('id, nombre_producto, marca, tipo'),
      ]);

      if (resSolicitudes.error) throw resSolicitudes.error;

      const solicitudesData = resSolicitudes.data || [];
      if (solicitudesData.length === 0) {
        setPedidos([]);
        setEstadosEditados({});
        setCargando(false);
        return;
      }

      const solicitudIds = solicitudesData.map((s) => s.id);
      const { data: detallesData, error: errorDetalles } = await supabase
        .from('detalle_solicitudes')
        .select('solicitud_id, tinta_id, cantidad')
        .in('solicitud_id', solicitudIds);

      if (errorDetalles) throw errorDetalles;

      const mapaEst = new Map<number, string>(
        (resEstablecimientos.data || []).map((e) => [Number(e.rbd), e.nombre])
      );

      const mapaTintas = new Map<number, any>(
        (resTintas.data || []).map((t) => [Number(t.id), t])
      );

      const detallesPorSolicitud = new Map<number, DetallePedidoUI[]>();
      for (const det of detallesData || []) {
        const sid = Number(det.solicitud_id);
        const infoTinta = mapaTintas.get(Number(det.tinta_id));
        const lista = detallesPorSolicitud.get(sid) || [];
        lista.push({
          tinta_id: Number(det.tinta_id),
          nombre_producto: infoTinta?.nombre_producto || `Insumo #${det.tinta_id}`,
          marca: infoTinta?.marca || 'GENÉRICO',
          tipo: infoTinta?.tipo || '',
          cantidad: Number(det.cantidad) || 0,
        });
        detallesPorSolicitud.set(sid, lista);
      }

      const estadosIniciales: Record<number, EstadoSolicitud> = {};

      const pedidosArmados: PedidoUI[] = solicitudesData.map((s) => {
        const idNum = Number(s.id);
        const estadoNorm = normalizarEstado(s.estado);
        const items = detallesPorSolicitud.get(idNum) || [];
        const totalUnidades = items.reduce((acc, item) => acc + item.cantidad, 0);

        estadosIniciales[idNum] = estadoNorm;

        return {
          id: idNum,
          fecha: s.fecha,
          establecimiento_rbd: Number(s.establecimiento_rbd),
          establecimiento_nombre:
            mapaEst.get(Number(s.establecimiento_rbd)) || `RBD ${s.establecimiento_rbd}`,
          estado: estadoNorm,
          items,
          totalUnidades,
        };
      });

      setPedidos(pedidosArmados);
      setEstadosEditados(estadosIniciales);
    } catch (error: any) {
      console.error("Error cargando pedidos:", error);
      alert("❌ Error cargando pedidos: " + (error?.message || "No se pudieron obtener las solicitudes."));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (autenticado) {
      if (pestana === 'stock') {
        cargarInventario();
      } else if (pestana === 'pedidos') {
        cargarPedidos();
      } else {
        cargarLogs();
      }
    }
  }, [autenticado, pestana]);

  const manejarLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === CLAVE_SECRETA) {
      setAutenticado(true);
    } else {
      alert("❌ Contraseña incorrecta");
    }
  };

  const sumarStock = async (id: number, stockActual: number, cantidadASumar: string) => {
    const cantidadNumerica = parseInt(cantidadASumar);
    if (isNaN(cantidadNumerica) || cantidadNumerica <= 0) return;

    const nuevoStock = stockActual + cantidadNumerica;

    const { error } = await supabase
      .from('tintas')
      .update({ cantidad: nuevoStock })
      .eq('id', id);

    if (error) {
      alert("Error actualizando stock: " + error.message);
    } else {
      alert(`✅ Stock actualizado. Nuevo total: ${nuevoStock}`);
      cargarInventario();
    }
  };

  const guardarCambioEstado = async (pedido: PedidoUI) => {
    const nuevoEstado = estadosEditados[pedido.id] || pedido.estado;
    if (nuevoEstado === pedido.estado) return;

    let mensajeConfirmacion = `¿Cambiar el estado del pedido N° ${pedido.id} (${pedido.establecimiento_nombre}) de "${pedido.estado}" a "${nuevoEstado}"?`;

    if (nuevoEstado === 'Eliminada') {
      mensajeConfirmacion += "\n\nAl marcar como Eliminada se devolverán las unidades al stock de bodega y el establecimiento podrá volver a solicitar.";
    } else if (pedido.estado === 'Eliminada') {
      mensajeConfirmacion += "\n\nAl reactivar una solicitud Eliminada se volverán a descontar las unidades del stock de bodega.";
    }

    if (!window.confirm(mensajeConfirmacion)) {
      setEstadosEditados((prev) => ({ ...prev, [pedido.id]: pedido.estado }));
      return;
    }

    setGuardandoId(pedido.id);

    try {
      const { error } = await supabase.rpc('actualizar_estado_solicitud', {
        p_solicitud_id: pedido.id,
        p_nuevo_estado: nuevoEstado,
      });

      if (error) {
        if (error.message?.includes('STOCK_INSUFICIENTE:')) {
          alert("⚠️ " + error.message.split('STOCK_INSUFICIENTE:')[1]?.trim());
          setEstadosEditados((prev) => ({ ...prev, [pedido.id]: pedido.estado }));
          return;
        }
        throw error;
      }

      alert(
        nuevoEstado === 'Eliminada'
          ? `🗑️ Pedido N° ${pedido.id} marcado como Eliminada. El stock fue devuelto a bodega.`
          : `✅ Pedido N° ${pedido.id} actualizado a estado "${nuevoEstado}".`
      );
      await cargarPedidos();
    } catch (error: any) {
      console.error("Error cambiando estado:", error);
      alert("❌ Error al actualizar estado: " + (error?.message || "No se pudo guardar el cambio."));
    } finally {
      setGuardandoId(null);
    }
  };

  const formatearFecha = (isoString: string) => {
    const fecha = new Date(isoString);
    return fecha.toLocaleDateString('es-CL', {
      timeZone: 'America/Santiago',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const formatearHora = (isoString: string) => {
    const fecha = new Date(isoString);
    return fecha.toLocaleTimeString('es-CL', {
      timeZone: 'America/Santiago',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const totalPendientes = pedidos.filter((p) => p.estado === 'Pendiente').length;
  const totalEntregadas = pedidos.filter((p) => p.estado === 'Entregada').length;
  const totalEliminadas = pedidos.filter((p) => p.estado === 'Eliminada').length;

  const pedidosFiltrados = pedidos.filter((p) =>
    filtroEstado === 'Todos' ? true : p.estado === filtroEstado
  );

  if (!autenticado) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white p-8 rounded-xl shadow-lg border border-gray-200 text-center">
          <h2 className="text-2xl font-bold text-[#005EAD] mb-2">Acceso a Bodega</h2>
          <p className="text-sm text-gray-500 mb-6">Panel exclusivo para gestión de inventario, solicitudes y accesos</p>
          <form onSubmit={manejarLogin} className="space-y-4">
            <input
              type="password"
              placeholder="Ingrese clave de acceso"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg bg-white text-gray-900 outline-none focus:ring-2 focus:ring-[#005EAD]"
            />
            <button type="submit" className="w-full bg-[#005EAD] text-white font-bold py-3 rounded-lg hover:bg-[#004b8a] transition-colors">
              Ingresar
            </button>
            <Link href="/" className="block mt-4 text-sm text-gray-400 hover:text-gray-600">
              Volver al catálogo
            </Link>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-[#005EAD]">Panel de Administración</h1>
            <p className="text-gray-500 mt-1 text-sm">Gestión de stock en bodega, estado de solicitudes y registro de accesos.</p>
          </div>
          <div className="flex gap-3">
            <Link href="/" className="px-4 py-2 bg-gray-100 text-gray-700 font-bold rounded-lg hover:bg-gray-200 transition text-sm">
              Ver Catálogo
            </Link>
            <button
              onClick={() => setAutenticado(false)}
              className="px-4 py-2 bg-red-500 text-white font-bold rounded-lg hover:bg-red-600 transition text-sm"
            >
              Cerrar Sesión
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setPestana('stock')}
            className={`px-5 py-2.5 rounded-lg font-bold text-sm transition-colors ${
              pestana === 'stock'
                ? 'bg-[#005EAD] text-white shadow-sm'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            📦 Gestión de Stock
          </button>
          <button
            onClick={() => setPestana('pedidos')}
            className={`px-5 py-2.5 rounded-lg font-bold text-sm transition-colors ${
              pestana === 'pedidos'
                ? 'bg-[#005EAD] text-white shadow-sm'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            ✅ Solicitudes y Entregas
          </button>
          <button
            onClick={() => setPestana('logs')}
            className={`px-5 py-2.5 rounded-lg font-bold text-sm transition-colors ${
              pestana === 'logs'
                ? 'bg-[#005EAD] text-white shadow-sm'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            📋 Registro de Accesos (Log)
          </button>
        </div>

        {cargando ? (
          <p className="text-center text-gray-500 py-10">Cargando información...</p>
        ) : pestana === 'stock' ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#005EAD] text-white">
                  <th className="p-4 font-semibold text-sm">ID</th>
                  <th className="p-4 font-semibold text-sm">Insumo</th>
                  <th className="p-4 font-semibold text-sm">Stock Actual</th>
                  <th className="p-4 font-semibold text-sm">Añadir Unidades (Reposición)</th>
                </tr>
              </thead>
              <tbody>
                {tintas.map((tinta) => (
                  <tr key={tinta.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="p-4 text-sm text-gray-400 font-bold">#{tinta.id}</td>
                    <td className="p-4">
                      <p className="font-bold text-gray-800">{tinta.nombre_producto}</p>
                      <p className="text-xs text-gray-500 uppercase">{tinta.marca} | {tinta.tipo}</p>
                    </td>
                    <td className="p-4">
                      <span className={`text-xl font-black ${tinta.cantidad === 0 ? 'text-red-500' : 'text-[#6EAF26]'}`}>
                        {tinta.cantidad}
                      </span>
                    </td>
                    <td className="p-4">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const input = (e.target as HTMLFormElement).elements.namedItem('cantidad') as HTMLInputElement;
                          sumarStock(tinta.id, tinta.cantidad, input.value);
                          input.value = '';
                        }}
                        className="flex gap-2"
                      >
                        <input
                          name="cantidad"
                          type="number"
                          min="1"
                          placeholder="+0"
                          className="w-20 p-2 border border-gray-300 rounded-lg bg-white text-gray-900 outline-none focus:border-[#005EAD] text-center"
                          required
                        />
                        <button
                          type="submit"
                          className="bg-[#6EAF26] hover:bg-[#5c9320] text-white px-4 py-2 rounded-lg font-bold transition-colors"
                        >
                          Sumar
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : pestana === 'pedidos' ? (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setFiltroEstado('Pendiente')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    filtroEstado === 'Pendiente'
                      ? 'bg-amber-500 text-white'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  ⏳ Pendientes ({totalPendientes})
                </button>
                <button
                  onClick={() => setFiltroEstado('Entregada')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    filtroEstado === 'Entregada'
                      ? 'bg-[#6EAF26] text-white'
                      : 'bg-green-50 text-green-800 border border-green-200 hover:bg-green-100'
                  }`}
                >
                  ✅ Entregadas ({totalEntregadas})
                </button>
                <button
                  onClick={() => setFiltroEstado('Eliminada')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    filtroEstado === 'Eliminada'
                      ? 'bg-red-600 text-white'
                      : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                  }`}
                >
                  🗑️ Eliminadas ({totalEliminadas})
                </button>
                <button
                  onClick={() => setFiltroEstado('Todos')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    filtroEstado === 'Todos'
                      ? 'bg-[#005EAD] text-white'
                      : 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200'
                  }`}
                >
                  Todos ({pedidos.length})
                </button>
              </div>

              <button
                onClick={cargarPedidos}
                className="text-xs bg-blue-50 text-[#005EAD] hover:bg-blue-100 font-bold px-3 py-1.5 rounded-lg border border-blue-200 transition-colors"
              >
                🔄 Actualizar Solicitudes
              </button>
            </div>

            {pedidosFiltrados.length === 0 ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-10 text-center text-gray-400">
                No hay solicitudes en esta categoría.
              </div>
            ) : (
              <div className="space-y-4">
                {pedidosFiltrados.map((pedido) => {
                  const estadoSeleccionado = estadosEditados[pedido.id] || pedido.estado;
                  const hayCambio = estadoSeleccionado !== pedido.estado;

                  return (
                    <div
                      key={pedido.id}
                      className={`bg-white rounded-xl shadow-sm border p-5 transition-all ${
                        pedido.estado === 'Entregada'
                          ? 'border-green-200'
                          : pedido.estado === 'Eliminada'
                          ? 'border-red-200 opacity-90'
                          : 'border-amber-200'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-3 pb-4 border-b border-gray-100">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="text-sm font-black text-[#005EAD] bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-100">
                              Solicitud N° {pedido.id}
                            </span>
                            {pedido.estado === 'Entregada' && (
                              <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-200">
                                ✅ Entregada
                              </span>
                            )}
                            {pedido.estado === 'Pendiente' && (
                              <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                ⏳ Pendiente
                              </span>
                            )}
                            {pedido.estado === 'Eliminada' && (
                              <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-200">
                                🗑️ Eliminada
                              </span>
                            )}
                          </div>
                          <h3 className="text-lg font-bold text-gray-800">
                            {pedido.establecimiento_nombre}
                          </h3>
                          <p className="text-xs text-gray-500">
                            RBD: {pedido.establecimiento_rbd} · Solicitado el {formatearFecha(pedido.fecha)} a las {formatearHora(pedido.fecha)}
                          </p>
                        </div>

                        <div className="text-left md:text-right">
                          <span className="inline-block text-xs font-bold text-gray-600 bg-gray-100 px-3 py-1 rounded-full">
                            Total: {pedido.totalUnidades} unidad(es)
                          </span>
                        </div>
                      </div>

                      <div className="py-3">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                          Detalle de Insumos
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {pedido.items.map((item) => (
                            <div
                              key={`${pedido.id}-${item.tinta_id}`}
                              className="flex justify-between items-center bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-sm"
                            >
                              <div className="pr-3">
                                <p className="font-semibold text-gray-800 leading-tight">
                                  {item.nombre_producto}
                                </p>
                                <p className="text-xs text-gray-400 uppercase">
                                  {item.marca}{item.tipo ? ` | ${item.tipo}` : ''}
                                </p>
                              </div>
                              <span className="font-bold text-[#005EAD] bg-white border border-gray-200 px-2.5 py-0.5 rounded-md whitespace-nowrap">
                                x{item.cantidad}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
                        <label htmlFor={`estado-${pedido.id}`} className="text-xs font-bold text-gray-600">
                          Cambiar estado:
                        </label>
                        <select
                          id={`estado-${pedido.id}`}
                          value={estadoSeleccionado}
                          onChange={(e) =>
                            setEstadosEditados((prev) => ({
                              ...prev,
                              [pedido.id]: e.target.value as EstadoSolicitud,
                            }))
                          }
                          disabled={guardandoId === pedido.id}
                          className="p-2.5 text-sm font-semibold border border-gray-300 rounded-lg bg-white text-gray-900 outline-none focus:ring-2 focus:ring-[#005EAD] cursor-pointer"
                        >
                          <option value="Pendiente">⏳ Pendiente</option>
                          <option value="Entregada">✅ Entregada</option>
                          <option value="Eliminada">🗑️ Eliminada</option>
                        </select>
                        <button
                          onClick={() => guardarCambioEstado(pedido)}
                          disabled={!hayCambio || guardandoId === pedido.id}
                          className={`px-5 py-2.5 rounded-lg font-bold text-sm text-white transition-colors whitespace-nowrap shadow-sm ${
                            !hayCambio || guardandoId === pedido.id
                              ? 'bg-gray-300 cursor-not-allowed'
                              : estadoSeleccionado === 'Eliminada'
                              ? 'bg-red-600 hover:bg-red-700'
                              : 'bg-[#6EAF26] hover:bg-[#5c9320]'
                          }`}
                        >
                          {guardandoId === pedido.id ? 'Guardando...' : 'Guardar Estado'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center">
              <p className="text-sm text-gray-600 font-medium">
                Últimos <strong>{logs.length}</strong> accesos registrados
              </p>
              <button
                onClick={cargarLogs}
                className="text-xs bg-blue-50 text-[#005EAD] hover:bg-blue-100 font-bold px-3 py-1.5 rounded-lg border border-blue-200 transition-colors"
              >
                🔄 Actualizar
              </button>
            </div>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#005EAD] text-white">
                  <th className="p-4 font-semibold text-sm">Fecha</th>
                  <th className="p-4 font-semibold text-sm">Hora</th>
                  <th className="p-4 font-semibold text-sm">Establecimiento</th>
                  <th className="p-4 font-semibold text-sm text-center">¿Realizó Pedido?</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-gray-400">
                      Aún no hay accesos registrados.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="p-4 text-sm font-medium text-gray-800 whitespace-nowrap">
                        {formatearFecha(log.fecha_acceso)}
                      </td>
                      <td className="p-4 text-sm font-mono text-gray-600 whitespace-nowrap">
                        {formatearHora(log.fecha_acceso)}
                      </td>
                      <td className="p-4">
                        <p className="font-bold text-gray-800">{log.establecimiento_nombre}</p>
                        <p className="text-xs text-gray-400">RBD: {log.establecimiento_rbd}</p>
                      </td>
                      <td className="p-4 text-center">
                        {log.realizo_pedido ? (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-200">
                            ✅ Sí realizó pedido
                          </span>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-600 border border-gray-200">
                            ❌ No realizó pedido
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
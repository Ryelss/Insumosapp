"use client";

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

export default function AdminPage() {
  const [autenticado, setAutenticado] = useState(false);
  const [password, setPassword] = useState('');
  const [pestana, setPestana] = useState<'stock' | 'logs'>('stock');
  
  const [tintas, setTintas] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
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

  useEffect(() => {
    if (autenticado) {
      if (pestana === 'stock') {
        cargarInventario();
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

  const formatearFecha = (isoString: string) => {
    const fecha = new Date(isoString);
    return fecha.toLocaleDateString('es-CL', {
      timeZone: 'America/Santiago',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatearHora = (isoString: string) => {
    const fecha = new Date(isoString);
    return fecha.toLocaleTimeString('es-CL', {
      timeZone: 'America/Santiago',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  if (!autenticado) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white p-8 rounded-xl shadow-lg border border-gray-200 text-center">
          <h2 className="text-2xl font-bold text-[#005EAD] mb-2">Acceso a Bodega</h2>
          <p className="text-sm text-gray-500 mb-6">Panel exclusivo para gestión de inventario y accesos</p>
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
            <p className="text-gray-500 mt-1 text-sm">Gestión de stock en bodega y registro de accesos.</p>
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

        <div className="flex gap-2 mb-6">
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
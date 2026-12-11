"use client";

import { useCartStore } from '@/store/useCartStore';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import CatalogoFiltrado from './CatalogoFiltrado';
import SidebarCarrito from './SidebarCarrito';

export default function VistaPrincipal({ tintas, establecimientos }: { tintas: any[], establecimientos: any[] }) {
  const establecimiento = useCartStore((state) => state.establecimiento);
  const setEstablecimiento = useCartStore((state) => state.setEstablecimiento);
  const setLogAccesoId = useCartStore((state) => state.setLogAccesoId);
  const limpiarCarrito = useCartStore((state) => state.limpiarCarrito);

  const [seleccion, setSeleccion] = useState("");
  const [codigoInput, setCodigoInput] = useState("");
  const [ingresando, setIngresando] = useState(false);
  const [montado, setMontado] = useState(false);

  const [tiempoRestante, setTiempoRestante] = useState(900); // 15 minutos
  const ultimaActividad = useRef<number>(0);

  useEffect(() => setMontado(true), []);

  // TEMPORIZADOR VISUAL E INACTIVIDAD (15 MINUTOS)
  useEffect(() => {
    if (!establecimiento) return;

    const TIEMPO_LIMITE = 900;
    ultimaActividad.current = Date.now();
    setTiempoRestante(TIEMPO_LIMITE);

    const registrarActividad = () => {
      ultimaActividad.current = Date.now();
    };

    window.addEventListener('mousemove', registrarActividad);
    window.addEventListener('keydown', registrarActividad);
    window.addEventListener('click', registrarActividad);
    window.addEventListener('scroll', registrarActividad);

    const intervalo = setInterval(() => {
      const ahora = Date.now();
      const segundosPasados = Math.floor((ahora - ultimaActividad.current) / 1000);
      const restante = TIEMPO_LIMITE - segundosPasados;

      if (restante <= 0) {
        clearInterval(intervalo);
        alert("⏳ Sesión cerrada por inactividad. Por seguridad, su selección ha sido cancelada.");
        limpiarCarrito();
        setLogAccesoId(null);
        setEstablecimiento(null);
      } else {
        setTiempoRestante(restante);
      }
    }, 1000);

    return () => {
      clearInterval(intervalo);
      window.removeEventListener('mousemove', registrarActividad);
      window.removeEventListener('keydown', registrarActividad);
      window.removeEventListener('click', registrarActividad);
      window.removeEventListener('scroll', registrarActividad);
    };
  }, [establecimiento, limpiarCarrito, setEstablecimiento, setLogAccesoId]);

  const manejarIngreso = async (e: React.FormEvent) => {
    e.preventDefault();
    const est = establecimientos.find((e) => e.rbd === Number(seleccion));

    if (!est) {
      alert("⚠️ Debe seleccionar un establecimiento.");
      return;
    }

    const codigoIngresado = codigoInput.trim().toUpperCase();
    const codigoValido = (est.codigo_acceso || "").trim().toUpperCase();

    if (!codigoValido || codigoIngresado !== codigoValido) {
      alert("🚫 Código de acceso incorrecto para el establecimiento seleccionado.");
      return;
    }

    setIngresando(true);

    const { data: logData, error: logError } = await supabase
      .from('logs_acceso')
      .insert([
        {
          establecimiento_rbd: est.rbd,
          establecimiento_nombre: est.nombre,
          realizo_pedido: false,
        },
      ])
      .select('id')
      .single();

    if (logError) {
      console.error("Error registrando log de acceso:", logError);
    } else if (logData) {
      setLogAccesoId(logData.id);
    }

    setEstablecimiento({ rbd: est.rbd, nombre: est.nombre });
    setCodigoInput("");
    setIngresando(false);
  };

  const minutos = Math.floor(tiempoRestante / 60);
  const segundos = tiempoRestante % 60;
  const tiempoFormateado = `${minutos}:${segundos < 10 ? '0' : ''}${segundos}`;

  if (!montado) return null;

  if (!establecimiento) {
    return (
      <div className="max-w-md mx-auto mt-20 bg-white p-8 rounded-xl shadow-lg border border-gray-200">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-[#005EAD]">Bienvenido al DAEM</h2>
          <p className="text-gray-500 mt-2 text-sm">Seleccione su establecimiento e ingrese su código de acceso único.</p>
        </div>
        <form onSubmit={manejarIngreso} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Establecimiento</label>
            <select
              value={seleccion}
              onChange={(e) => setSeleccion(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg bg-white text-gray-900 font-medium outline-none focus:ring-2 focus:ring-[#005EAD]"
              required
            >
              <option value="" disabled className="text-gray-500 bg-white">
                -- Seleccione su recinto --
              </option>
              {establecimientos.map((est) => (
                <option key={est.rbd} value={est.rbd} className="text-gray-900 bg-white">
                  {est.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Código de Acceso</label>
            <input
              type="text"
              placeholder="Ej: DAEM-8F3A1C"
              value={codigoInput}
              onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
              className="w-full p-3 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-400 uppercase font-mono tracking-wider outline-none focus:ring-2 focus:ring-[#005EAD]"
              required
            />
          </div>

          <button
            type="submit"
            disabled={ingresando}
            className={`w-full mt-2 text-white font-bold py-3 rounded-lg transition-colors shadow-sm ${
              ingresando ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#6EAF26] hover:bg-[#5c9320]'
            }`}
          >
            {ingresando ? "Ingresando..." : "Ingresar al Catálogo"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <main className="max-w-[1600px] w-full mx-auto p-4 md:p-8 lg:p-10 flex flex-col lg:flex-row gap-8 xl:gap-14">
      <div className="flex-1 min-w-0">
        <div className="mb-6 pb-4 border-b border-gray-200 flex flex-col md:flex-row md:justify-between md:items-end gap-4">
          <div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#005EAD] tracking-tight">Catálogo de Suministros</h2>
          </div>

          <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm shadow-sm transition-all duration-300 ${
            tiempoRestante <= 60
              ? 'bg-red-100 text-red-700 border border-red-300 animate-pulse'
              : 'bg-blue-50 text-blue-700 border border-blue-200'
          }`}>
            <span>⏳ Expira en:</span>
            <span className="text-lg tabular-nums">{tiempoFormateado}</span>
          </div>
        </div>

        {/* BANNER INFORMATIVO DE POLÍTICAS DE SOLICITUD */}
        <div className="mb-8 bg-blue-50 border-l-4 border-[#005EAD] rounded-r-xl p-4 md:p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="text-2xl leading-none" aria-hidden="true">📢</span>
            <div className="text-sm text-gray-800 space-y-1.5">
              <h3 className="font-bold text-[#005EAD] text-base">
                Condiciones para la Solicitud de Insumos
              </h3>
              <ul className="list-disc ml-5 space-y-1">
                <li>
                  <strong>Máximo total:</strong> Puede solicitar hasta <strong>40 ítems</strong> por pedido.
                </li>
                <li>
                  <strong>Límite por modelo según stock en bodega:</strong> más de 20 un. (máx. <strong>6</strong>), entre 16 y 20 un. (máx. <strong>5</strong>), entre 10 y 15 un. (máx. <strong>4</strong>), entre 5 y 9 un. (máx. <strong>3</strong>), entre 2 y 4 un. (máx. <strong>2</strong>) y con 1 un. en stock (máx. <strong>1</strong>).
                </li>
                <li>
                  <strong>Frecuencia semanal:</strong> Los pedidos se realizan de forma semanal, con un límite de <strong>1 pedido por establecimiento por semana</strong>.
                </li>
              </ul>
            </div>
          </div>
        </div>

        <CatalogoFiltrado tintas={tintas} />
      </div>

      <aside className="w-full lg:w-[400px] flex-shrink-0">
        <SidebarCarrito />
      </aside>
    </main>
  );
}
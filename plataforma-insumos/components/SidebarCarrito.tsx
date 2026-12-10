"use client";

import { useCartStore } from '@/store/useCartStore';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

export default function SidebarCarrito() {
  const { carrito, removerDelCarrito, limpiarCarrito, establecimiento, logAccesoId } = useCartStore();
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();

  const totalItems = carrito.reduce((acc, item) => acc + item.cantidadCarrito, 0);

  const manejarEnvio = async () => {
    if (!establecimiento || carrito.length === 0) return;

    if (totalItems > 30) {
      alert("⚠️ Ha superado el límite de 30 insumos por pedido.");
      return;
    }

    setEnviando(true);

    try {
      const itemsPayload = carrito.map((item) => ({
        tinta_id: item.id,
        cantidad: item.cantidadCarrito,
      }));

      const { data: resultado, error: errorRpc } = await supabase.rpc(
        'crear_solicitud_insumos',
        {
          p_establecimiento_rbd: establecimiento.rbd,
          p_items: itemsPayload,
          p_log_acceso_id: logAccesoId ?? null,
        }
      );

      if (errorRpc) {
        const msg = errorRpc.message || "";

        if (msg.includes("REGLA_SEMANAL:")) {
          alert("🚫 RECHAZADO: El establecimiento ya solicitó insumos en los últimos 7 días.");
          return;
        }

        if (msg.includes("STOCK_CONFLICTO:")) {
          const detalle = msg.split("STOCK_CONFLICTO:")[1]?.trim() || "";
          alert(
            `⚠️ El stock en bodega cambió mientras armabas el pedido. Elimina y vuelve a agregar los siguientes insumos:\n\n${detalle}`
          );
          router.refresh();
          return;
        }

        if (msg.includes("LIMITE_TOTAL:")) {
          alert("⚠️ " + msg.split("LIMITE_TOTAL:")[1]?.trim());
          return;
        }

        throw errorRpc;
      }

      const solicitudId = resultado?.solicitud_id;
      const fechaPedido = resultado?.fecha || new Date().toISOString();

      const resCorreo = await fetch('/api/enviar-correo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          solicitudId,
          fechaPedido,
          establecimiento: establecimiento.nombre,
          detalles: carrito,
        }),
      });

      if (!resCorreo.ok) {
        const errorData = await resCorreo.json().catch(() => ({}));
        alert(`⚠️ El pedido N° ${solicitudId} se guardó en bodega, pero falló el envío de correo: ${errorData.error || resCorreo.statusText}`);
      } else {
        alert(`✅ ¡Solicitud N° ${solicitudId} ingresada con éxito! El stock ha sido actualizado y se ha notificado a Administración.`);
      }

      limpiarCarrito();
      router.refresh();
    } catch (error: any) {
      console.error(error);
      alert("❌ Error: " + (error?.message || "No se pudo procesar la solicitud."));
    } finally {
      setEnviando(false);
    }
  };

  if (carrito.length === 0) {
    return (
      <div className="bg-gray-50 p-6 rounded-xl border border-dashed border-gray-300 text-center lg:sticky lg:top-24 mb-10 lg:mb-0">
        <span className="text-3xl block mb-2 opacity-50">🛒</span>
        <p className="text-sm font-medium text-gray-500">Agregue insumos para solicitar</p>
      </div>
    );
  }

  return (
    <div className="bg-white p-5 rounded-xl shadow-lg border border-gray-100 lg:sticky lg:top-24 mb-10 lg:mb-0">
      <div className="bg-orange-50 border-l-4 border-[#F09B1A] p-3 mb-5 rounded-r text-sm text-orange-900 shadow-sm">
        <strong>⚠️ Políticas de Pedido:</strong>
        <ul className="list-disc ml-5 mt-1">
          <li>Máximo <strong>1 solicitud</strong> por semana.</li>
          <li>Límite de <strong>30 insumos</strong> por pedido.</li>
          <li>Tope por modelo según stock: <strong>6, 5, 4, 3, 2 o 1 un.</strong></li>
        </ul>
      </div>

      <h3 className="text-base font-bold text-[#005EAD] mb-4 border-b pb-2 flex justify-between items-center">
        <span>Resumen del Pedido</span>
        <div className="flex items-center gap-2 md:gap-3">
          <button onClick={limpiarCarrito} className="text-xs text-red-500 hover:text-red-700 font-bold underline transition-colors">
            Vaciar Todo
          </button>
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold text-white ${totalItems === 30 ? 'bg-red-500' : 'bg-[#F09B1A]'}`}>
            {totalItems}/30 ítems
          </span>
        </div>
      </h3>

      <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-2 custom-scrollbar">
        {carrito.map((item) => (
          <div key={item.id} className="flex justify-between items-center text-sm border-b border-gray-50 pb-2">
            <div className="flex-1 pr-3">
              <p className="font-semibold text-gray-800 line-clamp-2 leading-tight mb-1">{item.nombre_producto}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold bg-gray-100 px-2 py-1 rounded">x{item.cantidadCarrito}</span>
              <button onClick={() => removerDelCarrito(item.id)} className="text-red-400 font-bold hover:text-red-600 p-1">✕</button>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={manejarEnvio}
        disabled={enviando}
        className={`mt-5 w-full font-bold py-3 rounded-lg shadow-md transition-all text-white ${
          enviando ? "bg-gray-400 cursor-not-allowed" : "bg-[#6EAF26] hover:bg-[#5c9320]"
        }`}
      >
        {enviando ? "Verificando stock y enviando..." : "Enviar Solicitud"}
      </button>
    </div>
  );
}
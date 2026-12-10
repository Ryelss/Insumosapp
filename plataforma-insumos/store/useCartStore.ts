import { create } from 'zustand';

export function obtenerMaximoPermitido(stockDisponible: number): number {
  if (!stockDisponible || stockDisponible <= 0) return 0;
  if (stockDisponible > 20) return 6;
  if (stockDisponible >= 16) return 5;
  if (stockDisponible >= 10) return 4;
  if (stockDisponible >= 5) return 3;
  if (stockDisponible >= 2) return 2;
  return 1;
}

export interface Tinta {
  id: number;
  nombre_producto: string;
  cantidad: number;
  marca: string;
  tipo: string;
}

export interface CartItem extends Tinta {
  cantidadCarrito: number;
}

export interface Establecimiento {
  rbd: number;
  nombre: string;
}

interface CartStore {
  carrito: CartItem[];
  establecimiento: Establecimiento | null;
  logAccesoId: number | null;
  agregarAlCarrito: (tinta: Tinta, cantidadAAgregar: number) => void;
  actualizarCantidad: (id: number, nuevaCantidad: number) => void;
  removerDelCarrito: (id: number) => void;
  limpiarCarrito: () => void;
  setEstablecimiento: (est: Establecimiento | null) => void;
  setLogAccesoId: (id: number | null) => void;
}

export const useCartStore = create<CartStore>((set) => ({
  carrito: [],
  establecimiento: null,
  logAccesoId: null,

  agregarAlCarrito: (tinta, cantidadAAgregar) =>
    set((state) => {
      const maxPermitido = obtenerMaximoPermitido(tinta.cantidad);
      if (maxPermitido <= 0) return state;

      const existe = state.carrito.find((item) => item.id === tinta.id);

      if (existe) {
        const nuevaCantidad = Math.min(
          maxPermitido,
          existe.cantidadCarrito + cantidadAAgregar
        );

        if (nuevaCantidad <= 0) {
          return {
            carrito: state.carrito.filter((item) => item.id !== tinta.id),
          };
        }

        return {
          carrito: state.carrito.map((item) =>
            item.id === tinta.id
              ? { ...item, cantidad: tinta.cantidad, cantidadCarrito: nuevaCantidad }
              : item
          ),
        };
      }

      const cantidadInicial = Math.min(maxPermitido, Math.max(0, cantidadAAgregar));
      if (cantidadInicial <= 0) return state;

      return {
        carrito: [...state.carrito, { ...tinta, cantidadCarrito: cantidadInicial }],
      };
    }),

  actualizarCantidad: (id, nuevaCantidad) =>
    set((state) => {
      const itemActual = state.carrito.find((item) => item.id === id);
      if (!itemActual) return state;

      const maxPermitido = obtenerMaximoPermitido(itemActual.cantidad);
      const cantidadFinal = Math.min(maxPermitido, nuevaCantidad);

      if (cantidadFinal <= 0) {
        return {
          carrito: state.carrito.filter((item) => item.id !== id),
        };
      }

      return {
        carrito: state.carrito.map((item) =>
          item.id === id ? { ...item, cantidadCarrito: cantidadFinal } : item
        ),
      };
    }),

  removerDelCarrito: (id) =>
    set((state) => ({
      carrito: state.carrito.filter((item) => item.id !== id),
    })),

  limpiarCarrito: () => set({ carrito: [] }),

  setEstablecimiento: (est) => set({ establecimiento: est }),

  setLogAccesoId: (id) => set({ logAccesoId: id }),
}));
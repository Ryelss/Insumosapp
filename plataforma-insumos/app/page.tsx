import { supabase } from '@/lib/supabase';
import VistaPrincipal from '@/components/VistaPrincipal';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { data: tintas, error: errorTintas } = await supabase
    .from('tintas')
    .select('*')
    .order('nombre_producto', { ascending: true });

  const { data: establecimientos, error: errorEst } = await supabase
    .from('establecimientos')
    .select('*')
    .order('nombre', { ascending: true });

  if (errorTintas) console.error("Error cargando tintas:", errorTintas);
  if (errorEst) console.error("Error cargando establecimientos:", errorEst);

  return (
    <VistaPrincipal 
      tintas={tintas || []} 
      establecimientos={establecimientos || []} 
    />
  );
}
import { useEffect } from "react";
import { Toaster as Sonner } from "sonner";
import { markToasterMounted } from "@/lib/toast";

// Se carga en diferido desde LazyToaster. El efecto del hijo (<Sonner>, que se suscribe a los
// avisos) corre antes que este, así que al avisar de "montado" ya no se pierde ninguno.
export default function Toaster() {
  useEffect(markToasterMounted, []);
  return <Sonner theme="dark" position="bottom-right" richColors closeButton />;
}

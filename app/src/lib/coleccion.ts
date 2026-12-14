import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

/** Categoría especial: juegos que quiero jugar (los tenga o no). No es una tienda. */
export const QUIERO = "quiero_jugar";

export const TIENDAS: { id: string; nombre: string; grupo: "Lista" | "PC" | "Consola" | "Otra" }[] = [
  { id: QUIERO, nombre: "Quiero jugarlo", grupo: "Lista" },
  { id: "steam", nombre: "Steam", grupo: "PC" },
  { id: "epic", nombre: "Epic", grupo: "PC" },
  { id: "gog", nombre: "GOG", grupo: "PC" },
  { id: "microsoft", nombre: "Microsoft / Xbox", grupo: "PC" },
  { id: "ea", nombre: "EA", grupo: "PC" },
  { id: "ubisoft", nombre: "Ubisoft", grupo: "PC" },
  { id: "battlenet", nombre: "Battle.net", grupo: "PC" },
  { id: "amazon", nombre: "Amazon / Prime", grupo: "PC" },
  { id: "itch", nombre: "itch.io", grupo: "PC" },
  { id: "switch_fisico", nombre: "Switch físico", grupo: "Consola" },
  { id: "switch_digital", nombre: "Switch digital", grupo: "Consola" },
  { id: "playstation", nombre: "PlayStation", grupo: "Consola" },
  { id: "otra", nombre: "Otra", grupo: "Otra" },
];

export const TIENDAS_REALES = TIENDAS.filter((t) => t.id !== QUIERO);
export const nombreTienda = (id: string) => TIENDAS.find((t) => t.id === id)?.nombre ?? id;

export interface Comprado {
  id: string;
  key: string;
  title: string;
  cover: string | null;
  release_year: number | null;
  tienda: string;
  notas: string | null;
  created_at: string;
}

export type NuevoComprado = Pick<Comprado, "key" | "title" | "cover" | "release_year" | "tienda">;

/** Colección de juegos comprados (tabla "coleccion" en Supabase). */
export function useColeccion() {
  const [filas, setFilas] = useState<Comprado[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const out: Comprado[] = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await supabase.from("coleccion").select("*").order("title").range(desde, desde + 999);
      if (error) { setError(error.message); return; }
      out.push(...(data as Comprado[]));
      if (data.length < 1000) break;
    }
    setFilas(out);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const añadir = useCallback(async (nuevos: NuevoComprado[]) => {
    if (!nuevos.length) return;
    const { data, error } = await supabase.from("coleccion")
      .upsert(nuevos, { onConflict: "user_id,key,tienda", ignoreDuplicates: true }).select();
    if (error) { setError(error.message); return; }
    setFilas((prev) => [...(prev ?? []), ...(data as Comprado[])]);
  }, []);

  const quitar = useCallback(async (id: string) => {
    setFilas((prev) => (prev ?? []).filter((f) => f.id !== id));
    const { error } = await supabase.from("coleccion").delete().eq("id", id);
    if (error) setError(error.message);
  }, []);

  const notas = useCallback(async (key: string, texto: string | null) => {
    setFilas((prev) => (prev ?? []).map((f) => (f.key === key ? { ...f, notas: texto } : f)));
    const { error } = await supabase.from("coleccion").update({ notas: texto }).eq("key", key);
    if (error) setError(error.message);
  }, []);

  const portada = useCallback(async (key: string, cover: string | null, year: number | null) => {
    setFilas((prev) => (prev ?? []).map((f) => (f.key === key ? { ...f, cover, release_year: year ?? f.release_year } : f)));
    const cambios: Record<string, unknown> = { cover };
    if (year) cambios.release_year = year;
    const { error } = await supabase.from("coleccion").update(cambios).eq("key", key);
    if (error) setError(error.message);
  }, []);

  return { filas, error, añadir, quitar, notas, portada };
}

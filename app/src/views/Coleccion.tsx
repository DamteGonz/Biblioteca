import { useEffect, useMemo, useState } from "react";
import { Cover } from "../components/Cover";
import { Icon } from "../components/Icon";
import { NotaBadge } from "../components/RatingPicker";
import { Sheet } from "../components/Sheet";
import { buscar, type Resultado } from "../lib/buscar";
import { QUIERO, TIENDAS, TIENDAS_REALES, nombreTienda, useColeccion, type Comprado, type NuevoComprado } from "../lib/coleccion";
import { useStore } from "../lib/store";

interface Juego { key: string; title: string; cover: string | null; release_year: number | null; filas: Comprado[] }

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function Coleccion({ onVolver }: { onVolver: () => void }) {
  const { filas, error, añadir, quitar, notas, portada } = useColeccion();
  const { items } = useStore();
  const [tienda, setTienda] = useState<string | null>(null);
  const [sinJugar, setSinJugar] = useState(false);
  const [q, setQ] = useState("");
  const [añadiendo, setAñadiendo] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);

  const jugados = useMemo(() => {
    const m = new Map<string, number | null>();
    for (const it of items) if (it.type === "game" && ["visto", "en_curso", "en_emision"].includes(it.status)) m.set(it.key, it.rating);
    return m;
  }, [items]);

  const juegos = useMemo(() => {
    const m = new Map<string, Juego>();
    for (const f of filas ?? []) {
      const j = m.get(f.key) ?? { key: f.key, title: f.title, cover: f.cover, release_year: f.release_year, filas: [] };
      j.filas.push(f);
      m.set(f.key, j);
    }
    return [...m.values()].sort((a, b) => a.title.localeCompare(b.title));
  }, [filas]);

  const cuentas = useMemo(() => {
    const c = new Map<string, number>();
    for (const f of filas ?? []) c.set(f.tienda, (c.get(f.tienda) ?? 0) + 1);
    return c;
  }, [filas]);

  const visibles = juegos.filter((j) =>
    (!tienda || j.filas.some((f) => f.tienda === tienda)) &&
    (!sinJugar || !jugados.has(j.key)) &&
    (!q.trim() || norm(j.title).includes(norm(q))));

  const juegoAbierto = juegos.find((j) => j.key === abierto) ?? null;

  return (
    <section className="coleccion">
      <header className="cabecera">
        <button className="enlace con-icono volver" onClick={onVolver}><Icon name="deshacer" size={16} />Archivo</button>
        <p className="eyebrow">Privado · lo que tengo comprado</p>
        <h1>Colección<sup>{juegos.length}</sup></h1>
        <label className="buscar">
          <Icon name="buscar" size={18} />
          <input type="search" placeholder="Buscar en mi colección" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        </label>
      </header>

      <div className="chips" aria-label="Tienda">
        <button className={`chip ${tienda == null ? "on" : ""}`} onClick={() => setTienda(null)}>Todas</button>
        {TIENDAS.filter((t) => t.id === QUIERO || cuentas.get(t.id)).map((t) => (
          <button key={t.id} className={`chip ${t.id === QUIERO ? "chip-quiero" : ""} ${tienda === t.id ? "on" : ""}`} onClick={() => setTienda(tienda === t.id ? null : t.id)}>
            {t.id === QUIERO && <Icon name="nota" size={13} fill={tienda === QUIERO} />}{t.nombre}<span className="contador">{cuentas.get(t.id) ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="fila-controles">
        <div className="segmentado">
          <button className={!sinJugar ? "on" : ""} onClick={() => setSinJugar(false)}>Todos</button>
          <button className={sinJugar ? "on" : ""} onClick={() => setSinJugar(true)}>Sin jugar</button>
        </div>
        <button className="btn primario compacto" onClick={() => setAñadiendo(true)}><Icon name="mas" size={16} />Añadir</button>
      </div>

      {error && <p className="aviso error">{error}</p>}
      <p className="resumen-lista"><span>{visibles.length} juegos</span>{sinJugar && <span>tu lista de pendientes</span>}</p>

      {filas === null ? <p className="vacio">Cargando…</p> : visibles.length === 0 ? (
        <p className="vacio">{juegos.length === 0 ? "Aún no has añadido juegos. Pulsa Añadir." : "Nada con estos filtros."}</p>
      ) : (
        <ul className="rejilla">
          {visibles.map((j) => (
            <li key={j.key}>
              <button className="tarjeta" onClick={() => setAbierto(j.key)}>
                <Cover src={j.cover} title={j.title} type="game" />
                {jugados.has(j.key) && <NotaBadge n={jugados.get(j.key) ?? null} />}
                <span className="tarjeta-titulo">{j.title}</span>
                {j.filas.some((f) => f.tienda === QUIERO) && <span className="etiqueta quiero" title="Quiero jugarlo" aria-label="Quiero jugarlo"><Icon name="nota" size={14} fill /></span>}
                <span className="tarjeta-tiendas">{j.filas.filter((f) => f.tienda !== QUIERO).map((f) => nombreTienda(f.tienda)).join(" · ") || "Sin comprar"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <AñadirJuegos open={añadiendo} onClose={() => setAñadiendo(false)} añadir={añadir} />

      <Sheet open={!!juegoAbierto} onClose={() => setAbierto(null)} title={juegoAbierto?.title}>
        {juegoAbierto && (
          <FichaColeccion juego={juegoAbierto} jugado={jugados.has(juegoAbierto.key)} nota={jugados.get(juegoAbierto.key) ?? null}
            añadir={añadir} quitar={quitar} guardarNotas={notas} cambiarPortada={portada} onCerrar={() => setAbierto(null)} />
        )}
      </Sheet>
    </section>
  );
}

function SelectorTiendas({ valor, onChange, multiple = true, conQuiero = true }: { valor: string[]; onChange: (v: string[]) => void; multiple?: boolean; conQuiero?: boolean }) {
  return (
    <div className="chips envolver">
      {(conQuiero ? TIENDAS : TIENDAS_REALES).map((t) => {
        const on = valor.includes(t.id);
        return (
          <button key={t.id} type="button" className={`chip suave ${on ? "on" : ""}`}
            onClick={() => onChange(multiple ? (on ? valor.filter((x) => x !== t.id) : [...valor, t.id]) : [t.id])}>
            {t.nombre}
          </button>
        );
      })}
    </div>
  );
}

function FichaColeccion({ juego, jugado, nota, añadir, quitar, guardarNotas, cambiarPortada, onCerrar }: {
  juego: Juego; jugado: boolean; nota: number | null;
  añadir: (n: NuevoComprado[]) => Promise<void>; quitar: (id: string) => Promise<void>;
  guardarNotas: (key: string, t: string | null) => Promise<void>;
  cambiarPortada: (key: string, cover: string | null, year: number | null) => Promise<void>; onCerrar: () => void;
}) {
  const [nuevas, setNuevas] = useState<string[]>([]);
  const [buscandoPortada, setBuscandoPortada] = useState(false);
  const [qPortada, setQPortada] = useState(juego.title.replace(/\s*\(.*\)\s*$/, ""));
  const [portadas, setPortadas] = useState<Resultado[] | null>(null);

  useEffect(() => {
    if (!buscandoPortada || qPortada.trim().length < 2) return;
    let vivo = true;
    setPortadas(null);
    const t = setTimeout(() => buscar("game", qPortada.trim())
      .then((r) => vivo && setPortadas(r.filter((x) => x.c)))
      .catch(() => vivo && setPortadas([])), 300);
    return () => { vivo = false; clearTimeout(t); };
  }, [buscandoPortada, qPortada]);
  const tiene = juego.filas.map((f) => f.tienda);
  const filaQuiero = juego.filas.find((f) => f.tienda === QUIERO);
  const compras = juego.filas.filter((f) => f.tienda !== QUIERO);
  const base = { key: juego.key, title: juego.title, cover: juego.cover, release_year: juego.release_year };
  return (
    <div className="ficha">
      <div className="ficha-top">
        <Cover src={juego.cover} title={juego.title} type="game" className="ficha-cover" />
        <div className="ficha-datos">
          <p className="ficha-tipo">Juego{juego.release_year ? ` · ${juego.release_year}` : ""}</p>
          <div className="ficha-nota">
            {jugado ? (nota != null ? <NotaBadge n={nota} grande /> : <span className="sin-nota">Jugado, sin nota</span>) : <span className="sin-nota">Sin jugar</span>}
          </div>
          <button className="enlace pequeño" onClick={() => setBuscandoPortada(!buscandoPortada)}>{juego.cover ? "Cambiar portada" : "Buscar portada"}</button>
        </div>
      </div>

      {buscandoPortada && (
        <div className="campo">
          <label>Buscar portada
            <input type="search" value={qPortada} onChange={(e) => setQPortada(e.target.value)} />
          </label>
          {portadas === null ? <p className="ayuda">Buscando…</p> : portadas.length === 0 ? <p className="ayuda">Sin resultados.</p> : (
            <div className="portadas">
              {portadas.map((p) => (
                <button key={p.k} className="portada-opcion" onClick={() => { cambiarPortada(juego.key, p.c, p.y); setBuscandoPortada(false); }}>
                  <Cover src={p.c} title={p.t} type="game" />
                  <small>{p.t}{p.y ? ` · ${p.y}` : ""}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button className={`btn quiero-btn ${filaQuiero ? "on" : ""}`} onClick={() => {
        if (filaQuiero) { quitar(filaQuiero.id); if (!compras.length) onCerrar(); }
        else añadir([{ ...base, tienda: QUIERO }]);
      }}>
        <Icon name="nota" size={18} fill={!!filaQuiero} />{filaQuiero ? "En mi lista de Quiero jugarlo" : "Añadir a Quiero jugarlo"}
      </button>

      <h3>Lo tengo en</h3>
      {compras.length === 0 && <p className="vacio pequeño">Aún no lo tienes comprado.</p>}
      <ul className="historial">
        {compras.map((f) => (
          <li key={f.id}>
            <span>{nombreTienda(f.tienda)}</span>
            <button className="enlace pequeño" onClick={() => {
              if (!confirm(`¿Quitar ${juego.title} de ${nombreTienda(f.tienda)}?`)) return;
              quitar(f.id);
              if (juego.filas.length === 1) onCerrar();
            }}>Quitar</button>
          </li>
        ))}
      </ul>

      <h3>{compras.length ? "Añadir otra tienda" : "¿Lo has comprado?"}</h3>
      <SelectorTiendas conQuiero={false} valor={nuevas} onChange={(v) => setNuevas(v.filter((x) => !tiene.includes(x)))} />
      <button className="btn" disabled={!nuevas.length} onClick={async () => {
        await añadir(nuevas.map((t) => ({ ...base, tienda: t })));
        setNuevas([]);
      }}>Añadir {nuevas.length > 0 && `(${nuevas.length})`}</button>

      <h3>Notas</h3>
      <textarea rows={3} placeholder="Edición, DLC incluidos, dónde está la caja…" defaultValue={juego.filas[0]?.notas ?? ""}
        onBlur={(e) => e.target.value !== (juego.filas[0]?.notas ?? "") && guardarNotas(juego.key, e.target.value || null)} />
    </div>
  );
}

function AñadirJuegos({ open, onClose, añadir }: { open: boolean; onClose: () => void; añadir: (n: NuevoComprado[]) => Promise<void> }) {
  const [modo, setModo] = useState<"uno" | "varios">("uno");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Resultado[]>([]);
  const [elegido, setElegido] = useState<Resultado | null>(null);
  const [tiendas, setTiendas] = useState<string[]>([]);
  const [lista, setLista] = useState("");
  const [progreso, setProgreso] = useState<{ hechos: number; total: number; sinPortada: string[] } | null>(null);

  useEffect(() => {
    if (!open) { setModo("uno"); setQ(""); setRes([]); setElegido(null); setTiendas([]); setLista(""); setProgreso(null); }
  }, [open]);

  useEffect(() => {
    const t = q.trim();
    if (modo !== "uno" || t.length < 2) { setRes([]); return; }
    let vivo = true;
    const id = setTimeout(() => buscar("game", t).then((r) => vivo && setRes(r)).catch(() => vivo && setRes([])), 300);
    return () => { vivo = false; clearTimeout(id); };
  }, [q, modo]);

  async function guardarUno() {
    const j = elegido ?? { k: `local:game-${Date.now()}`, t: q.trim(), y: null, c: null };
    await añadir(tiendas.map((t) => ({ key: j.k, title: j.t, cover: j.c, release_year: j.y, tienda: t })));
    onClose();
  }

  async function guardarVarios() {
    const titulos = [...new Set(lista.split("\n").map((l) => l.trim()).filter(Boolean))];
    const sinPortada: string[] = [];
    setProgreso({ hechos: 0, total: titulos.length, sinPortada });
    for (let i = 0; i < titulos.length; i++) {
      const titulo = titulos[i];
      let j: Resultado = { k: `local:game-${norm(titulo).replace(/ /g, "-")}`, t: titulo, y: null, c: null };
      try {
        const r = await buscar("game", titulo);
        const exacto = r.find((x) => norm(x.t) === norm(titulo));
        if (exacto ?? r[0]) j = exacto ?? r[0];
        else sinPortada.push(titulo);
      } catch { sinPortada.push(titulo); }
      await añadir(tiendas.map((t) => ({ key: j.k, title: j.t, cover: j.c, release_year: j.y, tienda: t })));
      setProgreso({ hechos: i + 1, total: titulos.length, sinPortada: [...sinPortada] });
    }
  }

  const nLineas = lista.split("\n").filter((l) => l.trim()).length;

  return (
    <Sheet open={open} onClose={onClose} title="Añadir a la colección">
      <div className="segmentado ancho">
        <button className={modo === "uno" ? "on" : ""} onClick={() => setModo("uno")}>Un juego</button>
        <button className={modo === "varios" ? "on" : ""} onClick={() => setModo("varios")}>Varios de golpe</button>
      </div>

      {modo === "uno" ? (
        <>
          {!elegido ? (
            <>
              <input className="buscar ancho" type="search" autoFocus placeholder="Título del juego" value={q} onChange={(e) => setQ(e.target.value)} />
              <ul className="resultados">
                {res.map((r) => (
                  <li key={r.k}>
                    <button className="resultado" onClick={() => setElegido(r)}>
                      <Cover src={r.c} title={r.t} type="game" className="mini" />
                      <span><strong>{r.t}</strong><small>{r.y ?? ""}</small></span>
                    </button>
                  </li>
                ))}
              </ul>
              {q.trim().length >= 2 && <button className="btn" onClick={() => setElegido({ k: `local:game-${Date.now()}`, t: q.trim(), y: null, c: null })}>Añadir «{q.trim()}» a mano</button>}
            </>
          ) : (
            <div className="ficha-top">
              <Cover src={elegido.c} title={elegido.t} type="game" className="ficha-cover" />
              <div className="ficha-datos">
                <strong>{elegido.t}</strong>
                <p className="ficha-original">{elegido.y ?? ""}</p>
                <button className="enlace pequeño" onClick={() => setElegido(null)}>Cambiar</button>
              </div>
            </div>
          )}
          <h3>¿Dónde lo tienes? <small>(o márcalo como Quiero jugarlo)</small></h3>
          <SelectorTiendas valor={tiendas} onChange={setTiendas} />
          <button className="btn primario" disabled={!tiendas.length || (!elegido && q.trim().length < 2)} onClick={guardarUno}>Guardar</button>
        </>
      ) : progreso ? (
        <div className="progreso">
          <p className="grande">{progreso.hechos} / {progreso.total}</p>
          <p className="ayuda">{progreso.hechos < progreso.total ? "Buscando portadas y guardando…" : "¡Hecho!"}</p>
          {progreso.sinPortada.length > 0 && <p className="ayuda">Sin encontrar (añadidos sin portada): {progreso.sinPortada.join(", ")}</p>}
          {progreso.hechos === progreso.total && <button className="btn primario" onClick={onClose}>Cerrar</button>}
        </div>
      ) : (
        <>
          <p className="ayuda">Pega un juego por línea. Busco cada uno en IGDB y lo añado con su portada a la tienda que elijas.</p>
          <textarea rows={8} placeholder={"Hades\nCeleste\nThe Witcher 3"} value={lista} onChange={(e) => setLista(e.target.value)} />
          <h3>Tienda</h3>
          <SelectorTiendas valor={tiendas} onChange={setTiendas} multiple={false} />
          <button className="btn primario" disabled={!tiendas.length || !nLineas} onClick={guardarVarios}>Añadir {nLineas || ""} juegos</button>
        </>
      )}
    </Sheet>
  );
}

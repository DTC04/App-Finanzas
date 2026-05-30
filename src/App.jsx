import { useState, useEffect, useRef } from "react";
import { supabase } from "./supabaseClient";

const CATEGORIAS = [
  { id: "uber",         label: "🚗 Uber",          color: "#2563eb" },
  { id: "comida",       label: "🍔 Comida",         color: "#f59e0b" },
  { id: "salud",        label: "🏥 Salud",          color: "#10b981" },
  { id: "entretención", label: "🎮 Entretención",   color: "#8b5cf6" },
  { id: "pelo",         label: "✂️ Corte pelo",     color: "#ec4899" },
  { id: "pareja",       label: "Pareja 💖",         color: "#f43f5e" },
  { id: "locomocion",   label: "Locomoción 🚍",     color: "#0ea5e9" },
  { id: "remedios",     label: "Remedios 💊",       color: "#14b8a6" },
  { id: "deudas",       label: "Deudas 💼",         color: "#a855f7" },
  { id: "otro",         label: "📦 Otro",           color: "#6b7280" },
];

const fmt = (n) => "$" + Math.abs(Math.round(n)).toLocaleString("es-CL");

const getMesLabel = () =>
  new Date().toLocaleDateString("es-CL", { month: "long", year: "numeric" });

// Verificación de credenciales de Supabase
const hasSupabaseCreds =
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_ANON_KEY &&
  import.meta.env.VITE_SUPABASE_URL !== "YOUR_SUPABASE_URL" &&
  import.meta.env.VITE_SUPABASE_URL.trim() !== "";

export default function App() {
  const [movimientos, setMovimientos]   = useState([]);
  const [sueldo, setSueldo]             = useState(700000);
  const [editandoSueldo, setEditandoSueldo] = useState(false);
  const [sueldoInput, setSueldoInput]   = useState("700000");
  const [desc, setDesc]                 = useState("");
  const [monto, setMonto]               = useState("");
  const [cat, setCat]                   = useState("uber");
  const [saving, setSaving]             = useState(false);
  const [loading, setLoading]           = useState(true);
  const [tab, setTab]                   = useState("home");
  const [deleteId, setDeleteId]         = useState(null);
  const [editId, setEditId]             = useState(null);
  const [modo, setModo]                 = useState("gasto");
  const dragIdx    = useRef(null);
  const dragOverIdx = useRef(null);
  const [dragging, setDragging]         = useState(null);
  const touchStartY   = useRef(null);
  const touchStartIdx = useRef(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      if (hasSupabaseCreds) {
        try {
          // Cargar sueldo base (id=1)
          const { data: sueldoData, error: sErr } = await supabase
            .from("sueldo")
            .select("monto")
            .eq("id", 1)
            .single();
          
          if (!sErr && sueldoData) {
            setSueldo(parseFloat(sueldoData.monto));
          } else if (sErr && sErr.code === "PGRST116") {
            // Si no existe, creamos el inicial
            await supabase.from("sueldo").insert({ id: 1, monto: 700000 });
            setSueldo(700000);
          }

          // Cargar movimientos ordenados por 'orden' asc
          const { data: movsData, error: mErr } = await supabase
            .from("movimientos")
            .select("*")
            .order("orden", { ascending: true });

          if (!mErr && movsData) {
            setMovimientos(movsData);
          }
        } catch (err) {
          console.error("Error al cargar datos desde Supabase:", err);
        }
      } else {
        // Fallback a localStorage
        try {
          const localSueldo = localStorage.getItem("diego-sueldo-v2");
          if (localSueldo) setSueldo(parseFloat(localSueldo));
          
          const localMovs = localStorage.getItem("diego-movs-v2");
          if (localMovs) setMovimientos(JSON.parse(localMovs));
        } catch (_) {}
      }
      setLoading(false);
    })();
  }, []);

  const guardarSueldo = async () => {
    const val = parseFloat(sueldoInput.replace(/\./g, "").replace(",", "."));
    if (!isNaN(val) && val > 0) {
      setSaving(true);
      if (hasSupabaseCreds) {
        try {
          await supabase.from("sueldo").upsert({ id: 1, monto: val });
          setSueldo(val);
        } catch (err) {
          console.error("Error al actualizar sueldo en Supabase:", err);
        }
      } else {
        localStorage.setItem("diego-sueldo-v2", String(val));
        setSueldo(val);
      }
      setSaving(false);
    }
    setEditandoSueldo(false);
  };

  const agregar = async () => {
    const m = parseFloat(monto.replace(/\./g, "").replace(",", "."));
    if (!desc.trim() || isNaN(m) || m <= 0) return;
    
    setSaving(true);
    
    // Determinar orden para que aparezca arriba al ordenar asc
    const minOrden = movimientos.length === 0 ? 0 : Math.min(...movimientos.map(mov => mov.orden));
    const nuevoOrden = minOrden - 1;

    const nuevo = {
      id: Date.now(),
      desc: desc.trim(),
      monto: m,
      cat: modo === "ingreso" ? "ingreso" : cat,
      tipo: modo,
      fecha: new Date().toLocaleDateString("es-CL"),
      hora: new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }),
      orden: nuevoOrden
    };

    if (hasSupabaseCreds) {
      try {
        const { error } = await supabase.from("movimientos").insert(nuevo);
        if (!error) {
          setMovimientos([nuevo, ...movimientos]);
          setDesc("");
          setMonto("");
        } else {
          console.error("Error al insertar en Supabase:", error);
        }
      } catch (err) {
        console.error("Error al agregar movimiento:", err);
      }
    } else {
      const updated = [nuevo, ...movimientos];
      setMovimientos(updated);
      localStorage.setItem("diego-movs-v2", JSON.stringify(updated));
      setDesc("");
      setMonto("");
    }
    setSaving(false);
  };

  const eliminar = async (id) => {
    setSaving(true);
    if (hasSupabaseCreds) {
      try {
        const { error } = await supabase.from("movimientos").delete().eq("id", id);
        if (!error) {
          setMovimientos(movimientos.filter((m) => m.id !== id));
        }
      } catch (err) {
        console.error("Error al eliminar de Supabase:", err);
      }
    } else {
      const updated = movimientos.filter((m) => m.id !== id);
      setMovimientos(updated);
      localStorage.setItem("diego-movs-v2", JSON.stringify(updated));
    }
    setSaving(false);
    setDeleteId(null);
  };

  const cambiarCategoria = async (id, nuevaCat) => {
    setSaving(true);
    if (hasSupabaseCreds) {
      try {
        const { error } = await supabase
          .from("movimientos")
          .update({ cat: nuevaCat })
          .eq("id", id);
        if (!error) {
          setMovimientos(movimientos.map((m) => m.id === id ? { ...m, cat: nuevaCat } : m));
        }
      } catch (err) {
        console.error("Error al actualizar categoría en Supabase:", err);
      }
    } else {
      const updated = movimientos.map((m) => m.id === id ? { ...m, cat: nuevaCat } : m);
      setMovimientos(updated);
      localStorage.setItem("diego-movs-v2", JSON.stringify(updated));
    }
    setSaving(false);
    setEditId(null);
  };

  const onDragStart = (idx) => { dragIdx.current = idx; setDragging(idx); };
  const onDragEnter = (idx) => { dragOverIdx.current = idx; };
  const onDragEnd   = async () => {
    const from = dragIdx.current, to = dragOverIdx.current;
    if (from !== null && to !== null && from !== to) {
      const updated = [...movimientos];
      const [moved] = updated.splice(from, 1);
      updated.splice(to, 0, moved);
      
      const conOrden = updated.map((m, idx) => ({ ...m, orden: idx }));
      setMovimientos(conOrden);
      
      setSaving(true);
      if (hasSupabaseCreds) {
        try {
          const updates = conOrden.map(m => ({
            id: m.id,
            desc: m.desc,
            monto: m.monto,
            cat: m.cat,
            tipo: m.tipo,
            fecha: m.fecha,
            hora: m.hora,
            orden: m.orden
          }));
          await supabase.from("movimientos").upsert(updates);
        } catch (err) {
          console.error("Error al reordenar en Supabase:", err);
        }
      } else {
        localStorage.setItem("diego-movs-v2", JSON.stringify(conOrden));
      }
      setSaving(false);
    }
    dragIdx.current = null; dragOverIdx.current = null; setDragging(null);
  };

  const onTouchStart = (e, idx) => {
    touchStartY.current = e.touches[0].clientY;
    touchStartIdx.current = idx;
    dragIdx.current = idx;
    setDragging(idx);
  };
  const onTouchMove = (e) => {
    const diff = e.touches[0].clientY - touchStartY.current;
    dragOverIdx.current = Math.max(0, Math.min(movimientos.length - 1, touchStartIdx.current + Math.round(diff / 64)));
  };
  const onTouchEnd = async () => { await onDragEnd(); };

  const totalGastado   = movimientos.filter(m => m.tipo !== "ingreso").reduce((a, b) => a + b.monto, 0);
  const totalIngresado = movimientos.filter(m => m.tipo === "ingreso").reduce((a, b) => a + b.monto, 0);
  const saldoBase  = sueldo + totalIngresado;
  const disponible = saldoBase - totalGastado;
  const pct        = Math.min((totalGastado / saldoBase) * 100, 100);

  const porCategoria = CATEGORIAS.map((c) => ({
    ...c,
    total: movimientos.filter((m) => m.cat === c.id && m.tipo !== "ingreso").reduce((a, b) => a + b.monto, 0),
  })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);

  const catInfo = (id) => {
    if (id === "ingreso") return { label: "💰 Ingreso extra", color: "#34d399" };
    return CATEGORIAS.find((c) => c.id === id) || CATEGORIAS[CATEGORIAS.length - 1];
  };

  if (loading) return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:"100vh", background:"#0f172a", color:"#94a3b8", fontFamily:"monospace", fontSize:14 }}>
      cargando...
    </div>
  );

  const esIngreso = modo === "ingreso";

  return (
    <div style={{ fontFamily:"'DM Sans', sans-serif", background:"#0f172a", minHeight:"100vh", color:"#f1f5f9", maxWidth:420, margin:"0 auto", display:"flex", flexDirection:"column" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        input { outline:none; }
        button { cursor:pointer; border:none; }
        .pill:active { transform:scale(0.96); }
        .drag-row { cursor:grab; transition:opacity 0.15s; user-select:none; }
      `}</style>

      {/* AVISO DE CONEXIÓN */}
      {!hasSupabaseCreds && (
        <div style={{ background:"#1e293b", padding:"8px 16px", fontSize:11, color:"#fbbf24", textAlign:"center", borderBottom:"1px solid #334155" }}>
          ⚠️ Modo local activo. Configura `.env.local` con tus llaves de Supabase para guardar en la nube.
        </div>
      )}

      {/* HEADER */}
      <div style={{ padding:"20px 20px 0", background:"linear-gradient(180deg,#1e293b 0%,#0f172a 100%)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:16 }}>
          <div>
            <p style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:2, fontFamily:"'DM Mono',monospace", marginBottom:4 }}>{getMesLabel()}</p>
            <h1 style={{ fontSize:22, fontWeight:700 }}>Mis finanzas</h1>
          </div>

          {/* Sueldo editable */}
          <div style={{ textAlign:"right" }}>
            <p style={{ fontSize:10, color:"#64748b", marginBottom:4 }}>Saldo inicial</p>
            {editandoSueldo ? (
              <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                <input
                  value={sueldoInput}
                  onChange={e => setSueldoInput(e.target.value.replace(/[^0-9]/g,""))}
                  autoFocus
                  style={{ width:110, background:"#0f172a", border:"1.5px solid #34d399", borderRadius:8, padding:"4px 8px", color:"#34d399", fontSize:14, fontFamily:"'DM Mono',monospace", fontWeight:600, textAlign:"right" }}
                />
                <button onClick={guardarSueldo} style={{ background:"#34d399", color:"#fff", borderRadius:8, padding:"4px 8px", fontSize:12, fontWeight:700 }}>✓</button>
              </div>
            ) : (
              <button onClick={() => { setSueldoInput(String(Math.round(sueldo))); setEditandoSueldo(true); }}
                style={{ background:"transparent", padding:0, textAlign:"right" }}>
                <p style={{ fontSize:16, fontWeight:600, color:"#34d399", fontFamily:"'DM Mono',monospace" }}>{fmt(sueldo)} <span style={{ fontSize:11, color:"#475569" }}>✏️</span></p>
              </button>
            )}
          </div>
        </div>

        {/* Barra */}
        <div style={{ background:"#1e293b", borderRadius:16, padding:16, marginBottom:16 }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
            <span style={{ fontSize:12, color:"#94a3b8" }}>Saldo disponible</span>
            <span style={{ fontSize:12, color:"#64748b", fontFamily:"'DM Mono',monospace" }}>{fmt(saldoBase)}</span>
          </div>
          <div style={{ background:"#0f172a", borderRadius:8, height:10, overflow:"hidden", marginBottom:10 }}>
            <div style={{ width: `${pct}%`, height:"100%", borderRadius:8, background: pct<60?"#34d399":pct<85?"#fbbf24":"#f87171", transition:"width 0.5s" }} />
          </div>
          <div style={{ display:"flex", justifyContent:"space-between" }}>
            <div>
              <p style={{ fontSize:10, color:"#64748b", marginBottom:2 }}>Gastado</p>
              <p style={{ fontSize:20, fontWeight:700, color:"#f87171", fontFamily:"'DM Mono',monospace" }}>{fmt(totalGastado)}</p>
            </div>
            <div style={{ textAlign:"right" }}>
              <p style={{ fontSize:10, color:"#64748b", marginBottom:2 }}>Disponible</p>
              <p style={{ fontSize:20, fontWeight:700, color:disponible>=0?"#34d399":"#f87171", fontFamily:"'DM Mono',monospace" }}>
                {disponible>=0 ? fmt(disponible) : "-"+fmt(Math.abs(disponible))}
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display:"flex", gap:4, background:"#1e293b", borderRadius:12, padding:4 }}>
          {[["home","💸 Anotar"],["stats","📊 Resumen"],["hist","📋 Historial"]].map(([t,label]) => (
            <button key={t} onClick={() => setTab(t)} style={{
              flex:1, padding:"8px 4px", borderRadius:8, fontSize:12, fontWeight:600,
              background:tab===t?"#0f172a":"transparent",
              color:tab===t?"#f1f5f9":"#64748b", fontFamily:"'DM Sans',sans-serif"
            }}>{label}</button>
          ))}
        </div>
      </div>

      {/* CONTENT */}
      <div style={{ flex:1, padding:"16px 20px 100px", overflowY:"auto" }}>

        {/* TAB ANOTAR */}
        {tab==="home" && (
          <div>
            <div style={{ display:"flex", gap:8, marginBottom:16 }}>
              <button className="pill" onClick={() => setModo("gasto")} style={{ flex:1, padding:12, borderRadius:12, fontSize:14, fontWeight:700, background:!esIngreso?"#f87171":"#1e293b", color:!esIngreso?"#fff":"#64748b", border: `1.5px solid ${!esIngreso?"#f87171":"#334155"}` }}>− Gasto</button>
              <button className="pill" onClick={() => setModo("ingreso")} style={{ flex:1, padding:12, borderRadius:12, fontSize:14, fontWeight:700, background:esIngreso?"#34d399":"#1e293b", color:esIngreso?"#fff":"#64748b", border: `1.5px solid ${esIngreso?"#34d399":"#334155"}` }}>+ Ingreso</button>
            </div>

            <p style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:2, marginBottom:12, fontFamily:"'DM Mono',monospace" }}>
              {esIngreso ? "Nuevo ingreso" : "Nuevo gasto"}
            </p>

            <input value={desc} onChange={e => setDesc(e.target.value)}
              placeholder={esIngreso ? "Ej: Pago extra, Devolución..." : "Ej: Uber al médico, Corte de pelo..."}
              style={{ width:"100%", background:"#1e293b", border: `1.5px solid ${esIngreso?"#34d399":"#334155"}`, borderRadius:12, padding:"14px 16px", color:"#f1f5f9", fontSize:15, marginBottom:10 }}
            />
            <div style={{ position:"relative", marginBottom:14 }}>
              <span style={{ position:"absolute", left:16, top:"50%", transform:"translateY(-50%)", color:"#64748b", fontSize:15 }}>$</span>
              <input value={monto} onChange={e => setMonto(e.target.value.replace(/[^0-9]/g,""))}
                placeholder="0" type="number" inputMode="numeric"
                style={{ width:"100%", background:"#1e293b", border: `1.5px solid ${esIngreso?"#34d399":"#334155"}`, borderRadius:12, padding:"14px 16px 14px 30px", color:"#f1f5f9", fontSize:22, fontFamily:"'DM Mono',monospace", fontWeight:600 }}
              />
            </div>

            <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:16 }}>
              {CATEGORIAS.map(c => (
                <button key={c.id} className="pill" onClick={() => setCat(c.id)} style={{
                  padding:"8px 14px", borderRadius:20, fontSize:13, fontWeight:500,
                  background:cat===c.id?c.color:"#1e293b", color:cat===c.id?"#fff":"#94a3b8",
                  border: `1.5px solid ${cat===c.id?c.color:"#334155"}`
                }}>{c.label}</button>
              ))}
            </div>

            <button className="pill" onClick={agregar} style={{
              width:"100%", padding:16, borderRadius:14, fontSize:16, fontWeight:700,
              background: desc.trim()&&monto ? (esIngreso?"linear-gradient(135deg,#34d399,#059669)":"linear-gradient(135deg,#f87171,#dc2626)") : "#1e293b",
              color: desc.trim()&&monto?"#fff":"#475569", transition:"all 0.2s"
            }}>{saving?"Guardando...": esIngreso?"Anotar ingreso →":"Anotar gasto →"}</button>

            {movimientos.length > 0 && (
              <div style={{ marginTop:24 }}>
                <p style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:2, marginBottom:12, fontFamily:"'DM Mono',monospace" }}>Últimos movimientos</p>
                {movimientos.slice(0,3).map(m => {
                  const c = catInfo(m.cat);
                  const esI = m.tipo==="ingreso";
                  return (
                    <div key={m.id} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"12px 14px", background:"#1e293b", borderRadius:12, marginBottom:8 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <div style={{ width:8, height:8, borderRadius:"50%", background:c.color, flexShrink:0 }} />
                        <div>
                          <p style={{ fontSize:14, fontWeight:500 }}>{m.desc}</p>
                          <p style={{ fontSize:11, color:"#64748b" }}>{m.fecha} · {m.hora}</p>
                        </div>
                      </div>
                      <p style={{ fontSize:15, fontWeight:700, color:esI?"#34d399":"#f87171", fontFamily:"'DM Mono',monospace" }}>{esI?"+":"-"}{fmt(m.monto)}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB RESUMEN */}
        {tab==="stats" && (
          <div>
            {totalIngresado > 0 && (
              <>
                <p style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:2, marginBottom:12, fontFamily:"'DM Mono',monospace" }}>Ingresos extra</p>
                {movimientos.filter(m=>m.tipo==="ingreso").map(m => (
                  <div key={m.id} style={{ display:"flex", justifyContent:"space-between", padding:"11px 14px", background:"#1e293b", borderRadius:10, marginBottom:6 }}>
                    <span style={{ fontSize:14, color:"#94a3b8" }}>{m.desc}</span>
                    <span style={{ fontSize:14, fontWeight:600, color:"#34d399", fontFamily:"'DM Mono',monospace" }}>+{fmt(m.monto)}</span>
                  </div>
                ))}
                <div style={{ height:16 }} />
              </>
            )}

            <p style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:2, marginBottom:12, fontFamily:"'DM Mono',monospace" }}>Gastos por categoría</p>
            {porCategoria.length===0 ? (
              <div style={{ padding:20, textAlign:"center", color:"#64748b", fontSize:14, background:"#1e293b", borderRadius:12 }}>Aún no has anotado gastos este mes</div>
            ) : porCategoria.map(c => (
              <div key={c.id} style={{ padding:"12px 14px", background:"#1e293b", borderRadius:10, marginBottom:6 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                  <span style={{ fontSize:14 }}>{c.label}</span>
                  <span style={{ fontSize:14, fontWeight:600, color:"#f87171", fontFamily:"'DM Mono',monospace" }}>-{fmt(c.total)}</span>
                </div>
                <div style={{ background:"#0f172a", borderRadius:4, height:4, overflow:"hidden" }}>
                  <div style={{ width: `${(c.total/totalGastado)*100}%`, height:"100%", background:c.color, borderRadius:4 }} />
                </div>
              </div>
            ))}

            <div style={{ marginTop:20, background:"#1e293b", borderRadius:14, padding:16 }}>
              <p style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:2, marginBottom:12, fontFamily:"'DM Mono',monospace" }}>Resumen total</p>
              {[
                ["Saldo inicial", sueldo, "#34d399"],
                ...(totalIngresado>0?[["Ingresos extra", totalIngresado, "#34d399"]]:[]),
                ["Total gastado", -totalGastado, "#f87171"],
              ].map(([label, val, color]) => (
                <div key={label} style={{ display:"flex", justifyContent:"space-between", marginBottom:10 }}>
                  <span style={{ fontSize:14, color:"#94a3b8" }}>{label}</span>
                  <span style={{ fontSize:14, fontWeight:600, color, fontFamily:"'DM Mono',monospace" }}>{val>=0?fmt(val):"-"+fmt(Math.abs(val))}</span>
                </div>
              ))}
              <div style={{ borderTop:"1px solid #334155", paddingTop:12, display:"flex", justifyContent:"space-between" }}>
                <span style={{ fontSize:15, fontWeight:700 }}>Disponible</span>
                <span style={{ fontSize:18, fontWeight:700, color:disponible>=0?"#34d399":"#f87171", fontFamily:"'DM Mono',monospace" }}>
                  {disponible>=0?fmt(disponible):"-"+fmt(Math.abs(disponible))}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* TAB HISTORIAL */}
        {tab==="hist" && (
          <div>
            <p style={{ fontSize:11, color:"#64748b", textTransform:"uppercase", letterSpacing:2, marginBottom:4, fontFamily:"'DM Mono',monospace" }}>
              Todos los movimientos · {movimientos.length} registros
            </p>
            <p style={{ fontSize:11, color:"#475569", marginBottom:12, fontFamily:"'DM Mono',monospace" }}>≡ Mantén presionado para reordenar</p>
            {movimientos.length===0 ? (
              <div style={{ padding:"40px 20px", textAlign:"center", color:"#64748b", fontSize:14, background:"#1e293b", borderRadius:12 }}>
                No hay movimientos aún.<br/><span style={{ color:"#475569" }}>Ve a "Anotar" para empezar.</span>
              </div>
            ) : movimientos.map((m, idx) => {
              const c = catInfo(m.cat);
              const esI = m.tipo==="ingreso";
              return (
                <div key={m.id} draggable
                  onDragStart={() => onDragStart(idx)}
                  onDragEnter={() => onDragEnter(idx)}
                  onDragEnd={onDragEnd}
                  onDragOver={e => e.preventDefault()}
                  onTouchStart={e => onTouchStart(e,idx)}
                  onTouchMove={onTouchMove}
                  onTouchEnd={onTouchEnd}
                  style={{ display:"flex", alignItems:"flex-start", padding:"13px 14px", background:"#1e293b", borderRadius:12, marginBottom:8,
                    border: `1.5px solid ${deleteId===m.id?"#f87171":"transparent"}`,
                    opacity: dragging===idx ? 0.4 : 1, userSelect:"none" }}
                >
                  <div style={{ color:"#334155", fontSize:18, marginRight:10, flexShrink:0, lineHeight:1.4 }}>⠿</div>
                  <div style={{ display:"flex", flexDirection:"column", flex:1, minWidth:0, gap:6 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                      <div style={{ width:8, height:8, borderRadius:"50%", background:c.color, flexShrink:0 }} />
                      <div style={{ minWidth:0, flex:1 }}>
                        <p style={{ fontSize:14, fontWeight:500, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{m.desc}</p>
                        <button onClick={() => setEditId(editId===m.id?null:m.id)}
                          style={{ background:"transparent", padding:0, textAlign:"left", cursor:"pointer" }}>
                          <p style={{ fontSize:11, color:editId===m.id?"#34d399":"#64748b" }}>{c.label} · {m.fecha} {!esI&&"✏️"}</p>
                        </button>
                      </div>
                      <div style={{ display:"flex", alignItems:"center", gap:6, flexShrink:0 }}>
                        <p style={{ fontSize:15, fontWeight:700, color:esI?"#34d399":"#f87171", fontFamily:"'DM Mono',monospace" }}>{esI?"+":"-"}{fmt(m.monto)}</p>
                        {deleteId===m.id ? (
                          <div style={{ display:"flex", gap:4 }}>
                            <button onClick={() => eliminar(m.id)} style={{ background:"#f87171", color:"#fff", borderRadius:8, padding:"4px 8px", fontSize:11, fontWeight:700 }}>Borrar</button>
                            <button onClick={() => setDeleteId(null)} style={{ background:"#334155", color:"#94a3b8", borderRadius:8, padding:"4px 8px", fontSize:11 }}>No</button>
                          </div>
                        ) : (
                          <button onClick={() => setDeleteId(m.id)} style={{ background:"transparent", color:"#475569", fontSize:16, padding:"2px 4px" }}>×</button>
                        )}
                      </div>
                    </div>
                    {editId===m.id && !esI && (
                      <div style={{ display:"flex", flexWrap:"wrap", gap:6, paddingLeft:18 }}>
                        {CATEGORIAS.map(cat => (
                          <button key={cat.id} onClick={() => cambiarCategoria(m.id, cat.id)} style={{
                            padding:"5px 10px", borderRadius:16, fontSize:11, fontWeight:600,
                            background:m.cat===cat.id?cat.color:"#0f172a",
                            color:m.cat===cat.id?"#fff":"#94a3b8",
                            border: `1px solid ${m.cat===cat.id?cat.color:"#334155"}`, cursor:"pointer"
                          }}>{cat.label}</button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

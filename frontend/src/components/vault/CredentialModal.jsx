// CredentialModal — Crear / Editar credencial con generador de contraseñas
import { useState, useEffect } from "react";
import api from "../../services/api";

const TIPOS = ["web","servidor","red","dispositivo","api","ssh","certificado","licencia","otro"];
const CATEGORIAS = ["Sistemas","Red","Infraestructura","Productividad","Base de Datos","Correo","VPN","Monitoreo","Seguridad","Otro"];

function StrengthBar({ password }) {
  const calc = (p) => {
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  };
  const s = calc(password);
  const labels = ["","Muy débil","Débil","Aceptable","Fuerte","Muy fuerte"];
  const colors = ["","bg-red-500","bg-orange-500","bg-yellow-400","bg-emerald-500","bg-emerald-600"];
  const textColors = ["","text-red-400","text-orange-400","text-yellow-400","text-emerald-400","text-emerald-400"];
  if (!password) return null;
  return (
    <div className="space-y-1 mt-1">
      <div className="flex gap-1">
        {[1,2,3,4,5].map(i=>(
          <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i<=s?colors[s]:"bg-slate-600"}`}/>
        ))}
      </div>
      <p className={`text-[10px] ${textColors[s]}`}>{labels[s]}</p>
    </div>
  );
}

export default function CredentialModal({ open, onClose, onSaved, editing = null, vaults = [], masterPassword, assets = [] }) {
  const [form, setForm] = useState({
    vault_id: "", nombre: "", url: "", usuario: "", password: "",
    notas: "", categoria: "", etiquetas: "", favorito: false,
    fecha_expiracion: "", equipo_id: "", equipo_id_display: "", tipo_credencial: "otro",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("datos");
  // Generator state
  const [genLen, setGenLen] = useState(16);
  const [genUpper, setGenUpper] = useState(true);
  const [genLower, setGenLower] = useState(true);
  const [genNum, setGenNum] = useState(true);
  const [genSym, setGenSym] = useState(true);

  useEffect(() => {
    if (editing) {
      const eq = editing.equipo_id ? assets.find(a => a.id === editing.equipo_id) : null;
      setForm({
        vault_id: editing.vault_id || "",
        nombre: editing.nombre || "",
        url: editing.url || "",
        usuario: editing.usuario || "",
        password: "",  // never pre-fill password
        notas: "",
        categoria: editing.categoria || "",
        etiquetas: (editing.etiquetas || []).join(", "),
        favorito: editing.favorito || false,
        fecha_expiracion: editing.fecha_expiracion || "",
        equipo_id: editing.equipo_id || "",
        equipo_id_display: eq ? `${eq.asset_tag} — ${eq.asset_name || eq.hostname || ''} (${eq.categoria})` : "",
        tipo_credencial: editing.tipo_credencial || "otro",
      });
    } else {
      setForm({
        vault_id: vaults[0]?.id || "",
        nombre: "", url: "", usuario: "", password: "",
        notas: "", categoria: "", etiquetas: "", favorito: false,
        fecha_expiracion: "", equipo_id: "", equipo_id_display: "", tipo_credencial: "otro",
      });
    }
    setError(""); setTab("datos");
  }, [editing, open, assets, vaults]);

  const h = (f, v) => setForm(p => ({ ...p, [f]: v }));

  const generatePassword = async () => {
    try {
      const res = await api.get("/vault/generate-password", {
        params: { length: genLen, uppercase: genUpper, lowercase: genLower, numbers: genNum, symbols: genSym }
      });
      h("password", res.data.password);
    } catch {}
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.vault_id) return setError("Selecciona una bóveda.");
    if (!form.nombre) return setError("El nombre es requerido.");
    setError(""); setSaving(true);
    try {
      const payload = {
        ...form,
        master_password: masterPassword,
        equipo_id: form.equipo_id || null,
        etiquetas: form.etiquetas ? form.etiquetas.split(",").map(t=>t.trim()).filter(Boolean) : [],
      };
      if (editing?.id) {
        await api.put(`/vault/credentials/${editing.id}`, payload);
      } else {
        await api.post("/vault/credentials", payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.detail || "Error al guardar.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const IC = "w-full bg-slate-800 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden text-white flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-700 bg-gradient-to-r from-indigo-900/50 to-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{editing ? "✏️" : "➕"}</span>
            <div>
              <h2 className="font-bold text-lg">{editing ? "Editar Credencial" : "Nueva Credencial"}</h2>
              <p className="text-xs text-slate-400">{editing?.nombre || "Completa los datos de la credencial"}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm">✕</button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-700 px-6">
          {[["datos","📋 Datos"],["seguridad","🔑 Contraseña"],["generador","⚡ Generador"]].map(([k,l])=>(
            <button key={k} onClick={()=>setTab(k)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${tab===k?"border-indigo-500 text-indigo-400":"border-transparent text-slate-400 hover:text-white"}`}>
              {l}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* TAB: Datos */}
            {tab === "datos" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400">Nombre *</label>
                    <input className={IC} value={form.nombre} onChange={e=>h("nombre",e.target.value)} placeholder="Ej. Admin Router Oficina" required />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400">Bóveda *</label>
                    <select className={IC} value={form.vault_id} onChange={e=>h("vault_id",e.target.value)} required>
                      <option value="">Seleccionar...</option>
                      {vaults.map(v=><option key={v.id} value={v.id}>{v.nombre}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400">Tipo</label>
                    <select className={IC} value={form.tipo_credencial} onChange={e=>h("tipo_credencial",e.target.value)}>
                      {TIPOS.map(t=><option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400">Categoría</label>
                    <select className={IC} value={form.categoria} onChange={e=>h("categoria",e.target.value)}>
                      <option value="">Sin categoría</option>
                      {CATEGORIAS.map(c=><option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-400">URL / Host</label>
                  <input className={IC} value={form.url} onChange={e=>h("url",e.target.value)} placeholder="https://... o 192.168.1.1" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400">Etiquetas</label>
                    <input className={IC} value={form.etiquetas} onChange={e=>h("etiquetas",e.target.value)} placeholder="tag1, tag2, tag3" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400">Fecha de expiración</label>
                    <input type="date" className={IC} value={form.fecha_expiracion} onChange={e=>h("fecha_expiracion",e.target.value)} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-400">Equipo del inventario (opcional)</label>
                  <input
                    list="assets-list"
                    className={IC}
                    placeholder="Escribe para buscar un equipo..."
                    value={form.equipo_id_display}
                    onChange={e => {
                      const val = e.target.value;
                      h("equipo_id_display", val);
                      const matched = assets.find(a => `${a.asset_tag} — ${a.asset_name || a.hostname || ''} (${a.categoria})` === val);
                      if (matched) h("equipo_id", matched.id);
                      else h("equipo_id", "");
                    }}
                  />
                  <datalist id="assets-list">
                    {assets.map(a => (
                      <option key={a.id} value={`${a.asset_tag} — ${a.asset_name || a.hostname || ''} (${a.categoria})`} />
                    ))}
                  </datalist>
                </div>

                <label className="flex items-center gap-3 cursor-pointer p-3 bg-slate-800 rounded-xl border border-slate-700">
                  <input type="checkbox" checked={form.favorito} onChange={e=>h("favorito",e.target.checked)} className="w-4 h-4 accent-amber-500" />
                  <span className="text-sm text-slate-300">⭐ Marcar como favorito</span>
                </label>
              </div>
            )}

            {/* TAB: Contraseña */}
            {tab === "seguridad" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-400">Usuario / Login</label>
                  <input className={IC} value={form.usuario} onChange={e=>h("usuario",e.target.value)} placeholder="admin, root, usuario@correo.com" autoComplete="off" />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-400">
                    Contraseña {editing && <span className="text-slate-500">(deja en blanco para no cambiar)</span>}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      className={IC + " pr-12 font-mono"}
                      value={form.password}
                      onChange={e=>h("password",e.target.value)}
                      placeholder={editing ? "••••••••" : "Ingresa o genera contraseña"}
                      autoComplete="new-password"
                    />
                    <button type="button" onClick={()=>setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-white text-lg">
                      {showPassword ? "🙈" : "👁"}
                    </button>
                  </div>
                  <StrengthBar password={form.password} />
                  <button type="button" onClick={()=>setTab("generador")}
                    className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 mt-1">
                    ⚡ Usar el generador de contraseñas
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-400">Notas seguras (cifradas)</label>
                  <textarea className={IC + " h-28 resize-none"} value={form.notas} onChange={e=>h("notas",e.target.value)}
                    placeholder="Información adicional privada, instrucciones, claves SSH, certificados..." />
                </div>
              </div>
            )}

            {/* TAB: Generador */}
            {tab === "generador" && (
              <div className="space-y-5">
                <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 space-y-4">
                  <h3 className="text-sm font-semibold text-slate-300">Configurar Generador</h3>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-slate-300">Longitud: <span className="text-indigo-400 font-bold">{genLen}</span></label>
                    </div>
                    <input type="range" min={8} max={64} value={genLen} onChange={e=>setGenLen(Number(e.target.value))}
                      className="w-full accent-indigo-500" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[["Mayúsculas (A-Z)",genUpper,setGenUpper],["Minúsculas (a-z)",genLower,setGenLower],
                      ["Números (0-9)",genNum,setGenNum],["Símbolos (!@#$)",genSym,setGenSym]].map(([label,val,setter])=>(
                      <label key={label} className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={val} onChange={e=>setter(e.target.checked)} className="w-4 h-4 accent-indigo-500" />
                        <span className="text-sm text-slate-300">{label}</span>
                      </label>
                    ))}
                  </div>
                  <button type="button" onClick={generatePassword}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-sm font-bold transition-colors flex items-center justify-center gap-2">
                    ⚡ Generar Contraseña
                  </button>
                </div>

                {form.password && (
                  <div className="space-y-2">
                    <label className="text-xs text-slate-400">Contraseña generada:</label>
                    <div className="bg-slate-800 border border-indigo-500/50 rounded-xl p-4 font-mono text-green-400 text-lg break-all tracking-wider">
                      {form.password}
                    </div>
                    <StrengthBar password={form.password} />
                    <button type="button" onClick={()=>setTab("seguridad")}
                      className="text-xs text-emerald-400 hover:text-emerald-300">
                      ✓ Usar esta contraseña →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          {error && (
            <div className="mx-6 mb-2 bg-red-900/30 border border-red-700 rounded-xl px-4 py-2 text-sm text-red-300">
              ⚠ {error}
            </div>
          )}
          <div className="flex gap-3 p-6 pt-4 border-t border-slate-700">
            <button type="button" onClick={onClose} className="flex-1 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-sm font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
              {saving ? <span className="animate-spin">⚙</span> : "💾"}
              {saving ? "Guardando..." : (editing ? "Actualizar" : "Crear Credencial")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

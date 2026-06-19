// CredentialDetail — Panel lateral de detalle de credencial
import { useState, useEffect, useRef } from "react";
import api from "../../services/api";

const TIPO_ICONS = { web:"🌐", servidor:"🖥️", red:"🔌", dispositivo:"📱", api:"⚡", ssh:"💻", certificado:"📜", licencia:"🔑", otro:"🔐" };

export default function CredentialDetail({ credential, masterPassword, onClose, onEdit, onDelete, onShare, currentUserId }) {
  const [revealed, setRevealed] = useState(null);
  const [revealing, setRevealing] = useState(false);
  const [copied, setCopied] = useState("");
  const [history, setHistory] = useState([]);
  const [shares, setShares] = useState([]);
  const [tab, setTab] = useState("detalle");
  const [shareSearch, setShareSearch] = useState("");
  const [shareUsers, setShareUsers] = useState([]);
  const [revealTimeout, setRevealTimeout] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    setRevealed(null); setCopied(""); setTab("detalle");
    if (timerRef.current) clearTimeout(timerRef.current);
    if (credential?.id) {
      loadShares();
    }
  }, [credential?.id]);

  const loadShares = async () => {
    try {
      const res = await api.get(`/vault/credentials/${credential.id}/shares`);
      setShares(res.data);
    } catch {}
  };

  const loadHistory = async () => {
    try {
      const res = await api.post(`/vault/credentials/${credential.id}/history`, { master_password: masterPassword });
      setHistory(res.data);
    } catch {}
  };

  useEffect(() => {
    if (tab === "historial") loadHistory();
    if (tab === "compartidos") loadShares();
  }, [tab]);

  const reveal = async () => {
    if (revealed) { setRevealed(null); return; }
    setRevealing(true);
    try {
      const res = await api.post(`/vault/credentials/${credential.id}/reveal`, { master_password: masterPassword });
      setRevealed(res.data);
      timerRef.current = setTimeout(() => setRevealed(null), 30000);
    } catch (err) {
      alert(err?.response?.data?.detail || "Error al revelar.");
    } finally {
      setRevealing(false);
    }
  };

  const copy = async (text, key) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(""), 2000);
    // Auto-clear clipboard after 30s
    setTimeout(() => navigator.clipboard.writeText("").catch(()=>{}), 30000);
  };

  const searchUsers = async (q) => {
    setShareSearch(q);
    if (q.length < 2) return setShareUsers([]);
    try {
      const res = await api.get("/vault/users", { params: { search: q } });
      setShareUsers(res.data);
    } catch {}
  };

  const shareWith = async (userId, permiso) => {
    try {
      await api.post(`/vault/credentials/${credential.id}/share`, { user_id: userId, permiso });
      setShareSearch(""); setShareUsers([]);
      loadShares();
    } catch (err) {
      alert(err?.response?.data?.detail || "Error al compartir.");
    }
  };

  const revokeShare = async (shareId) => {
    if (!confirm("¿Revocar este acceso?")) return;
    try {
      await api.delete(`/vault/credentials/${credential.id}/share/${shareId}`);
      loadShares();
    } catch {}
  };

  const toggleFav = async () => {
    try { await api.patch(`/vault/credentials/${credential.id}/toggle-favorite`); onEdit?.(); } catch {}
  };

  if (!credential) return null;

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString("es-MX") : "—";
  const isExpired = credential.fecha_expiracion && new Date(credential.fecha_expiracion) < new Date();
  const isSoonExp = credential.fecha_expiracion && !isExpired && new Date(credential.fecha_expiracion) < new Date(Date.now() + 30*86400000);

  return (
    <div className="flex flex-col h-full bg-slate-900 border-l border-slate-700 text-white overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-700 bg-gradient-to-r from-indigo-900/40 to-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-700/50 flex items-center justify-center text-xl flex-shrink-0">
              {TIPO_ICONS[credential.tipo_credencial] || "🔐"}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-base truncate">{credential.nombre}</h3>
              <p className="text-xs text-slate-400 truncate">{credential.vault_nombre}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <button onClick={toggleFav} className="p-2 rounded-lg hover:bg-slate-700 transition-colors text-lg">
              {credential.favorito ? "⭐" : "☆"}
            </button>
            <button onClick={onEdit} className="p-2 rounded-lg hover:bg-slate-700 transition-colors text-slate-400 text-sm">✏️</button>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-700 transition-colors text-slate-400 text-sm">✕</button>
          </div>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          <span className="px-2 py-0.5 bg-indigo-900/50 border border-indigo-700 rounded-full text-[10px] text-indigo-300 font-medium">
            {credential.tipo_credencial}
          </span>
          {credential.categoria && (
            <span className="px-2 py-0.5 bg-slate-700 rounded-full text-[10px] text-slate-300">{credential.categoria}</span>
          )}
          {credential.mi_permiso && (
            <span className="px-2 py-0.5 bg-amber-900/40 border border-amber-700/40 rounded-full text-[10px] text-amber-300">{credential.mi_permiso}</span>
          )}
          {isExpired && <span className="px-2 py-0.5 bg-red-900/50 border border-red-700 rounded-full text-[10px] text-red-300 font-bold">VENCIDA</span>}
          {isSoonExp && <span className="px-2 py-0.5 bg-orange-900/50 border border-orange-700 rounded-full text-[10px] text-orange-300">POR VENCER</span>}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-700 px-4 text-xs">
        {[["detalle","📋"],["compartidos","👥"],["historial","📜"]].map(([k,ic])=>(
          <button key={k} onClick={()=>setTab(k)}
            className={`px-3 py-2.5 font-medium border-b-2 transition-colors capitalize ${tab===k?"border-indigo-500 text-indigo-400":"border-transparent text-slate-500 hover:text-slate-300"}`}>
            {ic} {k}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {/* TAB: Detalle */}
        {tab === "detalle" && (
          <>
            {/* Acciones rápidas */}
            <div className="grid grid-cols-2 gap-2">
              {credential.usuario && (
                <button onClick={()=>copy(credential.usuario,"usuario")}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all border ${copied==="usuario"?"bg-emerald-900/40 border-emerald-600 text-emerald-300":"bg-slate-800 border-slate-600 hover:bg-slate-700 text-slate-200"}`}>
                  {copied==="usuario"?"✅":"📋"} Copiar usuario
                </button>
              )}
              {credential.tiene_password && (
                <button onClick={()=>revealed?copy(revealed.password,"pass"):reveal()}
                  disabled={revealing}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all border ${revealed?"bg-amber-900/40 border-amber-600 text-amber-300":copied==="pass"?"bg-emerald-900/40 border-emerald-600 text-emerald-300":"bg-slate-800 border-slate-600 hover:bg-slate-700 text-slate-200"}`}>
                  {revealing?"⚙":revealed?copied==="pass"?"✅":"📋":"🔓"}
                  {revealing?"Revelando...":revealed?copied==="pass"?"¡Copiado!":"Copiar contraseña":"Ver contraseña"}
                </button>
              )}
            </div>

            {/* Password revealed */}
            {revealed && (
              <div className="bg-slate-800 border border-amber-600/50 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-amber-400 font-semibold">🔓 Contraseña revelada — se ocultará en 30 seg</p>
                  <button onClick={()=>{setRevealed(null); clearTimeout(timerRef.current);}} className="text-xs text-slate-400 hover:text-white">✕</button>
                </div>
                <p className="font-mono text-green-400 text-base break-all select-all">{revealed.password}</p>
                {revealed.notas && (
                  <>
                    <hr className="border-slate-700 my-2"/>
                    <p className="text-xs text-slate-400 font-semibold">Notas:</p>
                    <p className="text-sm text-slate-300 whitespace-pre-wrap">{revealed.notas}</p>
                  </>
                )}
              </div>
            )}

            {/* Datos */}
            <div className="space-y-3">
              {[
                ["URL / Host", credential.url, "url"],
                ["Usuario", credential.usuario, null],
                ["Contraseña", credential.tiene_password ? "••••••••" : "—", null],
              ].map(([label, val, type]) => val ? (
                <div key={label} className="flex items-center justify-between bg-slate-800 rounded-xl px-4 py-3">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</p>
                    <p className="text-sm text-slate-200 font-mono">{val}</p>
                  </div>
                  {type === "url" && val !== "—" && (
                    <a href={val} target="_blank" rel="noreferrer" className="text-indigo-400 hover:text-indigo-300 text-xs">↗ Abrir</a>
                  )}
                </div>
              ) : null)}

              {credential.equipo_nombre && (
                <div className="bg-blue-900/20 border border-blue-700/40 rounded-xl px-4 py-3">
                  <p className="text-[10px] text-blue-400 uppercase tracking-wide font-semibold">Equipo vinculado</p>
                  <p className="text-sm text-blue-200 font-medium">{credential.equipo_tag} — {credential.equipo_nombre}</p>
                  <p className="text-xs text-slate-500">{credential.equipo_categoria}</p>
                </div>
              )}

              {credential.etiquetas?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {credential.etiquetas.map(t=>(
                    <span key={t} className="px-2 py-0.5 bg-slate-700 rounded-full text-[10px] text-slate-300">#{t}</span>
                  ))}
                </div>
              )}

              {credential.fecha_expiracion && (
                <div className={`rounded-xl px-4 py-3 ${isExpired?"bg-red-900/30 border border-red-700":isSoonExp?"bg-orange-900/30 border border-orange-700":"bg-slate-800"}`}>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide">Vence</p>
                  <p className={`text-sm font-medium ${isExpired?"text-red-300":isSoonExp?"text-orange-300":"text-slate-200"}`}>
                    {fmtDate(credential.fecha_expiracion)}
                  </p>
                </div>
              )}

              <div className="text-[10px] text-slate-600 space-y-0.5 pt-1">
                <p>Creado por: {credential.creado_por_nombre || "—"}</p>
                <p>Última actualización: {fmtDate(credential.updated_at)}</p>
              </div>
            </div>

            {/* Danger zone */}
            <div className="pt-2 border-t border-slate-700">
              <button onClick={onDelete}
                className="w-full py-2.5 rounded-xl text-red-400 hover:bg-red-900/20 border border-red-900/30 hover:border-red-700 text-sm transition-colors">
                🗑 Eliminar credencial
              </button>
            </div>
          </>
        )}

        {/* TAB: Compartidos */}
        {tab === "compartidos" && (
          <div className="space-y-4">
            {credential.mi_permiso === "admin" && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-400">Compartir con usuario</label>
                <input
                  className="w-full bg-slate-800 border border-slate-600 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="Buscar usuario por nombre..."
                  value={shareSearch}
                  onChange={e=>searchUsers(e.target.value)}
                />
                {shareUsers.length > 0 && (
                  <div className="bg-slate-800 border border-slate-600 rounded-xl overflow-hidden divide-y divide-slate-700">
                    {shareUsers.map(u=>(
                      <div key={u.id} className="flex items-center justify-between px-3 py-2">
                        <div>
                          <p className="text-sm text-slate-200">{u.full_name}</p>
                          <p className="text-xs text-slate-500">@{u.username}</p>
                        </div>
                        <div className="flex gap-1">
                          {["ver","editar","admin"].map(p=>(
                            <button key={p} onClick={()=>shareWith(u.id,p)}
                              className="px-2 py-1 bg-indigo-700 hover:bg-indigo-600 rounded-lg text-xs font-medium transition-colors">
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-400">Compartido con ({shares.length})</p>
              {shares.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Solo tú tienes acceso a esta credencial.</p>
              ) : (
                shares.map(s=>(
                  <div key={s.id} className="flex items-center justify-between bg-slate-800 rounded-xl px-4 py-3">
                    <div>
                      <p className="text-sm text-slate-200">{s.user_name}</p>
                      <p className="text-xs text-slate-500">@{s.username} · {s.permiso}</p>
                    </div>
                    {credential.mi_permiso === "admin" && (
                      <button onClick={()=>revokeShare(s.id)}
                        className="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded-lg hover:bg-red-900/20">
                        Revocar
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB: Historial */}
        {tab === "historial" && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">Últimas contraseñas anteriores (enmascaradas)</p>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-4">Sin historial de cambios.</p>
            ) : (
              history.map(h=>(
                <div key={h.id} className="bg-slate-800 rounded-xl px-4 py-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-slate-300 text-sm">{h.password_masked}</p>
                  </div>
                  <p className="text-[10px] text-slate-500">{h.cambiado_por || "Sistema"} · {new Date(h.fecha).toLocaleString("es-MX")}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

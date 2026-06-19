import { useState, useEffect, useCallback, useRef } from "react";
import api from "../services/api";
import VaultSetupModal from "../components/vault/VaultSetupModal";
import VaultUnlockModal from "../components/vault/VaultUnlockModal";
import CredentialModal from "../components/vault/CredentialModal";
import CredentialDetail from "../components/vault/CredentialDetail";
import BulkShareModal from "../components/vault/BulkShareModal";

const TIPO_ICONS = { web:"🌐", servidor:"🖥️", red:"🔌", dispositivo:"📱", api:"⚡", ssh:"💻", certificado:"📜", licencia:"🔑", otro:"🔐" };
const TIPO_COLORS = { web:"indigo", servidor:"blue", red:"cyan", dispositivo:"violet", api:"amber", ssh:"emerald", certificado:"rose", licencia:"orange", otro:"slate" };

function KPI({ icon, label, value, sub, color = "indigo", onClick }) {
  return (
    <div onClick={onClick} className={`bg-slate-800/60 border border-slate-700 rounded-2xl p-5 backdrop-blur-sm ${onClick?"cursor-pointer hover:border-"+color+"-500/50 transition-all":""}`}>
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl bg-${color}-900/50 border border-${color}-700/40 flex items-center justify-center text-xl`}>{icon}</div>
      </div>
      <p className="text-2xl font-extrabold text-white">{value}</p>
      <p className="text-xs font-semibold text-slate-400 mt-1">{label}</p>
      {sub && <p className="text-[10px] text-slate-600 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function Vault() {
  const user = JSON.parse(localStorage.getItem("itam_user") || "{}");

  // Auth state
  const [masterKeyConfigured, setMasterKeyConfigured] = useState(null);
  const [masterPassword, setMasterPassword] = useState(null); // in-memory only
  const [showSetup, setShowSetup] = useState(false);
  const [showUnlock, setShowUnlock] = useState(false);
  const [isLocked, setIsLocked] = useState(true);

  // Data
  const [vaults, setVaults] = useState([]);
  const [credentials, setCredentials] = useState([]);
  const [assets, setAssets] = useState([]);
  const [stats, setStats] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);

  // UI state
  const [activeView, setActiveView] = useState("dashboard");
  const [selectedVault, setSelectedVault] = useState(null);
  const [selectedCred, setSelectedCred] = useState(null);
  const [showCredModal, setShowCredModal] = useState(false);
  const [editingCred, setEditingCred] = useState(null);
  const [showVaultModal, setShowVaultModal] = useState(false);
  const [editingVault, setEditingVault] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showBulkShare, setShowBulkShare] = useState(false);
  const [search, setSearch] = useState("");
  const [filterTipo, setFilterTipo] = useState("");
  const [filterFav, setFilterFav] = useState(false);
  const [filterExpiring, setFilterExpiring] = useState(false);
  const [loading, setLoading] = useState(false);

  // Audit filters
  const [auditAction, setAuditAction] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);

  // Auto-lock timer
  const lockTimer = useRef(null);
  const LOCK_TIMEOUT = 15 * 60 * 1000; // 15 min

  const resetLockTimer = useCallback(() => {
    if (lockTimer.current) clearTimeout(lockTimer.current);
    if (masterPassword) {
      lockTimer.current = setTimeout(() => {
        setMasterPassword(null);
        setIsLocked(true);
      }, LOCK_TIMEOUT);
    }
  }, [masterPassword]);

  useEffect(() => {
    document.addEventListener("mousemove", resetLockTimer);
    document.addEventListener("keydown", resetLockTimer);
    return () => {
      document.removeEventListener("mousemove", resetLockTimer);
      document.removeEventListener("keydown", resetLockTimer);
    };
  }, [resetLockTimer]);

  // Check master key
  useEffect(() => {
    api.get("/vault/master-key/status").then(r => {
      setMasterKeyConfigured(r.data.configured);
      if (!r.data.configured) setShowSetup(true);
      else setShowUnlock(true);
    }).catch(() => setMasterKeyConfigured(false));
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [vRes, aRes, sRes] = await Promise.all([
        api.get("/vault/vaults"),
        api.get("/assets/", { params: { limit: 5000 } }),
        api.get("/vault/stats"),
      ]);
      setVaults(vRes.data || []);
      setAssets(Array.isArray(aRes.data) ? aRes.data : (aRes.data?.data || aRes.data?.items || []));
      setStats(sRes.data || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCredentials = useCallback(async () => {
    try {
      const params = {};
      if (selectedVault) params.vault_id = selectedVault;
      if (search) params.search = search;
      if (filterTipo) params.tipo_credencial = filterTipo;
      if (filterFav) params.favorito = true;
      if (filterExpiring) params.expiradas = true;
      const res = await api.get("/vault/credentials", { params });
      setCredentials(res.data || []);
    } catch {}
  }, [selectedVault, search, filterTipo, filterFav, filterExpiring]);

  const loadAudit = useCallback(async () => {
    setAuditLoading(true);
    try {
      const params = { limit: 150 };
      if (auditAction) params.accion = auditAction;
      const res = await api.get("/vault/audit", { params });
      setAuditLogs(res.data || []);
    } catch {} finally { setAuditLoading(false); }
  }, [auditAction]);

  useEffect(() => {
    if (!isLocked) { loadAll(); }
  }, [isLocked, loadAll]);

  useEffect(() => {
    if (!isLocked) loadCredentials();
  }, [isLocked, loadCredentials]);

  useEffect(() => {
    if (!isLocked && activeView === "auditoria") loadAudit();
  }, [isLocked, activeView, loadAudit]);

  const handleUnlock = (mp) => {
    setMasterPassword(mp);
    setIsLocked(false);
    setShowUnlock(false);
    resetLockTimer();
  };

  const handleSetup = (mpStr) => {
    setMasterKeyConfigured(true);
    setShowSetup(false);
    if (typeof mpStr === 'string' && mpStr) {
      handleUnlock(mpStr);
    } else {
      setShowUnlock(true);
    }
  };

  const handleCreateCred = () => {
    setEditingCred(null);
    setShowCredModal(true);
  };

  const handleEditCred = () => {
    setEditingCred(selectedCred);
    setShowCredModal(true);
  };

  const handleDeleteCred = async () => {
    if (!selectedCred || !confirm(`¿Eliminar "${selectedCred.nombre}"?`)) return;
    try {
      await api.delete(`/vault/credentials/${selectedCred.id}`);
      setSelectedCred(null);
      loadCredentials();
      loadAll();
    } catch (err) {
      alert(err?.response?.data?.detail || "Error al eliminar.");
    }
  };

  const handleSavedCred = () => { loadCredentials(); loadAll(); };

  const toggleSelection = (id, e) => {
    e.stopPropagation();
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === credentials.length) setSelectedIds([]);
    else setSelectedIds(credentials.map(c => c.id));
  };

  const handleBulkDelete = async () => {
    if (!confirm(`¿Eliminar ${selectedIds.length} credenciales de forma permanente?`)) return;
    setLoading(true);
    let deletedCount = 0;
    for (const id of selectedIds) {
      try {
        await api.delete(`/vault/credentials/${id}`);
        deletedCount++;
      } catch (e) { console.error("Error deleting", id, e); }
    }
    setLoading(false);
    setSelectedIds([]);
    if (selectedCred && selectedIds.includes(selectedCred.id)) setSelectedCred(null);
    loadCredentials();
    loadAll();
    alert(`Se eliminaron ${deletedCount} credenciales.`);
  };

  // Vault CRUD
  const saveVault = async (data) => {
    try {
      if (editingVault?.id) await api.put(`/vault/vaults/${editingVault.id}`, data);
      else await api.post("/vault/vaults", data);
      setShowVaultModal(false); setEditingVault(null);
      loadAll();
    } catch (err) { alert(err?.response?.data?.detail || "Error."); }
  };

  const deleteVault = async (id) => {
    if (!confirm("¿Eliminar esta bóveda? Se eliminarán todas sus credenciales.")) return;
    try { await api.delete(`/vault/vaults/${id}`); loadAll(); if (selectedVault === id) setSelectedVault(null); }
    catch (err) { alert(err?.response?.data?.detail || "Error."); }
  };

  const exportAudit = () => {
    const csv = ["Fecha,Usuario,Acción,Credencial,Equipo,IP",
      ...auditLogs.map(r => [
        new Date(r.created_at).toLocaleString("es-MX"), r.user_name, r.accion,
        r.credential_nombre || "", r.equipo_nombre || "", r.ip_address || ""
      ].map(v => `"${v}"`).join(","))
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "auditoria_vault.csv"; a.click();
  };

  const VIEWS = [
    { id: "dashboard", icon: "📊", label: "Dashboard" },
    { id: "bovedas", icon: "🗄", label: "Bóvedas" },
    { id: "credenciales", icon: "🔑", label: "Credenciales" },
    { id: "auditoria", icon: "📋", label: "Auditoría" },
  ];

  const fmt = (d) => d ? new Date(d).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" }) : "—";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
      {/* Modales */}
      <VaultSetupModal open={showSetup} onClose={() => setShowSetup(false)} onSetup={handleSetup} />
      <VaultUnlockModal open={showUnlock} onUnlock={handleUnlock} onClose={() => setShowUnlock(false)}
        reason="Ingresa tu contraseña maestra para acceder al gestor de contraseñas" />

      {showCredModal && (
        <CredentialModal
          open={showCredModal}
          onClose={() => setShowCredModal(false)}
          onSaved={handleSavedCred}
          editing={editingCred}
          vaults={vaults}
          masterPassword={masterPassword}
          assets={assets}
        />
      )}

      {showVaultModal && (
        <VaultFormModal
          vault={editingVault}
          onSave={saveVault}
          onClose={() => { setShowVaultModal(false); setEditingVault(null); }}
        />
      )}

      {showBulkShare && (
        <BulkShareModal
          open={showBulkShare}
          onClose={() => setShowBulkShare(false)}
          selectedCredentials={credentials.filter(c => selectedIds.includes(c.id))}
          onSuccess={() => { setSelectedIds([]); loadCredentials(); }}
        />
      )}

      {/* Layout */}
      <div className="flex h-screen overflow-hidden">
        {/* Sidebar */}
        <div className="w-56 bg-slate-900/80 border-r border-slate-700/50 flex flex-col flex-shrink-0">
          <div className="px-5 py-5 border-b border-slate-700/50">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-lg">🔐</div>
              <div>
                <p className="font-bold text-sm text-white">Bóveda</p>
                <p className="text-[10px] text-slate-400">Gestor Corporativo</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1">
            {VIEWS.map(v => (
              <button key={v.id} onClick={() => setActiveView(v.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${activeView === v.id ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}>
                <span className="text-base">{v.icon}</span> {v.label}
              </button>
            ))}
          </nav>

          {/* Lock button */}
          <div className="p-3 border-t border-slate-700/50">
            {!isLocked && masterPassword ? (
              <button onClick={() => { setMasterPassword(null); setIsLocked(true); setSelectedCred(null); }}
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-amber-400 hover:bg-amber-900/20 border border-amber-800/30 transition-all">
                🔒 Bloquear Bóveda
              </button>
            ) : (
              <button onClick={() => setShowUnlock(true)}
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-slate-400 hover:bg-slate-800 border border-slate-700 transition-all">
                🔓 Desbloquear
              </button>
            )}
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-y-auto">
          {isLocked ? (
            <div className="flex flex-col items-center justify-center h-full gap-6 text-center px-8">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-slate-800 to-slate-900 border-2 border-slate-700 flex items-center justify-center text-5xl">🔒</div>
              <div>
                <h2 className="text-2xl font-extrabold text-slate-300">Bóveda Bloqueada</h2>
                <p className="text-slate-500 mt-2 max-w-sm">Tu bóveda está bloqueada por seguridad. Ingresa tu contraseña maestra para acceder.</p>
              </div>
              <button onClick={() => setShowUnlock(true)}
                className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 rounded-2xl font-bold text-lg transition-all shadow-xl shadow-indigo-900/30 flex items-center gap-3">
                🔓 Desbloquear Bóveda
              </button>
            </div>
          ) : (
            <>
              {/* ─── DASHBOARD ─── */}
              {activeView === "dashboard" && (
                <div className="p-8 space-y-8">
                  <div>
                    <h1 className="text-3xl font-extrabold text-white">Dashboard de Seguridad</h1>
                    <p className="text-slate-400 text-sm mt-1">Gestor de Contraseñas Corporativo · PROYECTO ROBERTO</p>
                  </div>

                  <div className="grid grid-cols-3 gap-4 lg:grid-cols-6">
                    <KPI icon="🗄" label="Bóvedas" value={stats?.stats?.total_vaults || 0} color="indigo" onClick={() => setActiveView("bovedas")} />
                    <KPI icon="🔑" label="Credenciales" value={stats?.stats?.total_credentials || 0} color="blue" onClick={() => setActiveView("credenciales")} />
                    <KPI icon="⭐" label="Favoritos" value={stats?.stats?.favoritos || 0} color="amber" />
                    <KPI icon="🖥️" label="Equipos vinculados" value={stats?.stats?.equipos_vinculados || 0} color="cyan" />
                    <KPI icon="⚠️" label="Por vencer (30d)" value={stats?.stats?.por_vencer || 0} color="orange" />
                    <KPI icon="🚨" label="Vencidas" value={stats?.stats?.vencidas || 0} color="red" />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Categorías */}
                    <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-6">
                      <h3 className="font-bold text-lg text-white mb-4">Distribución por Categoría</h3>
                      <div className="space-y-3">
                        {(stats?.by_category || []).map(c => (
                          <div key={c.categoria} className="flex items-center gap-3">
                            <p className="text-sm text-slate-300 w-28 truncate">{c.categoria}</p>
                            <div className="flex-1 bg-slate-700 rounded-full h-2">
                              <div className="bg-indigo-500 h-2 rounded-full transition-all"
                                style={{ width: `${Math.min(100, (c.total / Math.max(...(stats?.by_category||[]).map(x=>x.total))) * 100)}%` }} />
                            </div>
                            <span className="text-xs text-slate-400 w-6 text-right">{c.total}</span>
                          </div>
                        ))}
                        {!stats?.by_category?.length && <p className="text-slate-500 text-sm">Sin credenciales aún.</p>}
                      </div>
                    </div>

                    {/* Actividad reciente */}
                    <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-6">
                      <h3 className="font-bold text-lg text-white mb-4">Actividad Reciente</h3>
                      <div className="space-y-3">
                        {(stats?.recent_activity || []).map((r, i) => (
                          <div key={i} className="flex items-center gap-3 py-2 border-b border-slate-700/50 last:border-0">
                            <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center text-sm">
                              {r.accion === "crear" ? "➕" : r.accion === "revelar" ? "👁" : r.accion === "editar" ? "✏️" : r.accion === "eliminar" ? "🗑" : "📋"}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-slate-200 truncate">{r.cred_nombre || "Bóveda"}</p>
                              <p className="text-[10px] text-slate-500 capitalize">{r.accion}</p>
                            </div>
                            <p className="text-[10px] text-slate-600 whitespace-nowrap">{fmt(r.created_at)}</p>
                          </div>
                        ))}
                        {!stats?.recent_activity?.length && <p className="text-slate-500 text-sm">Sin actividad reciente.</p>}
                      </div>
                    </div>
                  </div>

                  {/* Alertas */}
                  {(stats?.stats?.vencidas > 0 || stats?.stats?.por_vencer > 0) && (
                    <div className="grid grid-cols-2 gap-4">
                      {stats.stats.vencidas > 0 && (
                        <div className="bg-red-900/20 border border-red-700/50 rounded-2xl p-5 flex items-center gap-4">
                          <span className="text-3xl">🚨</span>
                          <div>
                            <p className="font-bold text-red-300">{stats.stats.vencidas} contraseñas vencidas</p>
                            <p className="text-xs text-red-400/70">Actualiza estas contraseñas de inmediato</p>
                          </div>
                          <button onClick={() => { setActiveView("credenciales"); setFilterExpiring(true); }}
                            className="ml-auto px-4 py-2 bg-red-700 hover:bg-red-600 rounded-xl text-sm font-bold transition-colors">
                            Ver →
                          </button>
                        </div>
                      )}
                      {stats.stats.por_vencer > 0 && (
                        <div className="bg-orange-900/20 border border-orange-700/50 rounded-2xl p-5 flex items-center gap-4">
                          <span className="text-3xl">⚠️</span>
                          <div>
                            <p className="font-bold text-orange-300">{stats.stats.por_vencer} próximas a vencer</p>
                            <p className="text-xs text-orange-400/70">Vencen en los próximos 30 días</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ─── BÓVEDAS ─── */}
              {activeView === "bovedas" && (
                <div className="p-8 space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h1 className="text-2xl font-extrabold text-white">Mis Bóvedas</h1>
                      <p className="text-slate-400 text-sm">{vaults.length} bóvedas accesibles</p>
                    </div>
                    <button onClick={() => { setEditingVault(null); setShowVaultModal(true); }}
                      className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-bold text-sm transition-all flex items-center gap-2">
                      ➕ Nueva Bóveda
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {vaults.map(v => (
                      <div key={v.id} onClick={() => { setSelectedVault(v.id); setActiveView("credenciales"); }}
                        className="group bg-slate-800/60 border border-slate-700 hover:border-indigo-500/50 rounded-2xl p-5 cursor-pointer transition-all hover:shadow-xl hover:shadow-indigo-900/20">
                        <div className="flex items-start justify-between mb-4">
                          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-700 to-purple-800 flex items-center justify-center text-2xl">
                            {v.tipo === "personal" ? "👤" : v.tipo === "global" ? "🌐" : "🏢"}
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                            <button onClick={() => { setEditingVault(v); setShowVaultModal(true); }}
                              className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-400 hover:text-white text-xs">✏️</button>
                            {v.owner_id === user.id && (
                              <button onClick={() => deleteVault(v.id)}
                                className="p-1.5 rounded-lg bg-slate-700 hover:bg-red-700 text-slate-400 hover:text-white text-xs">🗑</button>
                            )}
                          </div>
                        </div>
                        <h3 className="font-bold text-white text-base mb-1 truncate">{v.nombre}</h3>
                        <p className="text-xs text-slate-500 mb-4 line-clamp-2 h-8">{v.descripcion || "Sin descripción"}</p>
                        <div className="flex items-center justify-between">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${v.tipo === "personal" ? "bg-blue-900/50 text-blue-300 border border-blue-700/40" : v.tipo === "global" ? "bg-emerald-900/50 text-emerald-300 border border-emerald-700/40" : "bg-purple-900/50 text-purple-300 border border-purple-700/40"}`}>
                            {v.tipo}
                          </span>
                          <span className="text-slate-400 text-sm font-bold">{v.cred_count || 0} 🔑</span>
                        </div>
                      </div>
                    ))}
                    {vaults.length === 0 && (
                      <div className="col-span-3 text-center py-16 text-slate-500">
                        <p className="text-4xl mb-3">🗄</p>
                        <p className="font-bold text-lg">Sin bóvedas</p>
                        <p className="text-sm">Crea tu primera bóveda para organizar tus credenciales</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ─── CREDENCIALES ─── */}
              {activeView === "credenciales" && (
                <div className="flex h-full overflow-hidden">
                  {/* List */}
                  <div className={`flex flex-col ${selectedCred ? "w-[55%]" : "flex-1"} transition-all border-r border-slate-700/50 overflow-hidden`}>
                    {/* Toolbar */}
                    <div className="p-4 border-b border-slate-700/50 bg-slate-900/50 space-y-3">
                      <div className="flex items-center gap-3">
                        <h1 className="text-lg font-bold text-white flex-1">
                          {selectedVault ? vaults.find(v => v.id === selectedVault)?.nombre : "Todas las Credenciales"}
                        </h1>
                        <button onClick={() => { setSelectedVault(null); }}
                          className={`text-xs px-2 py-1.5 rounded-lg transition-colors ${!selectedVault ? "opacity-0 pointer-events-none" : "text-slate-400 hover:text-white bg-slate-700"}`}>
                          ✕ Todas
                        </button>
                        <button onClick={handleCreateCred}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-sm font-bold transition-colors flex items-center gap-2">
                          ➕ Nueva
                        </button>
                      </div>

                      <div className="flex gap-2">
                        <button onClick={toggleSelectAll} title="Seleccionar todas" className={`flex-shrink-0 px-3 flex items-center justify-center rounded-xl border transition-colors text-sm font-medium ${selectedIds.length > 0 && selectedIds.length === credentials.length ? "bg-indigo-600 border-indigo-500 text-white" : "bg-slate-800 border-slate-600 text-slate-400 hover:text-white"}`}>
                          {selectedIds.length > 0 && selectedIds.length === credentials.length ? "✓ Todas" : "☐"}
                        </button>
                        <input
                          className="flex-1 bg-slate-800 border border-slate-600 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          placeholder="🔍 Buscar nombre, usuario, URL..."
                          value={search}
                          onChange={e => setSearch(e.target.value)}
                        />
                        <select value={filterTipo} onChange={e => setFilterTipo(e.target.value)}
                          className="bg-slate-800 border border-slate-600 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                          <option value="">Todos los tipos</option>
                          {["web","servidor","red","dispositivo","api","ssh","certificado","licencia","otro"].map(t=>(
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      </div>

                      <div className="flex gap-2">
                        {/* Vault filter chips */}
                        <button onClick={() => setSelectedVault(null)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${!selectedVault ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-400 hover:text-white"}`}>
                          Todas
                        </button>
                        {vaults.map(v => (
                          <button key={v.id} onClick={() => setSelectedVault(selectedVault === v.id ? null : v.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all truncate max-w-[100px] ${selectedVault === v.id ? "bg-indigo-600 text-white" : "bg-slate-700 text-slate-400 hover:text-white"}`}>
                            {v.nombre}
                          </button>
                        ))}
                        <button onClick={() => setFilterFav(!filterFav)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1 ${filterFav ? "bg-amber-600 text-white" : "bg-slate-700 text-slate-400 hover:text-white"}`}>
                          ⭐ Favoritos
                        </button>
                        <button onClick={() => setFilterExpiring(!filterExpiring)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${filterExpiring ? "bg-orange-600 text-white" : "bg-slate-700 text-slate-400 hover:text-white"}`}>
                          ⚠ Expirando
                        </button>
                      </div>
                    </div>

                    {selectedIds.length > 0 && (
                      <div className="bg-indigo-900/40 border-b border-indigo-500/30 px-4 py-2 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-indigo-300">{selectedIds.length} seleccionadas</span>
                          <button onClick={() => setSelectedIds([])} className="text-xs text-indigo-400 hover:text-white transition-colors">Cancelar</button>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => setShowBulkShare(true)} className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-bold transition-colors">👥 Compartir</button>
                          <button onClick={handleBulkDelete} className="px-3 py-1.5 bg-red-900/60 text-red-300 border border-red-700/50 hover:bg-red-800 hover:text-white rounded-lg text-xs font-bold transition-colors">🗑 Eliminar</button>
                        </div>
                      </div>
                    )}

                    {/* Credential list */}
                    <div className="flex-1 overflow-y-auto divide-y divide-slate-800">
                      {credentials.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-48 text-slate-500 gap-3">
                          <span className="text-4xl">🔑</span>
                          <p className="font-medium">Sin credenciales</p>
                          <button onClick={handleCreateCred} className="text-xs text-indigo-400 hover:text-indigo-300">+ Crear primera credencial</button>
                        </div>
                      ) : credentials.map(c => (
                        <div key={c.id}
                          onClick={() => setSelectedCred(c)}
                          className={`flex items-center gap-3 px-4 py-3.5 cursor-pointer transition-all group ${selectedCred?.id === c.id ? "bg-indigo-900/30 border-l-2 border-indigo-500" : "hover:bg-slate-800/50"}`}>
                          <div onClick={(e) => toggleSelection(c.id, e)} className={`w-5 h-5 rounded border flex items-center justify-center transition-colors flex-shrink-0 ${selectedIds.includes(c.id) ? "bg-indigo-500 border-indigo-500" : "border-slate-600 hover:border-indigo-400"}`}>
                            {selectedIds.includes(c.id) && <span className="text-white text-[10px] font-bold">✓</span>}
                          </div>
                          <div className={`w-9 h-9 rounded-xl bg-slate-700 flex items-center justify-center text-base flex-shrink-0 ${c.vencida ? "ring-1 ring-red-500" : c.por_vencer ? "ring-1 ring-orange-500" : ""}`}>
                            {TIPO_ICONS[c.tipo_credencial] || "🔐"}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-white truncate">{c.nombre}</p>
                              {c.favorito && <span className="text-amber-400 text-xs">⭐</span>}
                              {c.vencida && <span className="text-[9px] font-bold text-red-400 bg-red-900/40 px-1.5 py-0.5 rounded-full">VENCIDA</span>}
                              {c.por_vencer && <span className="text-[9px] font-bold text-orange-400 bg-orange-900/40 px-1.5 py-0.5 rounded-full">POR VENCER</span>}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              {c.usuario && <p className="text-xs text-slate-500 truncate">{c.usuario}</p>}
                              {c.url && <p className="text-xs text-slate-600 truncate">· {c.url}</p>}
                              {c.equipo_nombre && <p className="text-xs text-blue-500/70">· 🖥 {c.equipo_tag}</p>}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="text-xs text-slate-500">{c.vault_nombre?.substring(0, 10)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="px-4 py-2 border-t border-slate-800 text-xs text-slate-600">
                      {credentials.length} credenciales
                    </div>
                  </div>

                  {/* Detail panel */}
                  {selectedCred && (
                    <div className="w-[45%] flex-shrink-0 overflow-y-auto">
                      <CredentialDetail
                        credential={selectedCred}
                        masterPassword={masterPassword}
                        onClose={() => setSelectedCred(null)}
                        onEdit={handleEditCred}
                        onDelete={handleDeleteCred}
                        currentUserId={user.id}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ─── AUDITORÍA ─── */}
              {activeView === "auditoria" && (
                <div className="p-8 space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h1 className="text-2xl font-extrabold text-white">Log de Auditoría</h1>
                      <p className="text-slate-400 text-sm">{auditLogs.length} registros</p>
                    </div>
                    <div className="flex gap-3">
                      <select value={auditAction} onChange={e => setAuditAction(e.target.value)}
                        className="bg-slate-800 border border-slate-600 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                        <option value="">Todas las acciones</option>
                        {["crear","revelar","editar","eliminar","compartir","revocar_acceso","copiar"].map(a => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                      </select>
                      <button onClick={exportAudit}
                        className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-xl text-sm font-medium flex items-center gap-2">
                        ⬇ Exportar CSV
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-800/60 border border-slate-700 rounded-2xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-900/50 border-b border-slate-700">
                        <tr>
                          {["Fecha","Usuario","Acción","Credencial","Equipo","IP"].map(h => (
                            <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/50">
                        {auditLoading ? (
                          <tr><td colSpan={6} className="text-center py-12 text-slate-500">Cargando...</td></tr>
                        ) : auditLogs.length === 0 ? (
                          <tr><td colSpan={6} className="text-center py-12 text-slate-500">Sin registros</td></tr>
                        ) : auditLogs.map(log => {
                          const accionColor = { crear:"text-emerald-400", revelar:"text-amber-400", editar:"text-blue-400", eliminar:"text-red-400", compartir:"text-purple-400" }[log.accion] || "text-slate-400";
                          const accionIcon = { crear:"➕", revelar:"👁", editar:"✏️", eliminar:"🗑", compartir:"👥", revocar_acceso:"🚫", copiar:"📋" }[log.accion] || "•";
                          return (
                            <tr key={log.id} className="hover:bg-slate-700/20 transition-colors">
                              <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">{fmt(log.created_at)}</td>
                              <td className="px-4 py-3 text-slate-200 font-medium">{log.user_name || "—"}</td>
                              <td className="px-4 py-3">
                                <span className={`flex items-center gap-1.5 text-xs font-medium ${accionColor}`}>
                                  {accionIcon} {log.accion}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-slate-300 max-w-[150px] truncate">{log.credential_nombre || "—"}</td>
                              <td className="px-4 py-3 text-blue-400 text-xs">{log.equipo_tag ? `🖥 ${log.equipo_tag}` : "—"}</td>
                              <td className="px-4 py-3 text-slate-500 text-xs font-mono">{log.ip_address || "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Vault Form Modal (inline component) ─────────────────────────────────────
function VaultFormModal({ vault, onSave, onClose }) {
  const [form, setForm] = useState({
    nombre: vault?.nombre || "",
    descripcion: vault?.descripcion || "",
    tipo: vault?.tipo || "personal",
    departamento: vault?.departamento || "",
  });

  const TIPOS_BOVEDA = [
    { value: "personal", label: "Personal", desc: "Solo tú tienes acceso" },
    { value: "departamental", label: "Departamental", desc: "Compartida por departamento" },
    { value: "global", label: "Global", desc: "Visible para todos" },
  ];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-md text-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between">
          <h2 className="font-bold text-lg">{vault ? "Editar Bóveda" : "Nueva Bóveda"}</h2>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm">✕</button>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-400">Nombre *</label>
            <input className="w-full bg-slate-800 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={form.nombre} onChange={e => setForm(p => ({ ...p, nombre: e.target.value }))} placeholder="Ej. Servidores de Producción" required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-400">Descripción</label>
            <textarea className="w-full bg-slate-800 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 h-20 resize-none"
              value={form.descripcion} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} placeholder="Descripción opcional..." />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-400">Tipo de Bóveda</label>
            <div className="grid grid-cols-3 gap-2">
              {TIPOS_BOVEDA.map(t => (
                <button key={t.value} type="button" onClick={() => setForm(p => ({ ...p, tipo: t.value }))}
                  className={`p-3 rounded-xl border text-left transition-all ${form.tipo === t.value ? "border-indigo-500 bg-indigo-900/30" : "border-slate-600 bg-slate-800 hover:border-slate-500"}`}>
                  <p className="text-xs font-bold text-white">{t.label}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{t.desc}</p>
                </button>
              ))}
            </div>
          </div>
          {form.tipo === "departamental" && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-400">Departamento</label>
              <input className="w-full bg-slate-800 border border-slate-600 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={form.departamento} onChange={e => setForm(p => ({ ...p, departamento: e.target.value }))} placeholder="Ej. Sistemas, Redes, TI..." />
            </div>
          )}
          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="flex-1 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-sm font-medium transition-colors">Cancelar</button>
            <button onClick={() => { if (!form.nombre) return alert("Nombre requerido"); onSave(form); }}
              className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold transition-colors">
              {vault ? "Guardar Cambios" : "Crear Bóveda"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

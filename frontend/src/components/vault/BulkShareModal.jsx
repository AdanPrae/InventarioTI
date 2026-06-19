import { useState } from "react";
import api from "../../services/api";

export default function BulkShareModal({ open, onClose, selectedCredentials, onSuccess }) {
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  if (!open) return null;

  const searchUsers = async (q) => {
    setSearch(q);
    if (q.length < 2) return setUsers([]);
    setLoading(true);
    try {
      const res = await api.get("/vault/users", { params: { search: q } });
      setUsers(res.data);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const shareWithAll = async (userId, permiso) => {
    if (!confirm(`¿Compartir ${selectedCredentials.length} credenciales con este usuario?`)) return;
    
    setProcessing(true);
    setProgress(0);
    
    let successCount = 0;
    
    for (let i = 0; i < selectedCredentials.length; i++) {
      try {
        await api.post(`/vault/credentials/${selectedCredentials[i].id}/share`, { user_id: userId, permiso });
        successCount++;
      } catch (err) {
        console.error("Error al compartir", selectedCredentials[i].nombre, err);
      }
      setProgress(((i + 1) / selectedCredentials.length) * 100);
    }
    
    setTimeout(() => {
      setProcessing(false);
      alert(`Se compartieron ${successCount} de ${selectedCredentials.length} credenciales exitosamente.`);
      if (successCount > 0) onSuccess();
      onClose();
    }, 500);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-800 bg-gradient-to-r from-indigo-900/40 to-slate-900 relative">
          <button onClick={onClose} disabled={processing} className="absolute top-6 right-6 text-slate-500 hover:text-white transition-colors">✕</button>
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-2xl mb-4 border border-indigo-500/30">
            👥
          </div>
          <h2 className="text-2xl font-bold text-white">Compartir Múltiples</h2>
          <p className="text-slate-400 text-sm mt-1">Has seleccionado {selectedCredentials.length} credenciales para compartir.</p>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {processing ? (
            <div className="py-10 flex flex-col items-center justify-center text-center">
              <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-4"></div>
              <p className="text-slate-300 font-medium">Compartiendo credenciales...</p>
              <div className="w-full bg-slate-800 rounded-full h-2.5 mt-4 overflow-hidden">
                <div className="bg-indigo-600 h-2.5 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
              </div>
              <p className="text-xs text-slate-500 mt-2">{Math.round(progress)}% completado</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-slate-300 mb-1.5 block">Buscar Usuario</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-500">🔍</span>
                  <input
                    type="text"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                    placeholder="Nombre o correo electrónico..."
                    value={search}
                    onChange={(e) => searchUsers(e.target.value)}
                  />
                </div>
              </div>

              {loading && <p className="text-center text-slate-500 py-4 text-sm">Buscando...</p>}
              
              {!loading && users.length > 0 && (
                <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl overflow-hidden divide-y divide-slate-700/50">
                  {users.map(u => (
                    <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800 transition-colors">
                      <div>
                        <p className="font-medium text-slate-200">{u.full_name}</p>
                        <p className="text-xs text-slate-500">@{u.username} • {u.email}</p>
                      </div>
                      <div className="flex gap-1.5">
                        <button onClick={() => shareWithAll(u.id, "ver")} className="px-3 py-1.5 bg-indigo-900/40 text-indigo-300 hover:bg-indigo-600 hover:text-white rounded-lg text-xs font-bold border border-indigo-700/50 transition-all">
                          Ver
                        </button>
                        <button onClick={() => shareWithAll(u.id, "editar")} className="px-3 py-1.5 bg-indigo-900/40 text-indigo-300 hover:bg-indigo-600 hover:text-white rounded-lg text-xs font-bold border border-indigo-700/50 transition-all">
                          Editar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              {!loading && search.length >= 2 && users.length === 0 && (
                <p className="text-center text-slate-500 py-4 text-sm bg-slate-800/30 rounded-xl border border-slate-700/30">No se encontraron usuarios.</p>
              )}
            </div>
          )}
        </div>
        
        {/* Footer */}
        {!processing && (
          <div className="p-4 border-t border-slate-800 bg-slate-900 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl font-bold text-sm text-slate-300 hover:bg-slate-800 transition-all"
            >
              Cerrar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

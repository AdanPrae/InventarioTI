// VaultUnlockModal — Desbloqueo / reautenticación
import { useState, useEffect, useRef } from "react";
import api from "../../services/api";

export default function VaultUnlockModal({ open, onUnlock, onClose, reason = "" }) {
  const [mp, setMp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setMp(""); setError(""); setShow(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!mp) return setError("Ingresa tu contraseña maestra.");
    setLoading(true);
    try {
      await api.post("/vault/master-key/verify", { master_password: mp });
      onUnlock(mp);
    } catch (err) {
      setError(err?.response?.data?.detail || "Contraseña incorrecta.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-sm text-white overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-slate-800 to-slate-900 border-b border-slate-700 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-600/30 border border-amber-500/50 flex items-center justify-center text-xl">🔒</div>
          <div>
            <h2 className="font-bold">Bóveda Bloqueada</h2>
            <p className="text-xs text-slate-400">{reason || "Ingresa tu contraseña maestra para continuar"}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-300">Contraseña maestra</label>
            <div className="relative">
              <input
                ref={inputRef}
                type={show ? "text" : "password"}
                value={mp}
                onChange={e => setMp(e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 pr-12"
                placeholder="Tu contraseña maestra..."
                autoComplete="current-password"
              />
              <button type="button" onClick={() => setShow(!show)}
                className="absolute right-3 top-3 text-slate-400 hover:text-white text-lg">
                {show ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-900/30 border border-red-700 rounded-xl px-4 py-2 text-sm text-red-300 flex items-center gap-2">
              <span>⚠</span> <span key="err-msg">{error}</span>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 px-4 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-sm font-medium transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-sm font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
              {loading ? <span key="icon-spin" className="animate-spin inline-block">⚙</span> : <span key="icon-lock">🔓</span>}
              <span key="text-label">{loading ? "Verificando..." : "Desbloquear"}</span>
            </button>
          </div>

          <p className="text-center text-xs text-slate-500">
            La sesión se bloqueará automáticamente tras 15 minutos de inactividad
          </p>
        </form>
      </div>
    </div>
  );
}

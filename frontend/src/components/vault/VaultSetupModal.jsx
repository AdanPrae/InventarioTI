// VaultSetupModal — Configurar contraseña maestra (primer uso)
import { useState } from "react";
import api from "../../services/api";

export default function VaultSetupModal({ open, onClose, onSetup }) {
  const [step, setStep] = useState(1);
  const [mp, setMp] = useState("");
  const [mpConfirm, setMpConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);

  if (!open) return null;

  const strength = () => {
    let score = 0;
    if (mp.length >= 8) score++;
    if (mp.length >= 12) score++;
    if (/[A-Z]/.test(mp)) score++;
    if (/[0-9]/.test(mp)) score++;
    if (/[^A-Za-z0-9]/.test(mp)) score++;
    return score;
  };

  const s = strength();
  const strengthLabel = ["", "Muy débil", "Débil", "Aceptable", "Fuerte", "Muy fuerte"][s];
  const strengthColor = ["", "bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-emerald-500", "bg-emerald-600"][s];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (mp !== mpConfirm) return setError("Las contraseñas no coinciden.");
    if (mp.length < 8) return setError("Mínimo 8 caracteres.");
    setLoading(true);
    try {
      await api.post("/vault/master-key/setup", { master_password: mp });
      setStep(2);
    } catch (err) {
      setError(err?.response?.data?.detail || "Error al configurar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-md text-white overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-700 bg-gradient-to-r from-indigo-900/60 to-purple-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-xl">🔐</div>
            <div>
              <h2 className="font-bold text-lg">Configurar Bóveda Personal</h2>
              <p className="text-xs text-slate-400">Primer acceso — crea tu contraseña maestra</p>
            </div>
          </div>
        </div>

        {step === 1 ? (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div className="bg-amber-900/30 border border-amber-700/50 rounded-xl p-4 text-sm text-amber-200">
              <p className="font-semibold mb-1">⚠ Importante</p>
              <p className="text-xs text-amber-300/80 leading-relaxed">
                Esta contraseña maestra cifra todas tus credenciales. Si la olvidas, 
                <strong> no se pueden recuperar</strong>. Guárdala en un lugar seguro.
              </p>
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-slate-300">Contraseña maestra</label>
              <div className="relative">
                <input
                  type={show ? "text" : "password"}
                  value={mp}
                  onChange={e => setMp(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-12"
                  placeholder="Mínimo 8 caracteres..."
                  required
                />
                <button type="button" onClick={() => setShow(!show)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-white text-lg">
                  {show ? "🙈" : "👁"}
                </button>
              </div>
              {mp && (
                <div className="space-y-1">
                  <div className="flex gap-1">
                    {[1,2,3,4,5].map(i => (
                      <div key={i} className={`h-1.5 flex-1 rounded-full transition-all ${i <= s ? strengthColor : "bg-slate-700"}`} />
                    ))}
                  </div>
                  <p className={`text-xs ${s >= 4 ? "text-emerald-400" : s >= 3 ? "text-yellow-400" : "text-red-400"}`}>
                    {strengthLabel}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-300">Confirmar contraseña</label>
              <input
                type={show ? "text" : "password"}
                value={mpConfirm}
                onChange={e => setMpConfirm(e.target.value)}
                className="w-full bg-slate-800 border border-slate-600 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Repite la contraseña..."
                required
              />
            </div>

            {error && <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-4 py-2">{error}</p>}

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={onClose}
                className="flex-1 px-4 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-sm font-medium transition-colors">
                Cancelar
              </button>
              <button type="submit" disabled={loading}
                className="flex-1 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {loading ? <span className="animate-spin">⚙</span> : "🔐"}
                {loading ? "Configurando..." : "Crear Bóveda"}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-600/20 border-2 border-emerald-500 flex items-center justify-center text-3xl">✅</div>
            <h3 className="text-xl font-bold text-emerald-400">¡Bóveda Creada!</h3>
            <p className="text-sm text-slate-400">Tu bóveda personal está lista. Se creó automáticamente una bóveda personal predeterminada.</p>
            <button onClick={() => { const savedMp = mp; setStep(1); setMp(""); setMpConfirm(""); onSetup(savedMp); }}
              className="w-full px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold transition-colors mt-4">
              Abrir Gestor de Contraseñas →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

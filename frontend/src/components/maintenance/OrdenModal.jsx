import { useState, useEffect } from "react";
import api from "../../services/api";
import { X, Save, AlertTriangle, FileText, CheckSquare, Wrench, Package, Image as ImageIcon } from "lucide-react";
import ChecklistPanel from "./ChecklistPanel";
import AccionesPanel from "./AccionesPanel";
import RefaccionesPanel from "./RefaccionesPanel";
import EvidenciasPanel from "./EvidenciasPanel";
import ReportePDF from "./ReportePDF";

export default function OrdenModal({ ordenId, onClose, onSaved }) {
  const isEdit = !!ordenId;
  const [activeTab, setActiveTab] = useState("datos");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [form, setForm] = useState({
    tipo_servicio: "correctivo",
    prioridad: "media",
    equipo_id: "",
    diagnostico_inicial: "",
  });
  
  const [orden, setOrden] = useState(null);
  const [equipos, setEquipos] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedEquipo, setSelectedEquipo] = useState(null);
  const [garantias, setGarantias] = useState([]);
  const [errorMsg, setErrorMsg] = useState(null);
  const [warningMsg, setWarningMsg] = useState(null);

  useEffect(() => {
    // Load all active assets for the selector
    api.get("/assets/?limit=5000&status=ACTIVO,DAÑADO,OBSERVACION").then(r => setEquipos(r.data.data)).catch(()=>{});
    // Load users for the analista selector
    api.get("/catalogs/users").then(r => {
      // Filter only analistas if requested, but let's just show all active or specific roles
      const analistas = r.data.filter(u => u.role === "ANALISTA_TI" || u.role === "ADMIN");
      setUsers(analistas.length > 0 ? analistas : r.data);
    }).catch(()=>{});
    
    if (isEdit) {
      loadOrden();
    }
  }, [ordenId]);

  const loadOrden = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/maintenance/ordenes/${ordenId}`);
      setOrden(data);
      setForm(data);
      if (data.equipo) setSelectedEquipo(data.equipo);
    } catch (e) {
      console.error(e);
      alert("Error al cargar orden");
    }
    setLoading(false);
  };

  // Cuando selecciona un equipo, verificar regla educativa y garantías
  useEffect(() => {
    setErrorMsg(null);
    setWarningMsg(null);
    
    if (form.equipo_id) {
      const eq = equipos.find(e => e.id.toString() === form.equipo_id.toString());
      if (eq) {
        setSelectedEquipo(eq);
        
        // Check rule: Educativo cannot have preventivo
        if (eq.tipo_uso_equipo === 'Educativo' && form.tipo_servicio === 'preventivo') {
          setErrorMsg("REGLA EDUCATIVA: Este equipo está marcado como uso Educativo y NO puede recibir mantenimiento preventivo automático. Solo se permiten mantenimientos correctivos.");
        }
        
        // Check warranties if correctivo
        if (form.tipo_servicio === 'correctivo') {
          api.get(`/maintenance/garantias/equipo/${eq.id}`).then(r => {
            if (r.data && r.data.length > 0) {
              setGarantias(r.data);
              setWarningMsg(`ATENCIÓN: Este equipo cuenta con una garantía vigente con ${r.data[0].proveedor} hasta el ${new Date(r.data[0].fecha_fin).toLocaleDateString()}. Considera usar tipo de servicio Garantía.`);
            }
          });
        }
      }
    } else {
      setSelectedEquipo(null);
    }
  }, [form.equipo_id, form.tipo_servicio, equipos]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (errorMsg) return alert("No se puede guardar: " + errorMsg);
    
    setSaving(true);
    try {
      if (isEdit) {
        await api.put(`/maintenance/ordenes/${ordenId}`, form);
        alert("Orden actualizada");
      } else {
        const r = await api.post("/maintenance/ordenes", form);
        alert(`Orden creada con folio ${r.data.folio}`);
      }
      onSaved();
      onClose();
    } catch (err) {
      alert("Error al guardar: " + (err.response?.data?.detail || err.message));
    }
    setSaving(false);
  };

  const handleCerrarOrden = async () => {
    if (!confirm("¿Estás seguro de cerrar esta orden? Las refacciones reservadas se descontarán del stock.")) return;
    setSaving(true);
    try {
      await api.post(`/maintenance/ordenes/${ordenId}/cerrar`, {
        diagnostico_final: form.diagnostico_final || "",
        costo_mano_obra: form.costo_mano_obra || 0,
        costo_externo: form.costo_externo || 0,
        analista_cerro_id: 1 // TODO: get from auth
      });
      alert("Orden cerrada exitosamente");
      onSaved();
      onClose();
    } catch (e) {
      alert("Error al cerrar: " + e.message);
    }
    setSaving(false);
  };

  const handleReabrirOrden = async () => {
    if (!confirm("¿Reabrir la orden? El estado del equipo volverá a 'En mantenimiento' y las refacciones usadas se regresarán al stock.")) return;
    setSaving(true);
    try {
      await api.post(`/maintenance/ordenes/${ordenId}/reabrir`);
      alert("Orden reabierta exitosamente");
      onSaved();
      onClose();
    } catch (e) {
      alert("Error al reabrir: " + e.message);
    }
    setSaving(false);
  };

  if (loading) return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
      <div className="bg-white p-6 rounded-xl">Cargando...</div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 px-6 flex justify-between items-center shrink-0">
          <div>
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Wrench className="text-emerald-400" /> 
              {isEdit ? `Orden: ${orden?.folio}` : "Nueva Orden de Mantenimiento"}
            </h2>
            {isEdit && (
              <div className="text-xs text-slate-600 mt-1 uppercase tracking-wide">
                Estado: <span className="text-white font-bold">{orden?.estado}</span>
              </div>
            )}
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-lg text-slate-600 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Tabs (Only in Edit mode) */}
        {isEdit && (
          <div className="flex bg-slate-100 border-b border-slate-200 px-6 pt-3 gap-2 shrink-0">
            {[
              { id: "datos", label: "Datos & Diagnóstico", icon: FileText },
              { id: "checklist", label: "Checklist", icon: CheckSquare },
              { id: "acciones", label: "Acciones", icon: Wrench },
              { id: "refacciones", label: "Refacciones", icon: Package },
              { id: "evidencias", label: "Evidencias", icon: ImageIcon },
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-sm font-semibold rounded-t-lg flex items-center gap-2 border border-b-0 transition-colors ${
                  activeTab === tab.id 
                  ? "bg-white border-slate-200 text-emerald-700 -mb-px" 
                  : "bg-transparent border-transparent text-slate-700 hover:bg-slate-200"
                }`}>
                <tab.icon size={16} /> {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
          {activeTab === "datos" && (
            <form id="orden-form" onSubmit={handleSubmit} className="space-y-6">
              
              {/* Warnings */}
              {errorMsg && (
                <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-xl flex gap-3 text-sm">
                  <AlertTriangle className="shrink-0 text-red-600" />
                  <p className="font-bold">{errorMsg}</p>
                </div>
              )}
              {warningMsg && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex gap-3 text-sm">
                  <AlertTriangle className="shrink-0 text-amber-600" />
                  <p className="font-bold">{warningMsg}</p>
                </div>
              )}

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-bold text-slate-800 mb-4 border-b pb-2">1. Selección de Equipo y Servicio</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Buscar Equipo (ID, Nombre, Serie)</label>
                    <input 
                      list="equipos-list"
                      className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-100"
                      placeholder="Escribe para buscar..."
                      value={form.equipo_id}
                      onChange={(e) => setForm({...form, equipo_id: e.target.value})}
                      disabled={isEdit}
                      required
                    />
                    <datalist id="equipos-list">
                      {equipos.map(eq => (
                        <option key={eq.id} value={eq.id}>
                          [{eq.asset_tag}] {eq.categoria} {eq.marca} {eq.modelo} - {eq.serial_number} - Asignado a: {eq.assigned_to || 'Sin asignar'}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Servicio</label>
                    <select 
                      className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-100"
                      value={form.tipo_servicio}
                      onChange={(e) => setForm({...form, tipo_servicio: e.target.value})}
                      disabled={isEdit}
                    >
                      <option value="correctivo">Correctivo</option>
                      <option value="preventivo">Preventivo</option>
                      <option value="garantia">Garantía</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Prioridad</label>
                    <select 
                      className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                      value={form.prioridad}
                      onChange={(e) => setForm({...form, prioridad: e.target.value})}
                    >
                      <option value="baja">Baja</option>
                      <option value="media">Media</option>
                      <option value="alta">Alta</option>
                      <option value="critica">Crítica</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Analista Asignado (Opcional)</label>
                    <select 
                      className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-emerald-500"
                      value={form.analista_asignado_id || ""}
                      onChange={(e) => setForm({...form, analista_asignado_id: e.target.value})}
                    >
                      <option value="">-- Sin Asignar --</option>
                      {users.map(u => (
                        <option key={u.id} value={u.id}>{u.full_name} ({u.role})</option>
                      ))}
                    </select>
                  </div>

                </div>
                
                {selectedEquipo && (
                  <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm grid grid-cols-2 md:grid-cols-5 gap-4 text-slate-900">
                    <div><span className="text-slate-700 block text-xs">Categoría:</span> <span className="font-bold text-slate-900">{selectedEquipo.categoria}</span></div>
                    <div><span className="text-slate-700 block text-xs">Uso:</span> <span className="font-bold text-slate-900">{selectedEquipo.tipo_uso_equipo}</span></div>
                    <div><span className="text-slate-700 block text-xs">Ubicación:</span> <span className="font-bold text-slate-900">{selectedEquipo.ubicacion}</span></div>
                    <div><span className="text-slate-700 block text-xs">Estado Actual:</span> <span className="font-bold text-slate-900">{selectedEquipo.status}</span></div>
                    <div><span className="text-slate-700 block text-xs">Responsable:</span> <span className="font-bold text-slate-900">{selectedEquipo.assigned_to || selectedEquipo.responsable || 'Sin asignar'}</span></div>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-bold text-slate-800 mb-4 border-b pb-2">2. Diagnóstico</h3>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Diagnóstico Inicial / Motivo</label>
                    <textarea 
                      className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-900 font-medium h-24 focus:ring-2 focus:ring-emerald-500"
                      placeholder="Describe la falla reportada o el motivo del servicio..."
                      value={form.diagnostico_inicial}
                      onChange={(e) => setForm({...form, diagnostico_inicial: e.target.value})}
                      required
                    ></textarea>
                  </div>
                  {isEdit && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Diagnóstico Final / Resultados</label>
                      <textarea 
                        className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-900 font-medium h-24 focus:ring-2 focus:ring-emerald-500"
                        placeholder="Solo requerido al momento de cerrar la orden..."
                        value={form.diagnostico_final || ""}
                        onChange={(e) => setForm({...form, diagnostico_final: e.target.value})}
                      ></textarea>
                    </div>
                  )}
                </div>
              </div>

            </form>
          )}

          {activeTab === "checklist" && (
            <ChecklistPanel ordenId={ordenId} />
          )}

          {activeTab === "acciones" && (
            <AccionesPanel ordenId={ordenId} />
          )}

          {activeTab === "refacciones" && (
            <RefaccionesPanel ordenId={ordenId} />
          )}

          {activeTab === "evidencias" && (
            <EvidenciasPanel ordenId={ordenId} />
          )}

        </div>

        {/* Footer */}
        <div className="bg-white border-t border-slate-200 p-4 px-6 flex justify-between shrink-0">
          <div>
            {isEdit && orden?.estado !== 'cerrada' && (
              <button type="button" onClick={handleCerrarOrden} disabled={saving}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold shadow-lg transition-colors">
                ✅ Cerrar Orden de Servicio
              </button>
            )}
            {isEdit && orden?.estado === 'cerrada' && (
              <div className="flex gap-3">
                <ReportePDF orden={orden} />
                <button type="button" onClick={handleReabrirOrden} disabled={saving}
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold shadow-lg transition-colors">
                  🔄 Reabrir Orden
                </button>
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl text-sm font-semibold transition-colors">
              Cancelar
            </button>
            {(!isEdit || orden?.estado !== 'cerrada') && (
              <button form="orden-form" type="submit" disabled={saving || !!errorMsg}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-lg transition-colors disabled:opacity-50 flex items-center gap-2">
                <Save size={16} /> {isEdit ? "Guardar Cambios" : "Crear Orden"}
              </button>
            )}
          </div>
        </div>
        
      </div>
    </div>
  );
}

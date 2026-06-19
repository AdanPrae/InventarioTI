import { useEffect, useState } from "react";
import api from "../services/api";
import { Plus, Pencil, Trash2, Save, X, Database, Settings, Image as ImageIcon } from "lucide-react";

function LogoUploadComponent() {
  const [logoPreview, setLogoPreview] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLogoPreview(api.defaults.baseURL + "/catalogs/logo/current?t=" + new Date().getTime());
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("logo", file);
    setLoading(true);
    try {
      await api.post("/catalogs/logo", formData);
      setLogoPreview(api.defaults.baseURL + "/catalogs/logo/current?t=" + new Date().getTime());
      alert("Logo actualizado con éxito.");
    } catch {
      alert("Error al subir logo");
    }
    setLoading(false);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 max-w-md mx-auto mt-10">
      <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2"><ImageIcon className="text-blue-600"/> Logo Corporativo</h2>
      <p className="text-sm text-slate-500 mb-6">Este logo aparecerá en la parte superior de los reportes PDF de mantenimiento y otros documentos oficiales.</p>
      
      <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 flex flex-col items-center justify-center text-center">
        {logoPreview ? (
          <img src={logoPreview} alt="Logo Corporativo" className="max-h-32 mb-4 object-contain" />
        ) : (
          <div className="w-24 h-24 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 mb-4">
            <ImageIcon size={32} />
          </div>
        )}
        
        <label className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors">
          {loading ? "Subiendo..." : logoPreview ? "Cambiar Logo" : "Subir Logo (PNG/JPG)"}
          <input type="file" className="hidden" accept="image/png, image/jpeg" onChange={handleUpload} disabled={loading} />
        </label>
      </div>
    </div>
  );
}

const CATALOG_LABELS = {
  marca: "Marcas", modelo: "Modelos", proveedor: "Proveedores",
  ubicacion: "Ubicaciones", categoria: "Categorías de Equipo",
  departamento: "Programas / Áreas", puesto: "Puestos / Posiciones",
  persona: "Personal Asignado", os: "Sistemas Operativos",
  ram: "Opciones de RAM", cpu: "Procesadores", cpu_gen: "Generaciones CPU",
  storage: "Almacenamiento", antivirus: "Antivirus",
  status: "Estados de Equipo", ownership: "Tipos de Adquisición",
  scope: "Tipo de Uso (Operativo/Educativo)",
  resolucion: "Resoluciones", capacidad_va: "Capacidad (VA/W)",
  pulgadas: "Tamaños de Pantalla", lumenes: "Lúmenes (Proyectores)",
  print_type: "Tipos de Impresión", camera_type: "Tipos de Cámara",
  health_status: "Estados de Salud",
};

const CATALOG_GROUPS = [
  { title: "Inventario", icon: "📦", types: ["categoria", "marca", "modelo", "proveedor", "ubicacion", "departamento"] },
  { title: "Personal", icon: "👥", types: ["persona", "puesto"] },
  { title: "Cómputo", icon: "💻", types: ["os", "ram", "cpu", "cpu_gen", "storage", "antivirus"] },
  { title: "CCTV / Video", icon: "📹", types: ["camera_type", "resolucion", "pulgadas", "lumenes"] },
  { title: "Energía / Impresión", icon: "⚡", types: ["capacidad_va", "print_type"] },
  { title: "Sistema", icon: "⚙️", types: ["status", "ownership", "scope", "health_status"] },
];

const LEGACY_CATALOGS = [
  { value: "users", label: "👤 Usuarios del Sistema" },
  { value: "employees", label: "🏢 Empleados (Legacy)" },
];

export default function Catalogs() {
  const authUser = JSON.parse(localStorage.getItem("itam_user") || "{}");
  const [catalogTypes, setCatalogTypes] = useState([]);
  const [selectedType, setSelectedType] = useState("");
  const [options, setOptions] = useState([]);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [editParent, setEditParent] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newParent, setNewParent] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(false);

  const [legacyCatalog, setLegacyCatalog] = useState("");
  const [legacyRows, setLegacyRows] = useState([]);
  const [legacyForm, setLegacyForm] = useState({});
  const [legacyEditId, setLegacyEditId] = useState(null);

  useEffect(() => {
    api.get("/catalogs/options/types").then(r => setCatalogTypes(r.data || [])).catch(() => {});
  }, []);

  const loadOptions = async (type) => {
    setSelectedType(type);
    setLegacyCatalog("");
    setLoading(true);
    try {
      const res = await api.get(`/catalogs/options/${type}`);
      setOptions(res.data || []);
    } catch { setOptions([]); }
    setLoading(false);
    setSearch("");
    setShowAdd(false);
    setEditingId(null);
  };

  const addOption = async () => {
    if (!newValue.trim()) return;
    try {
      await api.post(`/catalogs/options/${selectedType}`, { value: newValue.trim(), parent_value: newParent || null });
      setNewValue("");
      setNewParent("");
      setShowAdd(false);
      loadOptions(selectedType);
    } catch (err) {
      alert(err?.response?.data?.detail || "Error al crear opción");
    }
  };

  const saveEdit = async (id) => {
    if (!editValue.trim()) return;
    try {
      await api.put(`/catalogs/options/${selectedType}/${id}`, { value: editValue.trim(), parent_value: editParent || null, is_active: true });
      setEditingId(null);
      loadOptions(selectedType);
    } catch (err) {
      alert(err?.response?.data?.detail || "Error al actualizar");
    }
  };

  const deleteOption = async (id, val) => {
    if (!confirm(`¿Eliminar "${val}" del catálogo ${CATALOG_LABELS[selectedType] || selectedType}?`)) return;
    try {
      await api.delete(`/catalogs/options/${selectedType}/${id}`);
      loadOptions(selectedType);
    } catch (err) {
      alert(err?.response?.data?.detail || "Error al eliminar");
    }
  };

  const filtered = options.filter(o =>
    o.value?.toLowerCase().includes(search.toLowerCase()) ||
    (o.parent_value || "").toLowerCase().includes(search.toLowerCase())
  );

  const getCount = (type) => catalogTypes.find(c => c.catalog_type === type)?.total || 0;
  const hasParent = selectedType === "modelo";

  const LEGACY_FIELDS = {
    users: ["username", "password", "full_name", "email", "role", "position", "location", "can_create", "can_edit", "can_delete", "can_view", "mod_dashboard", "mod_assets", "mod_catalogs", "mod_budget", "mod_expenses", "mod_alerts", "mod_vault", "mod_maintenance"],
    employees: ["name", "position", "email", "location"],
  };
  const loadLegacy = async (name) => {
    setLegacyCatalog(name);
    setSelectedType("");
    try { const r = await api.get(`/catalogs/${name}`); setLegacyRows(r.data || []); } catch { setLegacyRows([]); }
    setLegacyEditId(null);
    setLegacyForm({});
  };
  const saveLegacy = async () => {
    try {
      let payload = { ...legacyForm };
      if (legacyCatalog === "users") {
        if (!payload.role) payload.role = "ANALISTA_TI";
        LEGACY_FIELDS.users.forEach(f => {
          if ((f.startsWith("can_") || f.startsWith("mod_")) && payload[f] === undefined) {
            payload[f] = true;
          }
        });
      }

      if (legacyEditId && legacyEditId !== "new") {
        await api.put(`/catalogs/${legacyCatalog}/${legacyEditId}`, payload);
      } else {
        await api.post(`/catalogs/${legacyCatalog}`, payload);
      }
      loadLegacy(legacyCatalog);
      setLegacyEditId(null); setLegacyForm({});
    } catch (err) { alert(err?.response?.data?.detail || "Error"); }
  };
  const deleteLegacy = async (id) => {
    if (!confirm("¿Eliminar este registro?")) return;
    try { await api.delete(`/catalogs/${legacyCatalog}/${id}`); loadLegacy(legacyCatalog); } catch (err) { alert(err?.response?.data?.detail || "Error"); }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="w-72 bg-white border-r border-slate-200 overflow-y-auto">
        <div className="p-5 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Database className="text-blue-600" size={20} /> Catálogos
          </h2>
          <p className="text-xs text-slate-400 mt-1">{catalogTypes.reduce((s, c) => s + c.total, 0)} opciones en {catalogTypes.length} catálogos</p>
        </div>

        {CATALOG_GROUPS.map(group => (
          <div key={group.title}>
            <div className="px-5 pt-4 pb-1 text-xs font-bold text-slate-400 uppercase tracking-wider">
              {group.icon} {group.title}
            </div>
            {group.types.map(type => (
              <button key={type} onClick={() => loadOptions(type)}
                className={`w-full text-left px-5 py-2.5 text-sm flex justify-between items-center transition-colors ${
                  selectedType === type ? "bg-blue-50 text-blue-700 font-semibold border-r-2 border-blue-600" : "text-slate-600 hover:bg-slate-50"
                }`}>
                <span className="truncate">{CATALOG_LABELS[type] || type}</span>
                <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">{getCount(type)}</span>
              </button>
            ))}
          </div>
        ))}

        <div className="px-5 pt-5 pb-1 text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
          <Settings size={12} /> Administración
        </div>
        <button onClick={() => { setSelectedType(""); setLegacyCatalog("logo"); setLegacyRows([]); }}
          className={`w-full text-left px-5 py-2.5 text-sm transition-colors ${
            legacyCatalog === "logo" ? "bg-blue-50 text-blue-700 font-semibold border-r-2 border-blue-600" : "text-slate-600 hover:bg-slate-50"
          }`}>
          🖼️ Logo Corporativo
        </button>
        {LEGACY_CATALOGS.filter(lc => lc.value !== "users" || authUser?.role === "ADMIN").map(lc => (
          <button key={lc.value} onClick={() => loadLegacy(lc.value)}
            className={`w-full text-left px-5 py-2.5 text-sm transition-colors ${
              legacyCatalog === lc.value ? "bg-blue-50 text-blue-700 font-semibold border-r-2 border-blue-600" : "text-slate-600 hover:bg-slate-50"
            }`}>
            {lc.label}
          </button>
        ))}
      </aside>

      <main className="flex-1 p-8">
        {!selectedType && !legacyCatalog ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400">
            <Database size={64} className="mb-4 opacity-30" />
            <p className="text-lg font-medium">Selecciona un catálogo del menú lateral</p>
            <p className="text-sm mt-1">Podrás agregar, editar y eliminar opciones</p>
          </div>
        ) : selectedType ? (
          <>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">{CATALOG_LABELS[selectedType] || selectedType}</h1>
                <p className="text-sm text-slate-500 mt-1">{filtered.length} opciones{search && " (filtradas)"}</p>
              </div>
              {authUser.can_create !== false && (
                <button onClick={() => { setShowAdd(!showAdd); setNewValue(""); setNewParent(""); }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    showAdd ? "bg-slate-200 text-slate-700" : "bg-blue-600 text-white hover:bg-blue-700 shadow-md"
                  }`}>
                  {showAdd ? <><X size={16} /> Cancelar</> : <><Plus size={16} /> Agregar</>}
                </button>
              )}
            </div>

            {showAdd && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-5 flex gap-3 items-end">
                <div className="flex-1">
                  <label className="text-xs font-semibold text-blue-700 mb-1 block">Nuevo valor</label>
                  <input className="border border-blue-300 rounded-lg p-2.5 w-full text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    value={newValue} onChange={e => setNewValue(e.target.value)} placeholder="Escribe el valor..."
                    onKeyDown={e => e.key === "Enter" && addOption()} autoFocus />
                </div>
                {hasParent && (
                  <div className="w-48">
                    <label className="text-xs font-semibold text-blue-700 mb-1 block">Marca (padre)</label>
                    <input className="border border-blue-300 rounded-lg p-2.5 w-full text-sm bg-white"
                      value={newParent} onChange={e => setNewParent(e.target.value)} placeholder="Marca..." />
                  </div>
                )}
                <button onClick={addOption} className="px-4 py-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-sm font-semibold flex items-center gap-1">
                  <Save size={16} /> Guardar
                </button>
              </div>
            )}

            <div className="relative mb-4">
              <input className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase w-10">#</th>
                    <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Valor</th>
                    {hasParent && <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">Marca</th>}
                    <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase w-8">Activo</th>
                    <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase w-32 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={hasParent ? 5 : 4} className="p-8 text-center text-slate-400">Cargando...</td></tr>
                  ) : filtered.length === 0 ? (
                    <tr><td colSpan={hasParent ? 5 : 4} className="p-8 text-center text-slate-400">Sin opciones</td></tr>
                  ) : filtered.map((opt, i) => (
                    <tr key={opt.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-2.5 text-xs text-slate-400">{i + 1}</td>
                      <td className="px-4 py-2.5">
                        {editingId === opt.id ? (
                          <input className="border border-blue-400 rounded-lg px-2 py-1.5 text-sm w-full focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            value={editValue} onChange={e => setEditValue(e.target.value)}
                            onKeyDown={e => e.key === "Enter" && saveEdit(opt.id)} autoFocus />
                        ) : (
                          <span className="font-medium text-slate-800">{opt.value}</span>
                        )}
                      </td>
                      {hasParent && (
                        <td className="px-4 py-2.5 text-xs text-slate-500">
                          {editingId === opt.id ? (
                            <input className="border border-blue-400 rounded-lg px-2 py-1.5 text-sm w-full"
                              value={editParent} onChange={e => setEditParent(e.target.value)} />
                          ) : opt.parent_value || "—"}
                        </td>
                      )}
                      <td className="px-4 py-2.5">
                        <span className={`w-2.5 h-2.5 rounded-full inline-block ${opt.is_active ? "bg-emerald-500" : "bg-slate-300"}`} />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex gap-1 justify-end">
                          {editingId === opt.id ? (
                            <>
                              <button onClick={() => saveEdit(opt.id)} className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-700"><Save size={14} /></button>
                              <button onClick={() => setEditingId(null)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"><X size={14} /></button>
                            </>
                          ) : (
                            <>
                              {authUser.can_edit !== false && (
                                <button onClick={() => { setEditingId(opt.id); setEditValue(opt.value); setEditParent(opt.parent_value || ""); }}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"><Pencil size={14} /></button>
                              )}
                              {authUser.can_delete !== false && (
                                <button onClick={() => deleteOption(opt.id, opt.value)}
                                  className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"><Trash2 size={14} /></button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : legacyCatalog ? (
          <div>
            <h1 className="text-2xl font-bold text-slate-900 mb-4">{LEGACY_CATALOGS.find(c => c.value === legacyCatalog)?.label}</h1>

            {legacyEditId && (
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-5">
                <h3 className="text-sm font-bold text-slate-700 mb-3">{legacyEditId === "new" ? "Agregar nuevo" : "Editar"}</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {(LEGACY_FIELDS[legacyCatalog] || []).map(field => (
                    <div key={field}>
                      <label className="text-xs text-slate-500 mb-1 block">{field}</label>
                      {field.startsWith("can_") || field.startsWith("mod_") ? (
                        <select className="border rounded-lg p-2 w-full text-sm" value={legacyForm[field] ?? true}
                          onChange={e => setLegacyForm({ ...legacyForm, [field]: e.target.value === "true" })}>
                          <option value="true">Sí</option><option value="false">No</option>
                        </select>
                      ) : field === "role" ? (
                        <select className="border rounded-lg p-2 w-full text-sm" value={legacyForm[field] || "ANALISTA_TI"}
                          onChange={e => setLegacyForm({ ...legacyForm, [field]: e.target.value })}>
                          <option value="ADMIN">ADMIN</option><option value="ANALISTA_TI">ANALISTA_TI</option><option value="DIRECTOR">DIRECTOR</option>
                        </select>
                      ) : (
                        <input className="border rounded-lg p-2 w-full text-sm" value={legacyForm[field] || ""}
                          onChange={e => setLegacyForm({ ...legacyForm, [field]: e.target.value })}
                          type={field === "password" ? "password" : "text"} />
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 mt-3">
                  <button onClick={saveLegacy} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">Guardar</button>
                  <button onClick={() => { setLegacyEditId(null); setLegacyForm({}); }} className="px-4 py-2 bg-slate-200 rounded-lg text-sm">Cancelar</button>
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 text-xs font-semibold text-slate-500">ID</th>
                    {(LEGACY_FIELDS[legacyCatalog] || []).slice(0, 6).map(f => (
                      <th key={f} className="px-3 py-2 text-xs font-semibold text-slate-500 uppercase">{f}</th>
                    ))}
                    <th className="px-3 py-2 text-xs font-semibold text-slate-500 text-right">
                        {legacyCatalog === "users" ? (
                            <button onClick={() => { setLegacyEditId("new"); setLegacyForm({ role: "ANALISTA_TI", is_active: true }); }}
                                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors">
                                + Nuevo
                            </button>
                        ) : "Acciones"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {legacyRows.map(row => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 text-xs text-slate-400">{row.id}</td>
                      {(LEGACY_FIELDS[legacyCatalog] || []).slice(0, 6).map(f => (
                        <td key={f} className="px-3 py-2 text-xs text-slate-600 max-w-[150px] truncate">
                          {typeof row[f] === "boolean" ? (row[f] ? "✅" : "❌") : (row[f] ?? "—")}
                        </td>
                      ))}
                      <td className="px-3 py-2 text-right">
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => { setLegacyEditId(row.id); setLegacyForm(row); }}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200"><Pencil size={13} /></button>
                          <button onClick={() => deleteLegacy(row.id)}
                            className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-600"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      {/* Logo Component inside main content */}
      {legacyCatalog === "logo" && (
        <LogoUploadComponent />
      )}
      </main>
    </div>
  );
}
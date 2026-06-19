import { useEffect, useState } from "react";
import api from "../services/api";
import QRGenerator from "./maintenance/QRGenerator";

const initialForm = {
  asset_tag: "", asset_name: "", serial_number: "",
  categoria: "", ubicacion: "", marca: "", modelo: "", proveedor: "", departamento: "",
  purchase_date: "", purchase_cost: "", status: "ACTIVO", scope_type: "OPERATIVO",
  assigned_to: "", assigned_position: "", program: "",
  os_name: "", ram: "", cpu: "", cpu_generation: "",
  storage_1: "", storage_2: "",
  ip_address: "", mac_lan: "", mac_wifi: "",
  antivirus: "", anydesk_id: "", anydesk_password: "",
  license_os: "", license_office: "",
  ownership_type: "COMPRADO", hostname: "", cost_link: "",
  notes: "", extra: {},
};

function Field({ label, children, required = false }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label} {required && <span className="text-red-600">*</span>}
      </label>
      {children}
    </div>
  );
}

const IC = "border border-slate-300 rounded-lg p-2 w-full text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500";

const SH = ({ title, emoji, children }) => (
  <section>
    <h3 className="text-base font-semibold text-slate-800 mb-3 flex items-center gap-2">
      <span className="w-7 h-7 rounded-full bg-slate-800 text-white text-xs flex items-center justify-center">{emoji}</span>
      {title}
    </h3>
    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">{children}</div>
  </section>
);

/** Combobox-like select with "add new" option */
function CatalogSelect({ catalogType, value, onChange, placeholder, parentFilter }) {
  const [opts, setOpts] = useState([]);
  useEffect(() => {
    api.get(`/catalogs/options/${catalogType}`).then(r => {
      let items = (r.data || []).filter(o => o.is_active);
      if (parentFilter) items = items.filter(o => o.parent_value === parentFilter);
      setOpts(items);
    }).catch(() => {});
  }, [catalogType, parentFilter]);

  const allValues = [...new Set([...opts.map(o => o.value), ...(value && !opts.find(o => o.value === value) ? [value] : [])])].sort();

  return (
    <select className={IC} value={value || ""} onChange={e => onChange(e.target.value)}>
      <option value="">{placeholder || "Selecciona..."}</option>
      {allValues.map(v => <option key={v} value={v}>{v}</option>)}
    </select>
  );
}

export default function AssetModal({ open, onClose, onSaved, editingAsset = null }) {
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [health, setHealth] = useState(null);
  const [manualHealth, setManualHealth] = useState("");
  const [activeTab, setActiveTab] = useState("datos");
  const [assetCredentials, setAssetCredentials] = useState([]);
  const user = JSON.parse(localStorage.getItem("itam_user") || "{}");
  const canViewVault = user?.mod_vault === true;

  useEffect(() => {
    if (editingAsset) {
      const e = editingAsset;
      setForm({
        ...initialForm,
        asset_tag: e.asset_tag || "", asset_name: e.asset_name || e.hostname || "",
        serial_number: e.serial_number || "", categoria: e.categoria || "",
        ubicacion: e.ubicacion || "", marca: e.marca || "", modelo: e.modelo || "",
        proveedor: e.proveedor || "", departamento: e.departamento || e.program || "",
        purchase_date: e.purchase_date || "", purchase_cost: e.purchase_cost ?? "",
        status: e.status || "ACTIVO", scope_type: e.scope_type || "OPERATIVO",
        assigned_to: e.assigned_to || "", assigned_position: e.assigned_position || "",
        program: e.program || "", os_name: e.os_name || "",
        ram: e.ram || "", cpu: e.cpu || "", cpu_generation: e.cpu_generation || "",
        storage_1: e.storage_1 || "", storage_2: e.storage_2 || "",
        ip_address: e.ip_address || "", mac_lan: e.mac_lan || "", mac_wifi: e.mac_wifi || "",
        antivirus: e.antivirus || "", anydesk_id: e.anydesk_id || "",
        anydesk_password: e.anydesk_password || "", license_os: e.license_os || "",
        license_office: e.license_office || "",
        ownership_type: e.ownership_type || "COMPRADO", hostname: e.hostname || "",
        cost_link: e.cost_link || "", notes: e.notes || "",
        extra: typeof e.extra === "string" ? JSON.parse(e.extra) : e.extra || {},
      });
      setHealth(e.health_score != null ? { score: e.health_score, status: e.health_status, age: e.age_years, rec: e.recommendation } : null);
      setManualHealth("");
      setActiveTab("datos");
      if (canViewVault && e.id) {
        api.get(`/vault/credentials/by-asset/${e.id}`).then(r => setAssetCredentials(r.data || [])).catch(() => {});
      }
    } else {
      setForm(initialForm);
      setHealth(null);
      setManualHealth("");
      setAssetCredentials([]);
      setActiveTab("datos");
    }
  }, [editingAsset, open]);

  const h = (field, value) => setForm(prev => ({ ...prev, [field]: value }));
  const hx = (field, value) => setForm(prev => ({ ...prev, extra: { ...prev.extra, [field]: value } }));

  const cat = (form.categoria || "").toUpperCase();
  const showPC = ["LAPTOP","DESKTOP","AIO","TABLET","SERVIDOR"].some(k => cat.includes(k));
  const showPrint = cat.includes("IMPRESORA") || cat.includes("MULTIFUNCIONAL") || cat.includes("ESCANER");
  const showCCTV = ["CAMARA","DVR","NVR","PTZ","BALA","DOMO"].some(k => cat.includes(k));
  const showNet = ["ACCESS","SWITCH","FIREWALL","ROUTER","CONTROLADORA"].some(k => cat.includes(k));
  const showScreen = ["PANTALLA","PROYECTOR","MONITOR"].some(k => cat.includes(k));
  const showPower = ["NO-BREAK","UPS","REGULADOR","FUENTE"].some(k => cat.includes(k));

  const getUsefulLife = (catName) => {
    const c = (catName || "").toUpperCase();
    if (c.includes("SERVIDOR")) return 8;
    if (c.includes("SWITCH") || c.includes("PANTALLA") || c.includes("PROYECTOR")) return 7;
    if (c.includes("DESKTOP") || c.includes("CCTV") || c.includes("FIREWALL")) return 6;
    if (c.includes("TABLET")) return 4;
    return 5;
  };

  const getDynamicHealth = () => {
    if (!form.purchase_date) return health;
    const d = new Date(form.purchase_date);
    if (isNaN(d.getTime())) return health;

    const ageDays = (new Date() - d) / (1000 * 60 * 60 * 24);
    const ageYears = Math.max(0, ageDays / 365.25);
    const usefulLife = getUsefulLife(form.categoria);
    
    const usedRatio = ageYears / usefulLife;
    const remainingRatio = Math.max(0, 1 - usedRatio);
    const healthScore = Math.round(Math.max(0, Math.min(100, remainingRatio * 100)));

    let status = "SALUDABLE";
    let rec = "El equipo está dentro de su vida útil esperada.";

    if (usedRatio >= 1) {
      status = "CRITICO";
      rec = "El equipo ya superó su vida útil. Reemplazo urgente.";
    } else if (usedRatio >= 0.8) {
      status = "PLAN_REEMPLAZO";
      rec = "El equipo está cerca del fin de vida. Planear reemplazo.";
    } else if (usedRatio >= 0.6) {
      status = "OBSERVACION";
      rec = "El equipo aún opera, pero debe monitorearse.";
    }

    return {
      score: healthScore,
      status: status,
      age: Math.floor(ageYears),
      rec: rec
    };
  };

  const displayHealth = getDynamicHealth() || health;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form,
        purchase_date: form.purchase_date || null,
        purchase_cost: form.purchase_cost === "" ? null : Number(String(form.purchase_cost).replace(",", ".")),
        manual_health_status: health ? undefined : null,
      };
      if (editingAsset?.id) await api.put(`/assets/${editingAsset.id}`, payload);
      else await api.post("/assets/", payload);
      onSaved(); onClose();
    } catch (err) {
      alert(`Error: ${err?.response?.data?.detail ? JSON.stringify(err.response.data.detail) : "Revisa la consola."}`);
    } finally { setSaving(false); }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50 rounded-t-2xl sticky top-0 z-10">
          <div className="flex gap-4 items-center">
            {editingAsset && (
              <div className="w-16 h-16 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm flex items-center justify-center">
                <QRGenerator equipoId={editingAsset.id} assetTag={editingAsset.asset_tag} />
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold text-slate-800">{editingAsset ? "Editar Activo" : "Nuevo Activo"}</h2>
              <p className="text-sm text-gray-500">{editingAsset ? `${editingAsset.asset_tag} — ${editingAsset.categoria}` : "Completa los datos"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editingAsset && (
              <>
                <button type="button" onClick={() => setActiveTab("datos")}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${activeTab==="datos"?"bg-blue-600 text-white":"bg-slate-200 text-slate-700 hover:bg-slate-300"}`}>
                  📋 Datos
                </button>
                <button type="button" onClick={() => setActiveTab("credenciales")}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${activeTab==="credenciales"?"bg-indigo-600 text-white":"bg-slate-200 text-slate-700 hover:bg-slate-300"}`}>
                  🔐 Credenciales
                  {assetCredentials.length > 0 && <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${activeTab==="credenciales"?"bg-white/20":"bg-indigo-100 text-indigo-700"}`}>{assetCredentials.length}</span>}
                </button>
                <button type="button" onClick={() => window.location.href = "/maintenance"}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 bg-slate-200 text-slate-700 hover:bg-slate-300`}>
                  🔧 Mantenimiento
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-sm font-medium">✕ Cerrar</button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-7">
          {/* Credentials Tab (non-form view) */}
          {activeTab === "credenciales" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-slate-800">🔐 Credenciales del Equipo</h3>
                <a href="/vault" target="_blank"
                  className="text-xs text-indigo-600 hover:text-indigo-800 px-3 py-1.5 bg-indigo-50 rounded-lg border border-indigo-200 font-medium">
                  Gestionar en Bóveda →
                </a>
              </div>
              {assetCredentials.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <p className="text-3xl mb-2">🔑</p>
                  <p className="font-medium">Sin credenciales vinculadas</p>
                  <p className="text-sm text-slate-400 mt-1">Ve al módulo de Contraseñas para vincular credenciales a este equipo.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {assetCredentials.map(c => {
                    const TIPO_ICONS = { web:"🌐", servidor:"🖥️", red:"🔌", dispositivo:"📱", api:"⚡", ssh:"💻", certificado:"📜", licencia:"🔑", otro:"🔐" };
                    const isExpired = c.fecha_expiracion && new Date(c.fecha_expiracion) < new Date();
                    const isSoonExp = !isExpired && c.fecha_expiracion && new Date(c.fecha_expiracion) < new Date(Date.now() + 30*86400000);
                    return (
                      <div key={c.id} className="flex items-center gap-4 px-4 py-3 bg-white hover:bg-slate-50 transition-colors">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-base flex-shrink-0">
                          {TIPO_ICONS[c.tipo_credencial] || "🔐"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-slate-800 text-sm">{c.nombre}</p>
                            {c.favorito && <span className="text-amber-400 text-xs">⭐</span>}
                            {isExpired && <span className="text-[9px] font-bold text-red-500 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full">VENCIDA</span>}
                            {isSoonExp && <span className="text-[9px] font-bold text-orange-500 bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded-full">POR VENCER</span>}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                            {c.usuario && <span>👤 {c.usuario}</span>}
                            {c.url && <span>· {c.url}</span>}
                            <span className="text-slate-300">·</span>
                            <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-500">{c.tipo_credencial}</span>
                            <span className="text-indigo-400">{c.vault_nombre}</span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-400">{c.mi_permiso}</span>
                          </div>
                        </div>
                        {c.tiene_password && (
                          <span className="text-xs text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg font-medium">
                            🔒 Cifrada
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {/* Normal form content hidden when in credentials tab */}
          <div className={activeTab === "credenciales" ? "hidden" : ""}>
          {/* 1. Clasificación */}
          <SH title="Clasificación" emoji="1">
            <Field label="Categoría" required><CatalogSelect catalogType="categoria" value={form.categoria} onChange={v=>h("categoria",v)} placeholder="Categoría..." /></Field>
            <Field label="Tipo de uso"><CatalogSelect catalogType="scope" value={form.scope_type} onChange={v=>h("scope_type",v)} /></Field>
            <Field label="Estado"><CatalogSelect catalogType="status" value={form.status} onChange={v=>h("status",v)} /></Field>
            <Field label="Tipo adquisición"><CatalogSelect catalogType="ownership" value={form.ownership_type} onChange={v=>h("ownership_type",v)} /></Field>
          </SH>

          {/* 2. Datos generales */}
          <SH title="Datos Generales" emoji="2">
            <Field label="Asset Tag"><input className={IC + " bg-slate-100 text-slate-500 cursor-not-allowed"} value={form.asset_tag || "Auto-generado al guardar"} disabled /></Field>
            <Field label="Nombre equipo"><input className={IC} value={form.asset_name} onChange={e=>h("asset_name",e.target.value)} /></Field>
            <Field label="No. Serie" required><input className={IC} value={form.serial_number} onChange={e=>h("serial_number",e.target.value)} required /></Field>
            <Field label="Hostname"><input className={IC} value={form.hostname} onChange={e=>h("hostname",e.target.value)} /></Field>
            <Field label="Marca"><CatalogSelect catalogType="marca" value={form.marca} onChange={v=>h("marca",v)} /></Field>
            <Field label="Modelo"><CatalogSelect catalogType="modelo" value={form.modelo} onChange={v=>h("modelo",v)} parentFilter={form.marca || undefined} /></Field>
            <Field label="Proveedor"><CatalogSelect catalogType="proveedor" value={form.proveedor} onChange={v=>h("proveedor",v)} /></Field>
            <Field label="Fecha adquisición"><input className={IC} type="date" value={form.purchase_date} onChange={e=>h("purchase_date",e.target.value)} /></Field>
            <Field label="Costo ($)"><input className={IC} value={form.purchase_cost} onChange={e=>h("purchase_cost",e.target.value)} /></Field>
            <Field label="Enlace factura"><input className={IC} value={form.cost_link} onChange={e=>h("cost_link",e.target.value)} /></Field>
          </SH>

          {/* 3. Ubicación y asignación */}
          <SH title="Ubicación y Asignación" emoji="3">
            <Field label="Ubicación (Oficina/CDC)"><CatalogSelect catalogType="ubicacion" value={form.ubicacion} onChange={v=>h("ubicacion",v)} /></Field>
            <Field label="Programa / Área"><CatalogSelect catalogType="departamento" value={form.departamento} onChange={v=>h("departamento",v)} /></Field>
            <Field label="Asignado a"><CatalogSelect catalogType="persona" value={form.assigned_to} onChange={v=>h("assigned_to",v)} /></Field>
            <Field label="Puesto / Posición"><CatalogSelect catalogType="puesto" value={form.assigned_position} onChange={v=>h("assigned_position",v)} /></Field>
          </SH>

          {/* 4. Cómputo */}
          {showPC && (
            <SH title="Especificaciones de Cómputo" emoji="💻">
              <Field label="Sistema operativo"><CatalogSelect catalogType="os" value={form.os_name} onChange={v=>h("os_name",v)} /></Field>
              <Field label="RAM"><CatalogSelect catalogType="ram" value={form.ram} onChange={v=>h("ram",v)} /></Field>
              <Field label="Procesador"><CatalogSelect catalogType="cpu" value={form.cpu} onChange={v=>h("cpu",v)} /></Field>
              <Field label="Generación CPU"><CatalogSelect catalogType="cpu_gen" value={form.cpu_generation} onChange={v=>h("cpu_generation",v)} /></Field>
              <Field label="Almacenamiento 1"><CatalogSelect catalogType="storage" value={form.storage_1} onChange={v=>h("storage_1",v)} /></Field>
              <Field label="Almacenamiento 2"><CatalogSelect catalogType="storage" value={form.storage_2} onChange={v=>h("storage_2",v)} /></Field>
              <Field label="IP"><input className={IC} value={form.ip_address} onChange={e=>h("ip_address",e.target.value)} /></Field>
              <Field label="MAC LAN"><input className={IC} value={form.mac_lan} onChange={e=>h("mac_lan",e.target.value)} /></Field>
              <Field label="MAC WiFi"><input className={IC} value={form.mac_wifi} onChange={e=>h("mac_wifi",e.target.value)} /></Field>
              <Field label="Antivirus"><CatalogSelect catalogType="antivirus" value={form.antivirus} onChange={v=>h("antivirus",v)} /></Field>
              <Field label="AnyDesk ID"><input className={IC} value={form.anydesk_id} onChange={e=>h("anydesk_id",e.target.value)} /></Field>
              <Field label="Contraseña AnyDesk"><input className={IC} value={form.anydesk_password} onChange={e=>h("anydesk_password",e.target.value)} /></Field>
              <Field label="Licencia SO"><input className={IC} value={form.license_os} onChange={e=>h("license_os",e.target.value)} /></Field>
              <Field label="Licencia Office"><input className={IC} value={form.license_office} onChange={e=>h("license_office",e.target.value)} /></Field>
              <Field label="Puerto Patch Panel"><input className={IC} value={form.extra?.patch_panel_port||""} onChange={e=>hx("patch_panel_port",e.target.value)} /></Field>
              <Field label="Puerto Switch"><input className={IC} value={form.extra?.switch_port||""} onChange={e=>hx("switch_port",e.target.value)} /></Field>
            </SH>
          )}

          {/* Red */}
          {showNet && (
            <SH title="Especificaciones de Red" emoji="🌐">
              <Field label="IP"><input className={IC} value={form.ip_address} onChange={e=>h("ip_address",e.target.value)} /></Field>
              <Field label="MAC"><input className={IC} value={form.mac_lan} onChange={e=>h("mac_lan",e.target.value)} /></Field>
              <Field label="Puertos"><input className={IC} value={form.extra?.puertos||""} onChange={e=>hx("puertos",e.target.value)} /></Field>
              <Field label="Equipo conectado"><input className={IC} value={form.extra?.equipo_conectado||""} onChange={e=>hx("equipo_conectado",e.target.value)} /></Field>
            </SH>
          )}

          {/* Impresoras */}
          {showPrint && (
            <SH title="Impresión" emoji="🖨">
              <Field label="Modelo tóner/tinta"><input className={IC} value={form.extra?.toner_model||""} onChange={e=>hx("toner_model",e.target.value)} /></Field>
              <Field label="Tipo impresión"><CatalogSelect catalogType="print_type" value={form.extra?.print_type||""} onChange={v=>hx("print_type",v)} /></Field>
              <Field label="IP"><input className={IC} value={form.ip_address} onChange={e=>h("ip_address",e.target.value)} /></Field>
              <Field label="MAC"><input className={IC} value={form.mac_lan} onChange={e=>h("mac_lan",e.target.value)} /></Field>
            </SH>
          )}

          {/* CCTV */}
          {showCCTV && (
            <SH title="CCTV" emoji="📹">
              <Field label="Tipo cámara"><CatalogSelect catalogType="camera_type" value={form.extra?.camera_type||""} onChange={v=>hx("camera_type",v)} /></Field>
              <Field label="Resolución"><CatalogSelect catalogType="resolucion" value={form.extra?.resolution||""} onChange={v=>hx("resolution",v)} /></Field>
              <Field label="Posición exacta"><input className={IC} value={form.extra?.camera_position||""} onChange={e=>hx("camera_position",e.target.value)} placeholder="Ej. Entrada Principal" /></Field>
              <Field label="DVR / NVR Conectado"><input className={IC} value={form.extra?.dvr_connected||""} onChange={e=>hx("dvr_connected",e.target.value)} placeholder="Modelo o Nombre del DVR" /></Field>
              <Field label="Canal / Puerto"><input className={IC} value={form.extra?.dvr_channel||""} onChange={e=>hx("dvr_channel",e.target.value)} placeholder="Ej. Canal 3" /></Field>
              <Field label="IP"><input className={IC} value={form.ip_address} onChange={e=>h("ip_address",e.target.value)} /></Field>
              <Field label="MAC"><input className={IC} value={form.mac_lan} onChange={e=>h("mac_lan",e.target.value)} /></Field>
            </SH>
          )}

          {/* Pantallas / Proyectores */}
          {showScreen && (
            <SH title="Display / Video" emoji="🖥">
              <Field label="Pulgadas"><CatalogSelect catalogType="pulgadas" value={form.extra?.size_inches||""} onChange={v=>hx("size_inches",v)} /></Field>
              <Field label="Resolución"><CatalogSelect catalogType="resolucion" value={form.extra?.resolution||""} onChange={v=>hx("resolution",v)} /></Field>
              <Field label="Lúmenes"><CatalogSelect catalogType="lumenes" value={form.extra?.lumens||""} onChange={v=>hx("lumens",v)} /></Field>
            </SH>
          )}

          {/* Energía */}
          {showPower && (
            <SH title="Equipo Eléctrico" emoji="⚡">
              <Field label="Capacidad (VA/W)"><CatalogSelect catalogType="capacidad_va" value={form.extra?.capacity||""} onChange={v=>hx("capacity",v)} /></Field>
              <Field label="Equipo conectado"><input className={IC} value={form.extra?.equipo_conectado||""} onChange={e=>hx("equipo_conectado",e.target.value)} /></Field>
            </SH>
          )}

          {/* Health */}
          {editingAsset && (
            <section>
              <h3 className="text-base font-semibold text-slate-800 mb-3 flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center">❤</span>
                Estado de Salud del Equipo
              </h3>
              {displayHealth ? (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <p className="text-xs text-slate-500 mb-1">Puntaje</p>
                    <p className={`text-3xl font-bold ${displayHealth.score >= 80 ? "text-emerald-600" : displayHealth.score >= 50 ? "text-amber-600" : "text-red-600"}`}>
                      {displayHealth.score}%
                    </p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <p className="text-xs text-slate-500 mb-1">Estado</p>
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                      displayHealth.status === "SALUDABLE" ? "bg-emerald-100 text-emerald-700" :
                      displayHealth.status === "ATENCION_PRONTO" ? "bg-amber-100 text-amber-700" :
                      displayHealth.status === "CRITICO" ? "bg-red-100 text-red-700" :
                      displayHealth.status === "PLAN_REEMPLAZO" ? "bg-purple-100 text-purple-700" :
                      "bg-slate-100 text-slate-600"
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${
                        displayHealth.status === "SALUDABLE" ? "bg-emerald-500" :
                        displayHealth.status === "ATENCION_PRONTO" ? "bg-amber-500" :
                        displayHealth.status === "CRITICO" ? "bg-red-500" :
                        "bg-purple-500"
                      }`} />
                      {displayHealth.status?.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <p className="text-xs text-slate-500 mb-1">Antigüedad</p>
                    <p className="text-lg font-bold text-slate-800">{displayHealth.age != null ? `${displayHealth.age} años` : "—"}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <p className="text-xs text-slate-500 mb-1">Recomendación</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{displayHealth.rec || "Sin recomendaciones"}</p>
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 col-span-1 md:col-span-4 mt-2">
                    <p className="text-xs text-slate-500 mb-1 font-semibold">Sobrescribir Estado Manualmente</p>
                    <select className={IC} value={manualHealth} onChange={e => setManualHealth(e.target.value)}>
                      <option value="">(Usar estado automático)</option>
                      <option value="SALUDABLE">Saludable</option>
                      <option value="ATENCION_PRONTO">Atención Pronto</option>
                      <option value="CRITICO">Crítico</option>
                      <option value="PLAN_REEMPLAZO">Plan de Reemplazo</option>
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1">Si seleccionas una opción, reemplazará el cálculo automático de salud.</p>
                  </div>
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-700">
                  ⚠ Sin datos de salud. 
                  <div className="mt-3">
                    <p className="text-xs text-amber-800 mb-1 font-semibold">Establecer Estado Manualmente</p>
                    <select className={IC} value={manualHealth} onChange={e => setManualHealth(e.target.value)}>
                      <option value="">(No establecer)</option>
                      <option value="SALUDABLE">Saludable</option>
                      <option value="ATENCION_PRONTO">Atención Pronto</option>
                      <option value="CRITICO">Crítico</option>
                      <option value="PLAN_REEMPLAZO">Plan de Reemplazo</option>
                    </select>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Notas */}
          <section>
            <h3 className="text-base font-semibold text-slate-800 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-slate-800 text-white text-xs flex items-center justify-center">📝</span>
              Notas
            </h3>
            <textarea className={`${IC} min-h-[80px]`} value={form.notes} onChange={e=>h("notes",e.target.value)} />
          </section>

          <div className="flex justify-end gap-3 border-t pt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 font-medium text-sm">Cancelar</button>
            <button type="submit" disabled={saving} className="px-6 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 font-medium text-sm">
              {saving ? "Guardando..." : editingAsset ? "Guardar cambios" : "Crear activo"}
            </button>
          </div>
          </div>{/* end datos tab wrapper */}
        </form>
      </div>
    </div>
  );
}
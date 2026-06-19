import { useEffect, useState, useRef } from "react";
import api from "../services/api";
import AssetModal from "../components/AssetModal";

const STATUS_OPTIONS = ["ACTIVO", "INACTIVO", "DAÑADO", "EN BODEGA", "EN TRANSITO", "BAJA", "SIN ASIGNAR"];

const STATUS_BADGE = {
  ACTIVO: "bg-emerald-100 text-emerald-700", INACTIVO: "bg-slate-100 text-slate-600",
  DAÑADO: "bg-red-100 text-red-700", BAJA: "bg-gray-200 text-gray-500",
  "EN BODEGA": "bg-amber-100 text-amber-700", "EN TRANSITO": "bg-blue-100 text-blue-700",
  default: "bg-yellow-100 text-yellow-700",
};
const HEALTH_COLOR = {
  SALUDABLE: "text-emerald-600", ATENCION_PRONTO: "text-amber-600", CRITICO: "text-red-600",
  PLAN_REEMPLAZO: "text-orange-600", DADO_DE_BAJA: "text-gray-500",
};
const SCOPE_BADGE = {
  OPERATIVO: { bg: "bg-red-50 border-red-200", text: "text-red-700", dot: "bg-red-500", label: "Operativo" },
  EDUCATIVO: { bg: "bg-blue-50 border-blue-200", text: "text-blue-700", dot: "bg-blue-500", label: "Educativo" },
};

/* ── Multi-select dropdown component ── */
function MultiSelect({ label, options, selected, onChange, renderLabel, valueKey }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const getVal = (opt) => typeof opt === "string" ? opt : (valueKey ? opt[valueKey] : opt.value || opt.name || JSON.stringify(opt));

  const toggle = (val) => {
    const next = selected.includes(val) ? selected.filter(v => v !== val) : [...selected, val];
    onChange(next);
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen(!open)}
        className={`p-2 border rounded-lg text-sm min-w-[160px] text-left flex items-center justify-between gap-1 transition-all ${
          selected.length > 0 ? "border-blue-400 bg-blue-50 text-blue-700 font-medium" : "border-slate-300 bg-slate-50 text-slate-600"
        }`}>
        <span className="truncate">
          {selected.length === 0 ? label : `${label} (${selected.length})`}
        </span>
        <svg className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-64 max-h-64 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl">
          {selected.length > 0 && (
            <button onClick={() => onChange([])}
              className="w-full text-left px-3 py-2 text-xs text-red-500 hover:bg-red-50 border-b font-medium">
              ✕ Limpiar selección
            </button>
          )}
          {options.map(opt => {
            const val = getVal(opt);
            const lbl = renderLabel ? renderLabel(opt) : val;
            const checked = selected.includes(val);
            return (
              <label key={val} className={`flex items-center gap-2 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50 ${checked ? "bg-blue-50 font-medium" : ""}`}>
                <input type="checkbox" checked={checked} onChange={() => toggle(val)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                <span className="truncate">{lbl}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Assets() {
  const [assets, setAssets] = useState([]);
  const [search, setSearch] = useState("");
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(50);
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [categorias, setCategorias] = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);

  // Multi-select filters: arrays instead of single strings
  const [selStatus, setSelStatus] = useState([]);
  const [selCategory, setSelCategory] = useState([]);
  const [selLocation, setSelLocation] = useState([]);
  const [scopeType, setScopeType] = useState("");

  const authUser = JSON.parse(localStorage.getItem("itam_user") || "{}");
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const skip = (page - 1) * limit;

  useEffect(() => {
    api.get("/catalogs/asset-categorias").then((res) => setCategorias(res.data || [])).catch(() => {});
    api.get("/catalogs/asset-ubicaciones").then((res) => setUbicaciones(res.data || [])).catch(() => {});
  }, []);

  const loadAssets = () => {
    const queryParams = new URLSearchParams({ skip, limit });
    if (search) queryParams.append("search", search);
    if (selStatus.length) queryParams.append("status", selStatus.join(","));
    if (selCategory.length) queryParams.append("category", selCategory.join(","));
    if (selLocation.length) queryParams.append("location", selLocation.join(","));
    if (scopeType) queryParams.append("scope_type", scopeType);

    api.get(`/assets/?${queryParams.toString()}`)
      .then((res) => { setAssets(res.data?.data || []); setTotal(res.data?.total || 0); })
      .catch((err) => { console.error("Error cargando activos:", err); setAssets([]); setTotal(0); });
  };

  useEffect(() => { loadAssets(); }, [search, page, limit, selStatus, selCategory, selLocation, scopeType]);

  const openNew = () => { setEditingAsset(null); setModalOpen(true); };
  const openEdit = async (asset) => {
    try { const res = await api.get(`/assets/${asset.id}`); setEditingAsset(res.data); setModalOpen(true); }
    catch { alert("No se pudo cargar el detalle del activo."); }
  };
  const handleDelete = async (asset) => {
    if (!confirm(`¿Eliminar el activo "${asset.asset_name || asset.serial_number}"?`)) return;
    try { await api.delete(`/assets/${asset.id}`); loadAssets(); }
    catch (err) { alert(err?.response?.data?.detail || "No se pudo eliminar el activo."); }
  };

  const clearFilters = () => {
    setPage(1); setSearch(""); setSelStatus([]); setSelCategory([]); setSelLocation([]); setScopeType("");
  };

  const hasActiveFilters = search || selStatus.length || selCategory.length || selLocation.length || scopeType;

  return (
    <div className="p-6 md:p-8 min-h-screen bg-slate-50">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventario de Equipos</h1>
          <p className="text-slate-500 text-sm mt-1">
            {total.toLocaleString()} equipos
            {hasActiveFilters && <span className="ml-2 text-blue-600 font-medium">(filtrado)</span>}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {authUser.can_create && (
            <button onClick={openNew}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-medium text-sm transition-colors">
              + Nuevo Equipo
            </button>
          )}
        </div>
      </div>

      {/* ── Scope Toggle ── */}
      <div className="flex gap-3 mb-4">
        <button onClick={() => { setPage(1); setScopeType(""); }}
          className={`px-4 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all ${!scopeType ? "bg-slate-800 text-white border-slate-800 shadow-md" : "bg-white text-slate-500 border-slate-200 hover:border-slate-400"}`}>
          Todos
        </button>
        <button onClick={() => { setPage(1); setScopeType(scopeType === "OPERATIVO" ? "" : "OPERATIVO"); }}
          className={`px-4 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all flex items-center gap-2 ${scopeType === "OPERATIVO" ? "bg-red-600 text-white border-red-600 shadow-md shadow-red-200" : "bg-white text-red-600 border-red-200 hover:border-red-400"}`}>
          <span className={`w-2.5 h-2.5 rounded-full ${scopeType === "OPERATIVO" ? "bg-white" : "bg-red-500"}`} />
          Operativo
        </button>
        <button onClick={() => { setPage(1); setScopeType(scopeType === "EDUCATIVO" ? "" : "EDUCATIVO"); }}
          className={`px-4 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all flex items-center gap-2 ${scopeType === "EDUCATIVO" ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-200" : "bg-white text-blue-600 border-blue-200 hover:border-blue-400"}`}>
          <span className={`w-2.5 h-2.5 rounded-full ${scopeType === "EDUCATIVO" ? "bg-white" : "bg-blue-500"}`} />
          Educativo
        </button>
      </div>

      {/* ── Filter Bar with Multi-Select ── */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 mb-6 flex flex-wrap gap-3 items-center">
        <input type="text" placeholder="🔍 Buscar: serie, nombre, asignado, marca..."
          className="flex-1 min-w-[220px] p-2 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />

        <MultiSelect label="Ubicaciones" options={ubicaciones} valueKey="ubicacion"
          selected={selLocation} onChange={(v) => { setPage(1); setSelLocation(v); }}
          renderLabel={(u) => `${u.ubicacion} (${u.total})`} />

        <MultiSelect label="Categorías" options={categorias} valueKey="categoria"
          selected={selCategory} onChange={(v) => { setPage(1); setSelCategory(v); }}
          renderLabel={(c) => `${c.categoria} (${c.total})`} />

        <MultiSelect label="Estados" options={STATUS_OPTIONS}
          selected={selStatus} onChange={(v) => { setPage(1); setSelStatus(v); }} />

        <select className="p-2 border border-slate-300 rounded-lg bg-slate-50 text-sm" value={limit}
          onChange={(e) => { setPage(1); setLimit(Number(e.target.value)); }}>
          <option value={25}>25 / pág</option><option value={50}>50 / pág</option><option value={100}>100 / pág</option>
        </select>

        {hasActiveFilters && (
          <button onClick={clearFilters} className="text-sm text-red-500 hover:text-red-700 font-medium px-2">✕ Limpiar</button>
        )}
      </div>

      {/* ── Active filter pills ── */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-2 mb-4">
          {selLocation.map(v => (
            <span key={`loc-${v}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-medium">
              📍 {v} <button onClick={() => { setPage(1); setSelLocation(selLocation.filter(x => x !== v)); }} className="hover:text-purple-900">✕</button>
            </span>
          ))}
          {selCategory.map(v => (
            <span key={`cat-${v}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-xs font-medium">
              📦 {v} <button onClick={() => { setPage(1); setSelCategory(selCategory.filter(x => x !== v)); }} className="hover:text-indigo-900">✕</button>
            </span>
          ))}
          {selStatus.map(v => (
            <span key={`st-${v}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-medium">
              ⚡ {v} <button onClick={() => { setPage(1); setSelStatus(selStatus.filter(x => x !== v)); }} className="hover:text-amber-900">✕</button>
            </span>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-800 text-white text-xs uppercase">
            <tr>
              <th className="p-3 px-4">Tipo</th>
              <th className="p-3 px-4">ID / Serie</th>
              <th className="p-3 px-4">Nombre / Modelo</th>
              <th className="p-3 px-4">Categoría</th>
              <th className="p-3 px-4">Estado</th>
              <th className="p-3 px-4">Salud</th>
              <th className="p-3 px-4">Ubicación</th>
              <th className="p-3 px-4">Asignado</th>
              <th className="p-3 px-4">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {assets.length === 0 ? (
              <tr><td colSpan="9" className="p-8 text-center text-gray-500">No se encontraron equipos con los filtros actuales.</td></tr>
            ) : (
              assets.map((a) => {
                const scope = SCOPE_BADGE[a.scope_type] || SCOPE_BADGE.OPERATIVO;
                return (
                <tr key={a.id} className="border-b border-slate-100 hover:bg-blue-50/50 transition-colors">
                  <td className="p-3 px-4">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-[10px] font-bold tracking-wide ${scope.bg} ${scope.text}`}>
                      <span className={`w-2 h-2 rounded-full ${scope.dot}`} />{scope.label}
                    </span>
                  </td>
                  <td className="p-3 px-4">
                    <div className="font-mono text-xs text-slate-500">{a.asset_tag || `#${a.id}`}</div>
                    <div className="font-mono text-xs text-slate-400">{a.serial_number || "—"}</div>
                  </td>
                  <td className="p-3 px-4">
                    <div className="font-semibold text-slate-800 max-w-[200px] truncate">{a.asset_name || "Sin nombre"}</div>
                    <div className="text-xs text-slate-400">{[a.marca, a.modelo].filter(Boolean).join(" / ") || "Sin detalle"}</div>
                  </td>
                  <td className="p-3 px-4"><span className="text-xs text-slate-600 uppercase font-medium">{a.categoria || "—"}</span></td>
                  <td className="p-3 px-4">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${STATUS_BADGE[a.status] || STATUS_BADGE.default}`}>
                      {a.status || "—"}
                    </span>
                  </td>
                  <td className="p-3 px-4">
                    <div className={`font-bold text-xs ${HEALTH_COLOR[a.health_status] || "text-slate-400"}`}>{a.health_status || "Sin datos"}</div>
                    <div className="text-xs text-slate-400">{a.health_score != null ? `${a.health_score}%` : "—"}</div>
                  </td>
                  <td className="p-3 px-4 text-xs text-slate-600">{a.ubicacion || "—"}</td>
                  <td className="p-3 px-4 text-xs text-slate-600 max-w-[160px] truncate">{a.assigned_to || "—"}</td>
                  <td className="p-3 px-4">
                    <div className="flex gap-1">
                      {authUser.can_edit && (
                        <button onClick={() => openEdit(a)} className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-xs font-medium">Editar</button>
                      )}
                      {authUser.can_delete && (
                        <button onClick={() => handleDelete(a)} className="px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-700 text-xs font-medium">Eliminar</button>
                      )}
                    </div>
                  </td>
                </tr>);
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4 bg-white rounded-xl shadow-sm border border-slate-200 px-4 py-3">
        <p className="text-sm text-slate-600">Página {page} de {totalPages} — {total.toLocaleString()} registros</p>
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 disabled:opacity-40 text-sm font-medium">← Anterior</button>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 disabled:opacity-40 text-sm font-medium">Siguiente →</button>
        </div>
      </div>

      <AssetModal open={modalOpen} onClose={() => setModalOpen(false)} onSaved={loadAssets} editingAsset={editingAsset} />
    </div>
  );
}
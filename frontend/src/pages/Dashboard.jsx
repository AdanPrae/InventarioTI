import { useEffect, useState, useMemo, useRef } from "react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
} from "recharts";
import { Package, MapPin, Building, Activity, CheckCircle, Laptop, Filter, X, AlertTriangle, Shield, BookOpen } from "lucide-react";
import api from "../services/api";

const STATUS_COLORS = {
  ACTIVO: "#10b981", INACTIVO: "#9ca3af", DAÑADO: "#ef4444", PERDIDO: "#f59e0b",
  BAJA: "#6b7280", VENDIDO: "#3b82f6", "EN BODEGA": "#a78bfa", "EN TRANSITO": "#60a5fa", "SIN ASIGNAR": "#d1d5db",
};
const HEALTH_COLORS = {
  SALUDABLE: "#10b981", ATENCION_PRONTO: "#f59e0b", CRITICO: "#ef4444", PLAN_REEMPLAZO: "#8b5cf6", DADO_DE_BAJA: "#9ca3af",
};
const HEALTH_LABEL = {
  SALUDABLE: "Saludable", ATENCION_PRONTO: "Atención Pronto", CRITICO: "Crítico", PLAN_REEMPLAZO: "Plan Reemplazo", DADO_DE_BAJA: "Dado de Baja",
};
const SCOPE_COLORS = { OPERATIVO: "#dc2626", EDUCATIVO: "#2563eb" };
const UBI_COLORS = ["#2563eb", "#059669", "#d97706", "#7c3aed", "#0891b2"];
const DEFAULT_COLOR = "#94a3b8";
const getColor = (map, key) => map[key] || DEFAULT_COLOR;

/* ── Multi-select dropdown component ── */
function DashMultiSelect({ label, options, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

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
            const val = typeof opt === "string" ? opt : opt.value;
            const lbl = typeof opt === "string" ? opt : opt.label;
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

function KpiCard({ title, value, icon: Icon, colorClass, subtitle }) {
  return (
    <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5 flex items-center justify-between hover:shadow-md transition-shadow">
      <div>
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <h3 className="text-3xl font-bold text-slate-900 mt-1">{value ?? "—"}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
      </div>
      <div className={`p-3 rounded-xl ${colorClass}`}><Icon size={22} /></div>
    </div>
  );
}

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow text-sm">
      <p className="font-semibold text-slate-700">{payload[0].name}</p>
      <p className="text-slate-500">{payload[0].value?.toLocaleString()} equipos</p>
    </div>
  );
};

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filterUbi, setFilterUbi] = useState([]);
  const [filterCat, setFilterCat] = useState([]);
  const [filterStatus, setFilterStatus] = useState([]);
  const [filterScope, setFilterScope] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    api.get("/catalogs/asset-stats")
      .then((res) => setStats(res.data))
      .catch((err) => console.error("Error cargando dashboard:", err))
      .finally(() => setLoading(false));
  }, []);

  const detail = useMemo(() => stats?.detail_sample || [], [stats]);
  const barRaw = useMemo(() => stats?.bar_data || [], [stats]);
  const ubicaciones = useMemo(() => [...new Set(detail.map(d => d.ubicacion).filter(Boolean))].sort(), [detail]);

  const filteredDetail = useMemo(() => {
    const normalize = (str) => str ? str.toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : "";
    const searchNorm = normalize(search);

    return detail.filter(a => {
      if (filterUbi.length && !filterUbi.includes(a.ubicacion)) return false;
      if (filterCat.length && !filterCat.includes(a.categoria)) return false;
      if (filterStatus.length && !filterStatus.includes(a.status)) return false;
      if (filterScope && a.scope_type !== filterScope) return false;
      if (searchNorm) {
        const textToSearch = [
          a.serial_number, a.asset_name, a.assigned_to, a.marca, a.modelo, a.categoria,
          a.ubicacion, a.scope_name, a.status, a.ip_address, a.mac_lan, a.cpu, a.ram,
          a.proveedor, a.departamento, typeof a.extra === 'object' ? JSON.stringify(a.extra) : a.extra
        ].join(" ");
        if (!normalize(textToSearch).includes(searchNorm)) return false;
      }
      return true;
    });
  }, [detail, filterUbi, filterCat, filterStatus, filterScope, search]);

  const hasFilter = filterUbi.length || filterCat.length || filterStatus.length || filterScope || search;
  const totalFiltered = useMemo(() => hasFilter ? filteredDetail.length : (stats?.total || 0), [stats, filteredDetail, hasFilter]);

  // Scope KPIs
  const scopeData = useMemo(() => {
    if (!hasFilter) return stats?.by_scope || [];
    const counts = {};
    filteredDetail.forEach(a => { if (a.scope_type) counts[a.scope_type] = (counts[a.scope_type] || 0) + 1; });
    return Object.entries(counts).map(([s, t]) => ({ scope_type: s, total: t }));
  }, [stats, filteredDetail, hasFilter]);

  const operativoCount = scopeData.find(s => s.scope_type === "OPERATIVO")?.total || 0;
  const educativoCount = scopeData.find(s => s.scope_type === "EDUCATIVO")?.total || 0;

  // Ubicacion KPIs
  const byUbi = useMemo(() => {
    if (!hasFilter) return stats?.by_ubicacion || [];
    const counts = {};
    filteredDetail.forEach(a => { if (a.ubicacion) counts[a.ubicacion] = (counts[a.ubicacion] || 0) + 1; });
    return Object.entries(counts).map(([u, t]) => ({ ubicacion: u, total: t }));
  }, [stats, filteredDetail, hasFilter]);

  // Status pie
  const statusPie = useMemo(() => {
    if (!hasFilter) return stats?.by_status || [];
    const counts = {};
    filteredDetail.forEach(a => { if (a.status) counts[a.status] = (counts[a.status] || 0) + 1; });
    return Object.entries(counts).map(([s, t]) => ({ status: s, total: t }));
  }, [stats, filteredDetail, hasFilter]);

  // Health pie
  const healthPie = useMemo(() => {
    if (!hasFilter) return stats?.by_health || [];
    const counts = {};
    filteredDetail.forEach(a => { if (a.health_status) counts[a.health_status] = (counts[a.health_status] || 0) + 1; });
    return Object.entries(counts).map(([h, t]) => ({ health_status: h, total: t }));
  }, [stats, filteredDetail, hasFilter]);

  // Bar chart
  const barChartData = useMemo(() => {
    let rows = barRaw;
    if (filterUbi.length) rows = rows.filter(r => filterUbi.includes(r.ubicacion));
    if (filterCat.length) rows = rows.filter(r => filterCat.includes(r.categoria));
    if (filterScope) rows = rows.filter(r => r.scope_type === filterScope);
    const grouped = {};
    rows.forEach(r => {
      if (!grouped[r.categoria]) grouped[r.categoria] = { name: r.categoria, _total: 0 };
      grouped[r.categoria][r.ubicacion] = (grouped[r.categoria][r.ubicacion] || 0) + r.total;
      grouped[r.categoria]._total += r.total;
    });
    return Object.values(grouped).sort((a, b) => b._total - a._total).slice(0, 15);
  }, [barRaw, filterUbi, filterCat, filterScope]);

  // Scope pie data
  const scopePie = useMemo(() => scopeData.map(s => ({ name: s.scope_type === "OPERATIVO" ? "🔴 Operativo" : "🔵 Educativo", value: s.total, key: s.scope_type })), [scopeData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-500 text-sm">Cargando datos del inventario...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 min-h-screen bg-slate-50 font-sans">
      {/* Header */}
      <div className="mb-7">
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
          <Package className="text-blue-600" size={30} /> Dashboard ITAM
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          Cuadro de mando — {(stats?.total || 0).toLocaleString()} equipos totales
        </p>

        {/* Scope Toggle */}
        <div className="mt-4 flex gap-3">
          <button onClick={() => setFilterScope("")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold border-2 transition-all ${!filterScope ? "bg-slate-800 text-white border-slate-800 shadow-md" : "bg-white text-slate-500 border-slate-200 hover:border-slate-400"}`}>
            Todos
          </button>
          <button onClick={() => setFilterScope(filterScope === "OPERATIVO" ? "" : "OPERATIVO")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold border-2 transition-all flex items-center gap-2 ${filterScope === "OPERATIVO" ? "bg-red-600 text-white border-red-600 shadow-md shadow-red-200" : "bg-white text-red-600 border-red-200 hover:border-red-400"}`}>
            <span className={`w-2.5 h-2.5 rounded-full ${filterScope === "OPERATIVO" ? "bg-white" : "bg-red-500"}`} />
            Operativo
          </button>
          <button onClick={() => setFilterScope(filterScope === "EDUCATIVO" ? "" : "EDUCATIVO")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold border-2 transition-all flex items-center gap-2 ${filterScope === "EDUCATIVO" ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-200" : "bg-white text-blue-600 border-blue-200 hover:border-blue-400"}`}>
            <span className={`w-2.5 h-2.5 rounded-full ${filterScope === "EDUCATIVO" ? "bg-white" : "bg-blue-500"}`} />
            Educativo
          </button>
        </div>

        {/* Filtros */}
        <div className="mt-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 text-slate-500 font-medium text-sm"><Filter size={16} /> Filtros:</div>
          <input type="text" placeholder="🔍 Buscar por cualquier campo (serie, RAM, CPU, IP...)" 
            className="flex-1 min-w-[250px] p-2 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={search} onChange={e => setSearch(e.target.value)} />
          <DashMultiSelect label="Ubicaciones" options={(stats?.by_ubicacion || []).map(u => ({value: u.ubicacion, label: `${u.ubicacion} (${u.total})`}))} selected={filterUbi} onChange={setFilterUbi} />
          <DashMultiSelect label="Categorías" options={(stats?.by_categoria || []).map(c => ({value: c.categoria, label: `${c.categoria} (${c.total})`}))} selected={filterCat} onChange={setFilterCat} />
          <DashMultiSelect label="Estados" options={(stats?.by_status || []).map(s => ({value: s.status, label: `${s.status} (${s.total})`}))} selected={filterStatus} onChange={setFilterStatus} />
          {hasFilter && (
            <button onClick={() => { setFilterUbi([]); setFilterCat([]); setFilterStatus([]); setFilterScope(""); setSearch(""); }}
              className="ml-auto flex items-center gap-1 text-sm text-red-500 hover:text-red-700 font-medium">
              <X size={15} /> Limpiar
            </button>
          )}
        </div>
        {/* Active filter pills */}
        {hasFilter && (
          <div className="mt-3 flex flex-wrap gap-2">
            {filterUbi.map(v => <span key={`u-${v}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-medium">📍 {v} <button onClick={() => setFilterUbi(filterUbi.filter(x=>x!==v))} className="hover:text-purple-900">✕</button></span>)}
            {filterCat.map(v => <span key={`c-${v}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-xs font-medium">📦 {v} <button onClick={() => setFilterCat(filterCat.filter(x=>x!==v))} className="hover:text-indigo-900">✕</button></span>)}
            {filterStatus.map(v => <span key={`s-${v}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-medium">⚡ {v} <button onClick={() => setFilterStatus(filterStatus.filter(x=>x!==v))} className="hover:text-amber-900">✕</button></span>)}
          </div>
        )}
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4 mb-7">
        <KpiCard title="Total" value={totalFiltered.toLocaleString()} icon={Package} colorClass="bg-slate-100 text-slate-600" subtitle={hasFilter ? "Filtrado" : "Inventario"} />
        <KpiCard title="🔴 Operativo" value={operativoCount.toLocaleString()} icon={Shield} colorClass="bg-red-100 text-red-600" />
        <KpiCard title="🔵 Educativo" value={educativoCount.toLocaleString()} icon={BookOpen} colorClass="bg-blue-100 text-blue-600" />
        {(stats?.by_ubicacion || []).slice(0, 4).map((u, i) => {
          const val = byUbi.find(b => b.ubicacion === u.ubicacion)?.total ?? u.total;
          const icons = [Building, MapPin, MapPin, MapPin];
          const colors = ["bg-emerald-100 text-emerald-600", "bg-amber-100 text-amber-600", "bg-purple-100 text-purple-600", "bg-indigo-100 text-indigo-600"];
          return <KpiCard key={u.ubicacion} title={u.ubicacion} value={val.toLocaleString()} icon={icons[i] || MapPin} colorClass={colors[i] || "bg-slate-100 text-slate-600"} />;
        })}
      </div>

      {/* PIE CHARTS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-7">
        {/* Scope Pie */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
          <h3 className="text-base font-bold text-slate-800 mb-1 flex items-center gap-2"><Shield className="text-slate-400" size={18} /> Operativo vs Educativo</h3>
          <p className="text-xs text-slate-400 mb-4">División por tipo de uso</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<CustomTooltip />} />
                <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: "11px" }} />
                <Pie data={scopePie} cx="50%" cy="43%" innerRadius={50} outerRadius={85} paddingAngle={5} dataKey="value">
                  {scopePie.map(s => <Cell key={s.key} fill={SCOPE_COLORS[s.key]} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Status Pie */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
          <h3 className="text-base font-bold text-slate-800 mb-1 flex items-center gap-2"><Activity className="text-slate-400" size={18} /> Estado del Inventario</h3>
          <p className="text-xs text-slate-400 mb-4">Distribución por estatus</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<CustomTooltip />} />
                <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: "11px" }} />
                <Pie data={statusPie.map(s => ({ name: s.status, value: s.total }))} cx="50%" cy="43%" innerRadius={50} outerRadius={85} paddingAngle={4} dataKey="value">
                  {statusPie.map(s => <Cell key={s.status} fill={getColor(STATUS_COLORS, s.status)} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Health Pie */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
          <h3 className="text-base font-bold text-slate-800 mb-1 flex items-center gap-2"><CheckCircle className="text-slate-400" size={18} /> Salud Técnica</h3>
          <p className="text-xs text-slate-400 mb-4">Antigüedad, estado y mantenimiento</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<CustomTooltip />} />
                <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: "11px" }} />
                <Pie data={healthPie.map(h => ({ name: HEALTH_LABEL[h.health_status] || h.health_status, value: h.total }))} cx="50%" cy="43%" outerRadius={85} dataKey="value">
                  {healthPie.map(h => <Cell key={h.health_status} fill={getColor(HEALTH_COLORS, h.health_status)} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {healthPie.map(h => (
              <div key={h.health_status} className="flex items-center gap-1 text-xs bg-slate-50 rounded-full px-3 py-1 border border-slate-200">
                <div className="w-2 h-2 rounded-full" style={{ background: getColor(HEALTH_COLORS, h.health_status) }} />
                <span className="text-slate-600">{HEALTH_LABEL[h.health_status] || h.health_status}:</span>
                <span className="font-bold text-slate-800">{h.total}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* BAR CHART */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 mb-7">
        <h3 className="text-base font-bold text-slate-800 mb-1 flex items-center gap-2"><Laptop className="text-slate-400" size={18} /> Categorías por Ubicación</h3>
        <p className="text-xs text-slate-400 mb-5">Top 15 categorías — apilada por oficina/CDC{filterScope && ` (solo ${filterScope})`}</p>
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barChartData} margin={{ top: 10, right: 20, left: 0, bottom: 70 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#64748b" }} angle={-40} textAnchor="end" />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
              <Tooltip contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)", fontSize: "12px" }} cursor={{ fill: "#f8fafc" }} />
              <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: "11px" }} />
              {ubicaciones.map((ubi, i) => (
                <Bar key={ubi} dataKey={ubi} stackId="a" fill={UBI_COLORS[i % UBI_COLORS.length]} radius={i === ubicaciones.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* TABLE */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2"><AlertTriangle className="text-slate-400" size={18} /> Registro Detallado</h3>
          <span className="text-sm text-slate-500">{filteredDetail.length.toLocaleString()} equipos{filteredDetail.length > 300 && " (primeros 300)"}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-3 py-3 font-semibold">Tipo</th>
                <th className="px-3 py-3 font-semibold">ID</th>
                <th className="px-3 py-3 font-semibold">Equipo</th>
                <th className="px-3 py-3 font-semibold">Categoría</th>
                <th className="px-3 py-3 font-semibold">Estado</th>
                <th className="px-3 py-3 font-semibold">Salud</th>
                <th className="px-3 py-3 font-semibold">Ubicación</th>
                <th className="px-3 py-3 font-semibold">Asignado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDetail.slice(0, 300).map(a => {
                const isOp = a.scope_type === "OPERATIVO";
                return (
                  <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold tracking-wide ${isOp ? "bg-red-50 border-red-200 text-red-700" : "bg-blue-50 border-blue-200 text-blue-700"}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isOp ? "bg-red-500" : "bg-blue-500"}`} />
                        {isOp ? "OPE" : "EDU"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5"><span className="font-mono text-xs text-slate-400">{a.asset_tag || `#${a.id}`}</span></td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800 max-w-[180px] truncate">{a.asset_name || "Sin nombre"}</div>
                      <div className="text-xs text-slate-400">{[a.marca, a.modelo].filter(Boolean).join(" / ") || "—"}</div>
                    </td>
                    <td className="px-3 py-2.5"><span className="text-xs font-medium text-slate-600 uppercase">{a.categoria || "—"}</span></td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${a.status === "ACTIVO" ? "bg-emerald-100 text-emerald-700" : a.status === "DAÑADO" ? "bg-red-100 text-red-700" : a.status === "BAJA" ? "bg-gray-200 text-gray-500" : "bg-slate-100 text-slate-600"}`}>
                        {a.status || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className={`flex items-center gap-1.5 text-xs font-medium ${a.health_status === "SALUDABLE" ? "text-emerald-600" : a.health_status === "CRITICO" ? "text-red-600" : a.health_status === "PLAN_REEMPLAZO" ? "text-purple-600" : "text-amber-600"}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${a.health_status === "SALUDABLE" ? "bg-emerald-500" : a.health_status === "CRITICO" ? "bg-red-500" : a.health_status === "PLAN_REEMPLAZO" ? "bg-purple-500" : "bg-amber-500"}`} />
                        {HEALTH_LABEL[a.health_status] || a.health_status || "—"}
                        {a.health_score != null && <span className="text-slate-400 font-normal">({a.health_score}%)</span>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-500">{a.ubicacion || "—"}</td>
                    <td className="px-3 py-2.5 text-xs text-slate-500 max-w-[160px] truncate">{a.assigned_to || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
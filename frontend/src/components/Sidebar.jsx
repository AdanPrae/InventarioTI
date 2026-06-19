import { Link, useLocation } from "react-router-dom";

export default function Sidebar({ user, onLogout }) {
  const location = useLocation();

  const links = [
    { to: "/", label: "📊 Dashboard", show: user?.mod_dashboard !== false },
    { to: "/assets", label: "💻 Inventario", show: user?.mod_assets !== false },
    { to: "/catalogs", label: "🗂️ Catálogos", show: user?.mod_catalogs === true },
    { to: "/budget", label: "💰 Presupuesto", show: user?.mod_budget === true },
    { to: "/expenses", label: "💳 Gastos", show: user?.mod_expenses === true },
    { to: "/budget-dashboard", label: "📈 Dashboard Financiero", show: user?.mod_budget === true },
    { to: "/cuentas-pagar", label: "💸 Cuentas por Pagar", show: user?.mod_budget === true },
    { to: "/maintenance", label: "🔧 Mantenimiento", show: user?.mod_maintenance !== false },
    { to: "/refacciones", label: "📦 Refacciones", show: user?.mod_maintenance !== false },
    { to: "/alerts", label: "⚠️ Alertas", show: user?.mod_alerts === true },
    { to: "/vault", label: "🔐 Contraseñas", show: user?.mod_vault === true },
  ].filter(link => link.show);

  return (
    <aside className="w-64 h-screen bg-slate-900 text-white fixed left-0 top-0 flex flex-col shadow-xl">
      <div className="p-6 border-b border-slate-700">
        <h1 className="text-xl font-bold text-blue-400">ITAM</h1>
        <p className="text-xs text-slate-400 mt-1">Fundación Amparo</p>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {links.map((link) => {
          const isActive = location.pathname === link.to;
          return (
            <Link
              key={link.to}
              to={link.to}
              className={`block px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      {user && (
        <div className="p-4 border-t border-slate-700 bg-slate-900/50">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold">
              {user.name ? user.name.charAt(0).toUpperCase() : "U"}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium text-white truncate">{user.name}</p>
              <p className="text-xs text-slate-400 truncate">{user.role}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full text-left px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Cerrar Sesión
          </button>
        </div>
      )}

      <div className="p-4 border-t border-slate-700 text-xs text-slate-500 text-center">
        v1.0.0 — TI Fundación
      </div>
    </aside>
  );
}
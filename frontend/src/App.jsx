import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard";
import Assets from "./pages/Assets";
import Budget from "./pages/Budget";
import Expenses from "./pages/Expenses";
import BudgetDashboard from "./pages/BudgetDashboard";
import Alerts from "./pages/Alerts";
import Catalogs from "./pages/Catalogs";
import Login from "./pages/Login";
import Vault from "./pages/Vault";
import Maintenance from "./pages/Maintenance";
import Refacciones from "./pages/Refacciones";
import CuentasPorPagar from "./pages/CuentasPorPagar";

function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("itam_user");
    const storedToken = localStorage.getItem("itam_token");
    if (storedUser && storedToken) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("itam_token");
    localStorage.removeItem("itam_user");
    setUser(null);
  };

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-100">
        <Sidebar user={user} onLogout={handleLogout} />
        <main className="ml-64 min-h-screen">
          <Routes>
            {user?.mod_dashboard !== false && <Route path="/" element={<Dashboard />} />}
            {user?.mod_assets !== false && <Route path="/assets" element={<Assets />} />}
            {user?.mod_catalogs === true && <Route path="/catalogs" element={<Catalogs />} />}
            {user?.mod_budget === true && <Route path="/budget" element={<Budget />} />}
            {user?.mod_budget === true && <Route path="/budget-dashboard" element={<BudgetDashboard />} />}
            {user?.mod_budget === true && <Route path="/cuentas-pagar" element={<CuentasPorPagar />} />}

            {user?.mod_expenses === true && <Route path="/expenses" element={<Expenses />} />}
            {user?.mod_alerts === true && <Route path="/alerts" element={<Alerts />} />}
            {user?.mod_vault === true && <Route path="/vault" element={<Vault />} />}
            {user?.mod_maintenance !== false && <Route path="/maintenance" element={<Maintenance />} />}
            {user?.mod_maintenance !== false && <Route path="/refacciones" element={<Refacciones />} />}
            
            <Route path="*" element={<Navigate to={user?.mod_dashboard !== false ? "/" : "/assets"} replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
import { useEffect, useState } from "react";
import api from "../services/api";

export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/dashboard/kpis").then(res => setData(res.data));
  }, []);

  if (!data) return <div>Cargando...</div>;

  return (
    <div>
      <h2>Dashboard</h2>

      <h3>Activos</h3>
      {data.assets_by_status.map((a, i) => (
        <div key={i}>{a.status}: {a.total}</div>
      ))}

      <h3>Health</h3>
      {data.health_summary.map((h, i) => (
        <div key={i}>{h.health_status}: {h.total}</div>
      ))}

      <h3>Alertas</h3>
      {data.alerts_summary.map((a, i) => (
        <div key={i}>{a.alert_type} - {a.severity}: {a.total}</div>
      ))}

      <h3>Presupuesto mes</h3>
      <div>Presupuesto: {data.budget_mes.presupuesto_mes}</div>
      <div>Ejecutado: {data.budget_mes.ejecutado_mes}</div>
      <div>Remanente: {data.budget_mes.remanente_mes}</div>

      <h3>Tarjeta</h3>
      {data.tarjeta.map((t, i) => (
        <div key={i}>
          {t.card_name} - Disponible: {t.disponible}
        </div>
      ))}
    </div>
  );
}
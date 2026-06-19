import React, { useState, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { Wrench, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import api from '../../services/api';

const MaintenanceDashboard = () => {
  const [ordenes, setOrdenes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrdenes = async () => {
      try {
        const { data } = await api.get('/maintenance/ordenes');
        setOrdenes(data);
      } catch (err) {
        console.error("Error al cargar órdenes:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrdenes();
  }, []);

  if (loading) return <div className="p-8 text-slate-500">Cargando dashboard...</div>;

  // KPIs
  const totalActivas = ordenes.filter(o => o.estado !== 'cerrada' && o.estado !== 'cancelada').length;
  const totalCerradas = ordenes.filter(o => o.estado === 'cerrada').length;
  const enGarantia = ordenes.filter(o => o.tipo_servicio === 'garantia' && o.estado !== 'cerrada').length;
  const criticas = ordenes.filter(o => o.prioridad === 'alta' && o.estado !== 'cerrada' && o.estado !== 'cancelada').length;

  // Datos para gráfico por estado
  const estadosCounts = ordenes.reduce((acc, o) => {
    if (o.estado !== 'cancelada') {
      const e = o.estado.replace('_', ' ').toUpperCase();
      acc[e] = (acc[e] || 0) + 1;
    }
    return acc;
  }, {});
  const dataEstados = Object.keys(estadosCounts).map(k => ({ name: k, count: estadosCounts[k] }));

  // Datos para gráfico por tipo
  const tiposCounts = ordenes.reduce((acc, o) => {
    acc[o.tipo_servicio] = (acc[o.tipo_servicio] || 0) + 1;
    return acc;
  }, {});
  const dataTipos = Object.keys(tiposCounts).map(k => ({ name: k.toUpperCase(), value: tiposCounts[k] }));
  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

  return (
    <div className="p-8 space-y-6">
      <div className="flex justify-between items-end mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Dashboard de Mantenimiento</h2>
          <p className="text-slate-700">Resumen operativo de servicios y garantías</p>
        </div>
      </div>
      
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex items-center gap-4 hover:shadow-md transition-shadow">
          <div className="p-4 bg-blue-50 text-blue-600 rounded-lg">
            <Wrench size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Órdenes Activas</p>
            <p className="text-2xl font-bold text-slate-900">{totalActivas}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex items-center gap-4 hover:shadow-md transition-shadow">
          <div className="p-4 bg-emerald-50 text-emerald-600 rounded-lg">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Completadas Históricas</p>
            <p className="text-2xl font-bold text-slate-900">{totalCerradas}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex items-center gap-4 hover:shadow-md transition-shadow">
          <div className="p-4 bg-teal-50 text-teal-600 rounded-lg">
            <ShieldAlert size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">En Garantía (Activas)</p>
            <p className="text-2xl font-bold text-slate-900">{enGarantia}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex items-center gap-4 hover:shadow-md transition-shadow">
          <div className="p-4 bg-rose-50 text-rose-600 rounded-lg">
            <Clock size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Prioridad Alta (Activas)</p>
            <p className="text-2xl font-bold text-slate-900">{criticas}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico de Estados */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Órdenes por Estado (Activas)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dataEstados} margin={{top: 10, right: 10, left: -20, bottom: 0}}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#64748b'}} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#64748b'}} />
                <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico de Tipos */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-bold text-slate-800 mb-6">Distribución por Tipo de Servicio</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dataTipos}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {dataTipos.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MaintenanceDashboard;

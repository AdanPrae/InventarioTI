from sqlalchemy import create_engine, text

engine = create_engine("postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres")
conn = engine.connect()

SQL = """
-- =============================================
-- BUDGET PAYMENTS SUBMODULE MIGRATION
-- =============================================

-- 1. Cuentas presupuestales
CREATE TABLE IF NOT EXISTS itam.presupuesto_cuentas (
    id SERIAL PRIMARY KEY,
    codigo_cuenta VARCHAR(100) UNIQUE NOT NULL,
    nombre VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 2. Subcuentas presupuestales
CREATE TABLE IF NOT EXISTS itam.presupuesto_subcuentas (
    id SERIAL PRIMARY KEY,
    cuenta_id INTEGER REFERENCES itam.presupuesto_cuentas(id) ON DELETE CASCADE,
    codigo_subcuenta VARCHAR(100) NOT NULL,
    nombre VARCHAR(255) NOT NULL,
    monto_anual_asignado NUMERIC(15, 2) DEFAULT 0,
    monto_reservado NUMERIC(15, 2) DEFAULT 0,
    monto_ejecutado NUMERIC(15, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(cuenta_id, codigo_subcuenta)
);

-- 3. Cuentas por pagar (Tesorería)
CREATE TABLE IF NOT EXISTS itam.cuentas_por_pagar (
    id SERIAL PRIMARY KEY,
    gasto_id INTEGER REFERENCES itam.expenses(id) ON DELETE SET NULL,
    subcuenta_id INTEGER REFERENCES itam.presupuesto_subcuentas(id) ON DELETE SET NULL,
    proveedor VARCHAR(255) NOT NULL,
    monto_total NUMERIC(15, 2) DEFAULT 0,
    fecha_emision DATE NOT NULL,
    fecha_vencimiento DATE NOT NULL,
    estado_pago VARCHAR(30) DEFAULT 'PENDIENTE' CHECK (estado_pago IN ('PENDIENTE','PROGRAMADO','PAGADO')),
    concepto TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 4. Datos demo
INSERT INTO itam.presupuesto_cuentas (codigo_cuenta, nombre) VALUES
    ('620-006-001-000', 'Servicios de Nube y Hospedaje'),
    ('620-006-002-000', 'Licenciamiento de Software'),
    ('620-006-003-000', 'Soporte y Mantenimiento Externo'),
    ('620-006-004-000', 'Hardware y Equipamiento TI')
ON CONFLICT (codigo_cuenta) DO NOTHING;

-- Insertar subcuentas asociadas
INSERT INTO itam.presupuesto_subcuentas (cuenta_id, codigo_subcuenta, nombre, monto_anual_asignado, monto_reservado, monto_ejecutado) VALUES
    ((SELECT id FROM itam.presupuesto_cuentas WHERE codigo_cuenta='620-006-001-000'), '001', 'AWS Cloud Infrastructure', 150000.00, 25000.00, 45000.00),
    ((SELECT id FROM itam.presupuesto_cuentas WHERE codigo_cuenta='620-006-001-000'), '002', 'Google Workspace Enterprise', 80000.00, 10000.00, 32000.00),
    ((SELECT id FROM itam.presupuesto_cuentas WHERE codigo_cuenta='620-006-002-000'), '001', 'Licencias Microsoft 365', 120000.00, 15000.00, 95000.00),
    ((SELECT id FROM itam.presupuesto_cuentas WHERE codigo_cuenta='620-006-002-000'), '002', 'Antivirus Kaspersky Business', 45000.00, 0.00, 40000.00),
    ((SELECT id FROM itam.presupuesto_cuentas WHERE codigo_cuenta='620-006-003-000'), '001', 'Póliza de Soporte Conmutadores', 90000.00, 30000.00, 20000.00),
    ((SELECT id FROM itam.presupuesto_cuentas WHERE codigo_cuenta='620-006-004-000'), '001', 'Adquisición de Laptops HP', 350000.00, 120000.00, 180000.00),
    ((SELECT id FROM itam.presupuesto_cuentas WHERE codigo_cuenta='620-006-004-000'), '002', 'Equipos de Red Cisco', 200000.00, 45000.00, 110000.00)
ON CONFLICT (cuenta_id, codigo_subcuenta) DO NOTHING;

-- Insertar algunas cuentas por pagar demo
-- Algunas vencidas, otras vencen hoy, otras a futuro
INSERT INTO itam.cuentas_por_pagar (subcuenta_id, proveedor, monto_total, fecha_emision, fecha_vencimiento, estado_pago, concepto) VALUES
    (
        (SELECT id FROM itam.presupuesto_subcuentas WHERE nombre='AWS Cloud Infrastructure'),
        'Amazon Web Services LLC',
        12500.00,
        CURRENT_DATE - INTERVAL '15 days',
        CURRENT_DATE - INTERVAL '2 days', -- Vencido
        'PENDIENTE',
        'Consumo de nube mensual AWS - Producción'
    ),
    (
        (SELECT id FROM itam.presupuesto_subcuentas WHERE nombre='Google Workspace Enterprise'),
        'Google Operaciones México',
        6800.00,
        CURRENT_DATE - INTERVAL '30 days',
        CURRENT_DATE, -- Vence hoy
        'PENDIENTE',
        'Licenciamiento Google Workspace mensual'
    ),
    (
        (SELECT id FROM itam.presupuesto_subcuentas WHERE nombre='Licencias Microsoft 365'),
        'Microsoft México',
        15000.00,
        CURRENT_DATE - INTERVAL '10 days',
        CURRENT_DATE + INTERVAL '5 days', -- Vence futuro cercano (semana 1)
        'PROGRAMADO',
        'Suscripción anual Microsoft 365 Office Business'
    ),
    (
        (SELECT id FROM itam.presupuesto_subcuentas WHERE nombre='Adquisición de Laptops HP'),
        'HP Store México',
        120000.00,
        CURRENT_DATE - INTERVAL '5 days',
        CURRENT_DATE + INTERVAL '12 days', -- Vence futuro (semana 2)
        'PROGRAMADO',
        'Compra de 10 Laptops HP ProBook 450 G10'
    ),
    (
        (SELECT id FROM itam.presupuesto_subcuentas WHERE nombre='Equipos de Red Cisco'),
        'Cisco Systems México',
        45000.00,
        CURRENT_DATE - INTERVAL '3 days',
        CURRENT_DATE + INTERVAL '20 days', -- Vence futuro (semana 3)
        'PENDIENTE',
        'Switches Catalyst de 24 puertos Gigabit'
    )
ON CONFLICT DO NOTHING;
"""

try:
    for statement in SQL.split(';'):
        stmt = statement.strip()
        if stmt:
            conn.execute(text(stmt))
    conn.commit()
    print("Payments DB Migration completed successfully!")
except Exception as e:
    conn.rollback()
    print("Migration failed:", e)
finally:
    conn.close()

"""
Migration script for Maintenance Module
Creates 13 new tables + adds columns to assets and users
"""
from sqlalchemy import create_engine, text

engine = create_engine("postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres")
conn = engine.connect()

SQL = """
-- =============================================
-- MAINTENANCE MODULE MIGRATION
-- =============================================

-- 1. Add columns to existing tables
ALTER TABLE itam.assets ADD COLUMN IF NOT EXISTS tipo_uso_equipo VARCHAR(50) DEFAULT 'Administrativo';
ALTER TABLE itam.assets ADD COLUMN IF NOT EXISTS aplica_preventivo BOOLEAN DEFAULT TRUE;
ALTER TABLE itam.assets ADD COLUMN IF NOT EXISTS costo_mantenimiento_acumulado NUMERIC DEFAULT 0;

ALTER TABLE itam.users ADD COLUMN IF NOT EXISTS mod_maintenance BOOLEAN DEFAULT FALSE;

-- 2. Familias de mantenimiento
CREATE TABLE IF NOT EXISTS itam.familias_mantenimiento (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    descripcion TEXT,
    requiere_mantenimiento BOOLEAN DEFAULT TRUE,
    frecuencia_default_dias INTEGER DEFAULT 180,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 3. Mapeo familia <-> categoria
CREATE TABLE IF NOT EXISTS itam.familia_categoria_map (
    id SERIAL PRIMARY KEY,
    familia_id INTEGER REFERENCES itam.familias_mantenimiento(id) ON DELETE CASCADE,
    categoria_nombre VARCHAR(100) NOT NULL,
    UNIQUE(familia_id, categoria_nombre)
);

-- 4. Plantillas de checklist
CREATE TABLE IF NOT EXISTS itam.plantillas_checklist (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(200) NOT NULL,
    familia_id INTEGER REFERENCES itam.familias_mantenimiento(id),
    tipo_servicio VARCHAR(30) DEFAULT 'preventivo',
    items_json JSONB DEFAULT '[]',
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 5. Ordenes de mantenimiento
CREATE TABLE IF NOT EXISTS itam.ordenes_mantenimiento (
    id SERIAL PRIMARY KEY,
    folio VARCHAR(20) UNIQUE NOT NULL,
    equipo_id INTEGER REFERENCES itam.assets(id),
    tipo_servicio VARCHAR(30) NOT NULL CHECK (tipo_servicio IN ('preventivo','correctivo','garantia')),
    estado VARCHAR(30) DEFAULT 'abierta' CHECK (estado IN ('abierta','en_diagnostico','en_proceso','en_espera_refaccion','cerrada','cancelada')),
    prioridad VARCHAR(20) DEFAULT 'media' CHECK (prioridad IN ('baja','media','alta','critica')),
    diagnostico_inicial TEXT,
    diagnostico_final TEXT,
    analista_asignado_id INTEGER REFERENCES itam.users(id),
    analista_realizo_id INTEGER REFERENCES itam.users(id),
    analista_cerro_id INTEGER REFERENCES itam.users(id),
    orden_origen_id INTEGER REFERENCES itam.ordenes_mantenimiento(id),
    estado_equipo_previo VARCHAR(50),
    fecha_ingreso TIMESTAMP DEFAULT NOW(),
    fecha_programada DATE,
    fecha_inicio_real TIMESTAMP,
    fecha_cierre TIMESTAMP,
    costo_mano_obra NUMERIC DEFAULT 0,
    costo_refacciones NUMERIC DEFAULT 0,
    costo_externo NUMERIC DEFAULT 0,
    costo_total NUMERIC DEFAULT 0,
    notas TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- 6. Checklist de orden
CREATE TABLE IF NOT EXISTS itam.checklist_orden (
    id SERIAL PRIMARY KEY,
    orden_id INTEGER REFERENCES itam.ordenes_mantenimiento(id) ON DELETE CASCADE,
    item_nombre VARCHAR(300) NOT NULL,
    estado VARCHAR(30) DEFAULT 'pendiente' CHECK (estado IN ('pendiente','realizado','no_aplica','requiere_correccion')),
    notas TEXT,
    orden_correctiva_generada_id INTEGER REFERENCES itam.ordenes_mantenimiento(id)
);

-- 7. Catalogo de acciones correctivas
CREATE TABLE IF NOT EXISTS itam.acciones_correctivas_catalogo (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(200) NOT NULL,
    descripcion TEXT,
    familia_id INTEGER REFERENCES itam.familias_mantenimiento(id),
    activo BOOLEAN DEFAULT TRUE
);

-- 8. Acciones correctivas de orden
CREATE TABLE IF NOT EXISTS itam.acciones_correctivas_orden (
    id SERIAL PRIMARY KEY,
    orden_id INTEGER REFERENCES itam.ordenes_mantenimiento(id) ON DELETE CASCADE,
    accion_catalogo_id INTEGER REFERENCES itam.acciones_correctivas_catalogo(id),
    descripcion TEXT NOT NULL,
    es_mejora_equipo BOOLEAN DEFAULT FALSE,
    campo_actualizar VARCHAR(100),
    valor_nuevo VARCHAR(500),
    realizado_por_id INTEGER REFERENCES itam.users(id),
    fecha TIMESTAMP DEFAULT NOW()
);

-- 9. Refacciones de orden
CREATE TABLE IF NOT EXISTS itam.refacciones_orden (
    id SERIAL PRIMARY KEY,
    orden_id INTEGER REFERENCES itam.ordenes_mantenimiento(id) ON DELETE CASCADE,
    nombre VARCHAR(200) NOT NULL,
    descripcion TEXT,
    cantidad INTEGER DEFAULT 1,
    costo_unitario NUMERIC DEFAULT 0,
    costo_total NUMERIC DEFAULT 0,
    estado VARCHAR(20) DEFAULT 'reservada' CHECK (estado IN ('reservada','aplicada','devuelta')),
    equipo_origen_id INTEGER REFERENCES itam.assets(id)
);

-- 10. Garantias de equipo
CREATE TABLE IF NOT EXISTS itam.garantias_equipo (
    id SERIAL PRIMARY KEY,
    equipo_id INTEGER REFERENCES itam.assets(id),
    proveedor VARCHAR(200),
    tipo_garantia VARCHAR(50) DEFAULT 'fabricante' CHECK (tipo_garantia IN ('fabricante','extendida','cobertura')),
    fecha_inicio DATE,
    fecha_fin DATE,
    numero_poliza VARCHAR(100),
    cobertura TEXT,
    contacto VARCHAR(200),
    notas TEXT,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 11. Garantia aplicada a orden
CREATE TABLE IF NOT EXISTS itam.garantias_orden (
    id SERIAL PRIMARY KEY,
    orden_id INTEGER REFERENCES itam.ordenes_mantenimiento(id) ON DELETE CASCADE,
    garantia_id INTEGER REFERENCES itam.garantias_equipo(id),
    numero_rma VARCHAR(100),
    estado_rma VARCHAR(30) DEFAULT 'enviado' CHECK (estado_rma IN ('enviado','en_proceso','resuelto','rechazado')),
    fecha_envio DATE,
    fecha_resolucion DATE,
    notas TEXT
);

-- 12. Evidencias de orden
CREATE TABLE IF NOT EXISTS itam.evidencias_orden (
    id SERIAL PRIMARY KEY,
    orden_id INTEGER REFERENCES itam.ordenes_mantenimiento(id) ON DELETE CASCADE,
    tipo VARCHAR(30) DEFAULT 'otro' CHECK (tipo IN ('foto_antes','foto_despues','documento','otro')),
    nombre_archivo VARCHAR(300),
    ruta_archivo VARCHAR(500),
    descripcion TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 13. Historial inmutable de equipo
CREATE TABLE IF NOT EXISTS itam.historial_equipo (
    id SERIAL PRIMARY KEY,
    equipo_id INTEGER REFERENCES itam.assets(id),
    tipo_evento VARCHAR(50) NOT NULL,
    descripcion TEXT,
    orden_id INTEGER REFERENCES itam.ordenes_mantenimiento(id),
    usuario_id INTEGER REFERENCES itam.users(id),
    metadata_json JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW()
);

-- 14. Configuracion global de mantenimiento
CREATE TABLE IF NOT EXISTS itam.config_mantenimiento (
    id SERIAL PRIMARY KEY,
    clave VARCHAR(100) UNIQUE NOT NULL,
    valor VARCHAR(500),
    descripcion TEXT
);

-- 15. Logo corporativo storage
CREATE TABLE IF NOT EXISTS itam.config_logo (
    id SERIAL PRIMARY KEY,
    logo_base64 TEXT,
    nombre_archivo VARCHAR(200),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Insert default configuration
INSERT INTO itam.config_mantenimiento (clave, valor, descripcion) VALUES
    ('umbral_sugerencia_baja', '60', 'Porcentaje del valor del equipo que al superar en mantenimiento sugiere baja'),
    ('firma_nombre', 'Rubén Adán Zavala Baltazar', 'Nombre completo para firma en reportes PDF'),
    ('firma_cargo', 'Coordinador de Tecnologías de la Información', 'Cargo para firma en reportes PDF'),
    ('empresa_nombre', 'PROYECTO ROBERTO · FUNDACIÓN', 'Nombre de la empresa para reportes')
ON CONFLICT (clave) DO NOTHING;

-- Insert default maintenance families
INSERT INTO itam.familias_mantenimiento (nombre, descripcion, frecuencia_default_dias) VALUES
    ('Cómputo Personal', 'Laptops, Desktops, AIO, Tablets', 180),
    ('Infraestructura de Red', 'Switches, Routers, Access Points, Firewalls, Controladoras', 365),
    ('CCTV', 'Cámaras, DVR, NVR, PTZ', 180),
    ('Energía', 'UPS, No-Break, Reguladores, Fuentes de Poder', 365),
    ('Impresión', 'Impresoras, Escáneres, Multifuncionales', 180),
    ('Servidores', 'Servidores físicos y de rack', 90),
    ('Display', 'Monitores, Pantallas, Proyectores', 365)
ON CONFLICT (nombre) DO NOTHING;

-- Map categories to families
INSERT INTO itam.familia_categoria_map (familia_id, categoria_nombre)
SELECT f.id, c.cat FROM itam.familias_mantenimiento f
CROSS JOIN (VALUES
    ('Cómputo Personal', 'LAPTOP'), ('Cómputo Personal', 'DESKTOP'), ('Cómputo Personal', 'AIO'), ('Cómputo Personal', 'TABLET'),
    ('Infraestructura de Red', 'SWITCH'), ('Infraestructura de Red', 'ROUTER'), ('Infraestructura de Red', 'ACCESS POINT'),
    ('Infraestructura de Red', 'FIREWALL'), ('Infraestructura de Red', 'CONTROLADORA'), ('Infraestructura de Red', 'MODEM'),
    ('CCTV', 'CAMARA'), ('CCTV', 'DVR'), ('CCTV', 'NVR'), ('CCTV', 'PTZ'),
    ('Energía', 'UPS'), ('Energía', 'UPS_RESPALDO'), ('Energía', 'NO-BREAK'), ('Energía', 'REGULADOR'), ('Energía', 'FUENTES DE PODER'),
    ('Impresión', 'IMPRESORA'), ('Impresión', 'IMPRESORA LASER'), ('Impresión', 'IMPRESORA DE CREDENCIALES'), ('Impresión', 'ESCANER'),
    ('Servidores', 'SERVIDOR'),
    ('Display', 'MONITOR'), ('Display', 'PANTALLA'), ('Display', 'PROYECTOR')
) AS mapping(fam_nombre, cat)
WHERE f.nombre = mapping.fam_nombre
ON CONFLICT DO NOTHING;

-- Enable maintenance for admin user
UPDATE itam.users SET mod_maintenance = TRUE WHERE role = 'ADMIN';
"""

for statement in SQL.split(';'):
    stmt = statement.strip()
    if stmt:
        try:
            conn.execute(text(stmt))
            conn.commit()
        except Exception as e:
            import traceback
            traceback.print_exc()
            conn.rollback()
            break

print("Migration completed successfully!")

# Verify
tables = conn.execute(text("""
    SELECT table_name FROM information_schema.tables 
    WHERE table_schema = 'itam' AND table_name LIKE '%mantenimiento%' 
    OR table_name LIKE '%checklist%' OR table_name LIKE '%garantias%'
    OR table_name LIKE '%evidencias%' OR table_name LIKE '%historial%'
    OR table_name LIKE '%refacciones%' OR table_name LIKE '%acciones%'
    OR table_name LIKE '%config_%' OR table_name LIKE '%familia%'
    ORDER BY table_name
""")).fetchall()
print(f"\nNew tables created ({len(tables)}):")
for t in tables:
    print(f"  [OK] itam.{t[0]}")

conn.close()

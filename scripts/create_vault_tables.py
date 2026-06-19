"""
Script de migración: Crea todas las tablas del Gestor de Contraseñas
en el schema itam de PostgreSQL, y agrega la columna mod_vault a itam.users.
"""
from sqlalchemy import create_engine, text

engine = create_engine("postgresql+psycopg2://postgres:Pr0y3ct0r0bt1@localhost:5432/postgres")

DDL = """
-- 1. Columna mod_vault en usuarios
ALTER TABLE itam.users ADD COLUMN IF NOT EXISTS mod_vault BOOLEAN DEFAULT FALSE;

-- 2. Clave maestra por usuario
CREATE TABLE IF NOT EXISTS itam.vault_master_keys (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    salt        VARCHAR(64)  NOT NULL,
    created_at  TIMESTAMP DEFAULT NOW(),
    updated_at  TIMESTAMP DEFAULT NOW()
);

-- 3. Bóvedas
CREATE TABLE IF NOT EXISTS itam.vaults (
    id            SERIAL PRIMARY KEY,
    nombre        VARCHAR(255) NOT NULL,
    descripcion   TEXT,
    tipo          VARCHAR(50)  NOT NULL DEFAULT 'personal',
    departamento  VARCHAR(100),
    owner_id      INTEGER,
    activo        BOOLEAN DEFAULT TRUE,
    created_at    TIMESTAMP DEFAULT NOW(),
    updated_at    TIMESTAMP DEFAULT NOW()
);

-- 4. Credenciales
CREATE TABLE IF NOT EXISTS itam.vault_credentials (
    id                 SERIAL PRIMARY KEY,
    vault_id           INTEGER NOT NULL REFERENCES itam.vaults(id) ON DELETE CASCADE,
    nombre             VARCHAR(255) NOT NULL,
    url                VARCHAR(500),
    usuario            VARCHAR(255),
    password_encrypted TEXT,
    notas_encrypted    TEXT,
    categoria          VARCHAR(100),
    etiquetas          TEXT[],
    favorito           BOOLEAN DEFAULT FALSE,
    fecha_expiracion   DATE,
    activo             BOOLEAN DEFAULT TRUE,
    equipo_id          INTEGER,
    tipo_credencial    VARCHAR(50) DEFAULT 'otro',
    creado_por         INTEGER,
    created_at         TIMESTAMP DEFAULT NOW(),
    updated_at         TIMESTAMP DEFAULT NOW()
);

-- 5. Compartidos
CREATE TABLE IF NOT EXISTS itam.credential_shares (
    id             SERIAL PRIMARY KEY,
    credential_id  INTEGER NOT NULL REFERENCES itam.vault_credentials(id) ON DELETE CASCADE,
    user_id        INTEGER NOT NULL,
    permiso        VARCHAR(50) NOT NULL DEFAULT 'ver',
    compartido_por INTEGER,
    created_at     TIMESTAMP DEFAULT NOW(),
    UNIQUE(credential_id, user_id)
);

-- 6. Auditoría
CREATE TABLE IF NOT EXISTS itam.vault_audit_log (
    id            SERIAL PRIMARY KEY,
    user_id       INTEGER,
    accion        VARCHAR(50) NOT NULL,
    credential_id INTEGER,
    vault_id      INTEGER,
    equipo_id     INTEGER,
    ip_address    VARCHAR(50),
    detalles      JSONB DEFAULT '{}',
    created_at    TIMESTAMP DEFAULT NOW()
);

-- 7. Historial de contraseñas
CREATE TABLE IF NOT EXISTS itam.password_history (
    id                 SERIAL PRIMARY KEY,
    credential_id      INTEGER NOT NULL REFERENCES itam.vault_credentials(id) ON DELETE CASCADE,
    password_encrypted TEXT NOT NULL,
    cambiado_por       INTEGER,
    created_at         TIMESTAMP DEFAULT NOW()
);

-- Índices de performance
CREATE INDEX IF NOT EXISTS idx_vault_cred_vault ON itam.vault_credentials(vault_id);
CREATE INDEX IF NOT EXISTS idx_vault_cred_equipo ON itam.vault_credentials(equipo_id);
CREATE INDEX IF NOT EXISTS idx_vault_audit_user ON itam.vault_audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_vault_audit_cred ON itam.vault_audit_log(credential_id);
CREATE INDEX IF NOT EXISTS idx_vault_audit_created ON itam.vault_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shares_cred ON itam.credential_shares(credential_id);
CREATE INDEX IF NOT EXISTS idx_shares_user ON itam.credential_shares(user_id);
"""

with engine.begin() as conn:
    for stmt in DDL.split(";"):
        stmt = stmt.strip()
        if stmt:
            try:
                conn.execute(text(stmt))
                print(f"OK: {stmt[:70]}...")
            except Exception as e:
                print(f"ERROR: {e}\nSQL: {stmt[:80]}")

print("\n✅ Migración completada. Tablas del Gestor de Contraseñas creadas.")

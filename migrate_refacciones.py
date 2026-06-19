from sqlalchemy import create_engine, text

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')

with engine.connect() as conn:
    print("Creando tabla itam.refacciones_inventario...")
    conn.execute(text("""
        CREATE TABLE IF NOT EXISTS itam.refacciones_inventario (
            id SERIAL PRIMARY KEY,
            codigo_interno VARCHAR(100),
            nombre VARCHAR(255) NOT NULL,
            categoria VARCHAR(100),
            stock_actual INTEGER DEFAULT 0,
            stock_minimo INTEGER DEFAULT 0,
            costo_unitario NUMERIC(10,2) DEFAULT 0,
            ubicacion VARCHAR(255),
            activo BOOLEAN DEFAULT TRUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """))
    conn.commit()
    
    print("Modificando tabla itam.refacciones_orden...")
    try:
        conn.execute(text("ALTER TABLE itam.refacciones_orden ADD COLUMN refaccion_inventario_id INTEGER REFERENCES itam.refacciones_inventario(id);"))
        conn.commit()
    except Exception as e:
        print("Column refaccion_inventario_id might already exist or another error:", e)
        conn.rollback()
        
    try:
        # We can drop nombre and costo_unitario if we solely rely on refaccion_inventario_id, 
        # but to keep historical data intact for closed orders, we will keep them or just allow nulls.
        conn.execute(text("ALTER TABLE itam.refacciones_orden ALTER COLUMN nombre DROP NOT NULL;"))
        conn.commit()
    except Exception as e:
        print("Error altering nombre:", e)
        conn.rollback()

    print("Migración completada.")

import psycopg2

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()
    
    # Add new columns to itam.users if they don't exist
    columns = [
        ("position", "VARCHAR(255)"),
        ("location", "VARCHAR(255)"),
        ("can_create", "BOOLEAN DEFAULT FALSE"),
        ("can_edit", "BOOLEAN DEFAULT FALSE"),
        ("can_delete", "BOOLEAN DEFAULT FALSE"),
        ("can_view", "BOOLEAN DEFAULT TRUE"),
        ("mod_dashboard", "BOOLEAN DEFAULT TRUE"),
        ("mod_assets", "BOOLEAN DEFAULT TRUE"),
        ("mod_catalogs", "BOOLEAN DEFAULT FALSE"),
        ("mod_budget", "BOOLEAN DEFAULT FALSE"),
        ("mod_expenses", "BOOLEAN DEFAULT FALSE"),
        ("mod_alerts", "BOOLEAN DEFAULT FALSE")
    ]
    
    for col_name, col_type in columns:
        cur.execute(f"""
            DO $$ 
            BEGIN 
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='itam' AND table_name='users' AND column_name='{col_name}') THEN
                    ALTER TABLE itam.users ADD COLUMN {col_name} {col_type};
                END IF;
            END $$;
        """)
        
    # Asignar todos los permisos al 'admin'
    cur.execute("""
        UPDATE itam.users 
        SET can_create=TRUE, can_edit=TRUE, can_delete=TRUE, can_view=TRUE,
            mod_dashboard=TRUE, mod_assets=TRUE, mod_catalogs=TRUE, mod_budget=TRUE, mod_expenses=TRUE, mod_alerts=TRUE
        WHERE username='admin';
    """)
    
    conn.commit()
    print("Columnas de permisos y módulos agregadas a itam.users correctamente.")
    
except Exception as e:
    print("Error:", e)
finally:
    if 'conn' in locals() and conn:
        conn.close()

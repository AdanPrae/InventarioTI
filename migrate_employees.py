import psycopg2

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()
    
    # 1. Agregar columna 'location' a itam.employees si no existe
    cur.execute("""
        DO $$ 
        BEGIN 
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                           WHERE table_schema='itam' AND table_name='employees' AND column_name='location') THEN
                ALTER TABLE itam.employees ADD COLUMN location VARCHAR(255);
            END IF;
        END $$;
    """)
    
    # 2. Extraer usuarios existentes en assets
    cur.execute("SELECT DISTINCT assigned_to FROM itam.assets WHERE assigned_to IS NOT NULL AND assigned_to != '';")
    existing_users = [row[0] for row in cur.fetchall()]
    
    # 3. Insertarlos en employees si no existen
    inserted = 0
    for user in existing_users:
        cur.execute("SELECT 1 FROM itam.employees WHERE name = %s", (user,))
        if not cur.fetchone():
            cur.execute("INSERT INTO itam.employees (name) VALUES (%s)", (user,))
            inserted += 1
            
    conn.commit()
    print("Mapeo exitoso. Se insertaron", inserted, "empleados históricos.")
    
except Exception as e:
    print("Error:", e)
finally:
    if 'conn' in locals() and conn:
        conn.close()

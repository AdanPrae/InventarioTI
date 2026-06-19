import psycopg2

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()
    
    # Agregar columnas si no existen
    cur.execute("""
        DO $$ 
        BEGIN 
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='itam' AND table_name='employees' AND column_name='department_id') THEN
                ALTER TABLE itam.employees ADD COLUMN department_id INT;
            END IF;
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='itam' AND table_name='employees' AND column_name='physical_location_id') THEN
                ALTER TABLE itam.employees ADD COLUMN physical_location_id INT;
            END IF;
        END $$;
    """)
    
    # Actualizar empleados con la info de assets (tomando el más reciente o cualquiera)
    cur.execute("""
        UPDATE itam.employees e
        SET 
            position = a.assigned_position,
            department_id = a.department_id,
            physical_location_id = a.location_id,
            location = a.scope_name
        FROM (
            SELECT assigned_to, MAX(assigned_position) as assigned_position, 
                   MAX(department_id) as department_id, MAX(location_id) as location_id,
                   MAX(scope_name) as scope_name
            FROM itam.assets
            WHERE assigned_to IS NOT NULL
            GROUP BY assigned_to
        ) a
        WHERE e.name = a.assigned_to;
    """)
    
    conn.commit()
    print("Columnas agregadas y empleados actualizados con éxito.")
    
except Exception as e:
    print("Error:", e)
finally:
    if 'conn' in locals() and conn:
        conn.close()

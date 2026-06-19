import psycopg2
import bcrypt

hashed_pw = bcrypt.hashpw("admin123".encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()
    
    cur.execute("UPDATE itam.users SET password_hash = %s WHERE username IN ('admin', 'director1', 'analista1');", (hashed_pw,))
    
    # Insertar un admin si no existe por si acaso
    cur.execute("SELECT 1 FROM itam.users WHERE username = 'admin'")
    if not cur.fetchone():
        cur.execute("INSERT INTO itam.users (username, password_hash, full_name, email, role) VALUES ('admin', %s, 'Administrador', 'admin@local', 'ADMIN')", (hashed_pw,))
        
    conn.commit()
    print("Contraseñas actualizadas a 'admin123'.")
except Exception as e:
    print("Error:", e)
finally:
    if 'conn' in locals() and conn:
        conn.close()

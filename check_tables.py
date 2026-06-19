import psycopg2

try:
    conn = psycopg2.connect('dbname=postgres user=postgres password=Pr0y3ct0r0bt1 host=localhost')
    cur = conn.cursor()
    cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema='itam';")
    tables = cur.fetchall()
    print("Tablas en itam:", [t[0] for t in tables])
except Exception as e:
    print("Error:", e)

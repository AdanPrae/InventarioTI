import sys
from sqlalchemy import create_engine, text

def print_schema(c, table):
    rows = c.execute(text(f"SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='itam' AND table_name='{table}'")).fetchall()
    print(f"--- {table} ---")
    for r in rows:
        print(f"  {r[0]}: {r[1]}")

def main():
    e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
    with e.connect() as c:
        tables = [
            'familias_mantenimiento', 'familia_categoria_map', 'plantillas_checklist',
            'garantias_equipo', 'garantias_orden', 'historial_equipo'
        ]
        for t in tables:
            print_schema(c, t)

if __name__ == "__main__":
    main()

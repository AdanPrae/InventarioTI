import sys
from sqlalchemy import create_engine, text

def main():
    e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
    with e.connect() as c:
        print("=== familias_mantenimiento ===")
        rows = c.execute(text("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'itam' AND table_name = 'familias_mantenimiento'")).fetchall()
        for r in rows: print(r)
        
        print("\n=== plantillas_checklist ===")
        rows = c.execute(text("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'itam' AND table_name = 'plantillas_checklist'")).fetchall()
        for r in rows: print(r)
        
        print("\n=== historial_equipo ===")
        rows = c.execute(text("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'itam' AND table_name = 'historial_equipo'")).fetchall()
        for r in rows: print(r)

if __name__ == "__main__":
    main()

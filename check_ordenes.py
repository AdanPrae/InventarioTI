import sys
from sqlalchemy import create_engine, text

def main():
    e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
    with e.connect() as c:
        rows = c.execute(text("SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='itam' AND table_name='ordenes_mantenimiento'")).fetchall()
        print('COLUMNS:')
        for r in rows: print(r)
        
        chk = c.execute(text("SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = 'itam.ordenes_mantenimiento'::regclass")).fetchall()
        print('CONSTRAINTS:')
        for r in chk: print(r)

if __name__ == "__main__":
    main()

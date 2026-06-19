import sys
from sqlalchemy import create_engine, text

def main():
    e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
    with e.connect() as c:
        rows = c.execute(text("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'itam' AND table_name = 'garantias_equipo'")).fetchall()
        for r in rows: print(r)

if __name__ == "__main__":
    main()

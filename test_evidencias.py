import sys
from sqlalchemy import create_engine, text

def main():
    e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
    with e.connect() as c:
        rows = c.execute(text("SELECT ruta_archivo FROM itam.evidencias_orden LIMIT 5")).fetchall()
        for r in rows: print(r)

if __name__ == "__main__":
    main()

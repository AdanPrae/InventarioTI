import sys
from sqlalchemy import create_engine, text

def main():
    e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
    with e.connect() as c:
        rows = c.execute(text("SELECT table_name FROM information_schema.tables WHERE table_schema='itam'")).fetchall()
        for r in rows:
            print(r[0])

if __name__ == "__main__":
    main()

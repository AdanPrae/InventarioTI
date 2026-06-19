import sys
from sqlalchemy import create_engine, text

def main():
    e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
    with e.connect() as c:
        rows = c.execute(text("SELECT DISTINCT categoria FROM itam.assets")).fetchall()
        print([r[0] for r in rows])

if __name__ == "__main__":
    main()

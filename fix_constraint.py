import sys
from sqlalchemy import create_engine, text

def main():
    e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
    with e.connect() as c:
        c.execute(text("ALTER TABLE itam.garantias_equipo DROP CONSTRAINT IF EXISTS garantias_equipo_tipo_garantia_check"))
        c.execute(text("ALTER TABLE itam.garantias_equipo ADD CONSTRAINT garantias_equipo_tipo_garantia_check CHECK (tipo_garantia IN ('fabricante', 'extendida', 'vendedor', 'seguro'))"))
        c.commit()

if __name__ == "__main__":
    main()

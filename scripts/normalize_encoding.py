"""Normaliza los health_status en la DB a valores ASCII seguros sin acentos."""
from sqlalchemy import create_engine, text

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')

# Mapa de corrección: lo que tenemos -> lo que queremos (sin acentos para compatibilidad)
FIXES = [
    # ATENCION (con o sin acento en DB) -> ATENCION_PRONTO
    ("UPDATE itam.asset_health SET health_status='ATENCION_PRONTO' WHERE health_status ILIKE '%ATENCI%PRONTO%'", ),
    # CRITICO con acento -> CRITICO
    ("UPDATE itam.asset_health SET health_status='CRITICO' WHERE health_status ILIKE 'CR%TICO'", ),
    # CÁMARA -> CAMARA en assets
    ("UPDATE itam.assets SET categoria='CAMARA' WHERE categoria ILIKE 'C%MARA'", ),
    # IMPRESORA variants
    ("UPDATE itam.assets SET categoria='IMPRESORA' WHERE categoria ILIKE 'IMPRESORA%INYECC%'", ),
    ("UPDATE itam.assets SET categoria='IMPRESORA' WHERE categoria ILIKE 'IMPRESORA%T%RMICA'", ),
    ("UPDATE itam.assets SET categoria='IMPRESORA' WHERE categoria ILIKE 'IMPRESORA%MATRIZ%'", ),
    ("UPDATE itam.assets SET categoria='IMPRESORA' WHERE categoria ILIKE 'IMPRESORA%TINTA%'", ),
    ("UPDATE itam.assets SET categoria='IMPRESORA' WHERE categoria ILIKE 'MULTIFUNCIONAL'", ),
    # UBICACIONES con encoding roto
    ("UPDATE itam.assets SET ubicacion='ZACATLAN' WHERE ubicacion ILIKE '02%ZACATL%'", ),
    ("UPDATE itam.assets SET ubicacion='CHAMONTOYA' WHERE ubicacion ILIKE '01%CHAMONTOYA%'", ),
    ("UPDATE itam.assets SET ubicacion='CUACUILA' WHERE ubicacion ILIKE '03%CUACUILA%'", ),
    ("UPDATE itam.assets SET ubicacion='OFICINAS CENTRALES' WHERE ubicacion ILIKE '00%OFICINAS%'", ),
]

with engine.connect() as db:
    for (sql,) in FIXES:
        try:
            res = db.execute(text(sql))
            if res.rowcount > 0:
                print(f"Updated {res.rowcount} rows: {sql[:60]}...")
        except Exception as e:
            print(f"Error: {e} on {sql[:60]}")
    db.commit()
    
    # Show final state
    health = db.execute(text("SELECT DISTINCT health_status, COUNT(*) FROM itam.asset_health GROUP BY health_status")).fetchall()
    print("\nFinal health_status values:")
    for h in health:
        print(f"  {repr(h[0])}: {h[1]}")
    
    cats = db.execute(text("SELECT categoria, COUNT(*) FROM itam.assets GROUP BY categoria ORDER BY COUNT(*) DESC LIMIT 25")).fetchall()
    print("\nFinal categories:")
    for c in cats:
        print(f"  {repr(c[0])}: {c[1]}")
    
    ubis = db.execute(text("SELECT DISTINCT ubicacion, COUNT(*) FROM itam.assets GROUP BY ubicacion")).fetchall()
    print("\nFinal ubicaciones:")
    for u in ubis:
        print(f"  {repr(u[0])}: {u[1]}")

print("\nDone.")

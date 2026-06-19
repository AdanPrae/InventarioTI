from sqlalchemy import create_engine, text
engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
with engine.connect() as db:
    # Fix "BALA" -> "BAJA" (comes from bajas sheet, tipo_equipo was empty)
    db.execute(text("UPDATE itam.assets SET categoria='EQUIPO DE BAJA' WHERE categoria='BALA'"))
    
    # Fix DOMO -> CÁMARA (tipo domo es una cámara)
    db.execute(text("UPDATE itam.assets SET categoria='CÁMARA' WHERE categoria='DOMO'"))
    
    # Fix CAMARA -> CÁMARA (encoding)
    db.execute(text("UPDATE itam.assets SET categoria='CÁMARA' WHERE categoria='CAMARA'"))
    
    # Fix health_status accents: ATENCIÓN_PRONTO -> match frontend
    # Already stored with accents, frontend needs to match
    # Let's check exact bytes
    vals = db.execute(text("SELECT DISTINCT health_status FROM itam.asset_health")).fetchall()
    print("Health statuses in DB:")
    for v in vals:
        print(repr(v[0]))
    
    cats = db.execute(text("SELECT DISTINCT categoria, COUNT(*) FROM itam.assets GROUP BY categoria ORDER BY COUNT(*) DESC LIMIT 30")).fetchall()
    print("\nCategories after fix:")
    for c in cats:
        print(f"  {repr(c[0])}: {c[1]}")
    
    db.commit()
    print("\nFixes applied.")

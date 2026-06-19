from sqlalchemy import create_engine, text

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
with engine.connect() as db:
    try:
        db.execute(text("ALTER TABLE itam.cuentas_por_pagar ADD COLUMN moneda VARCHAR(10) DEFAULT 'MXN'"))
    except:
        pass
    
    try:
        db.execute(text("ALTER TABLE itam.cuentas_por_pagar ADD COLUMN tipo_cambio NUMERIC(10,4) DEFAULT 1.0"))
    except:
        pass

    try:
        db.execute(text("ALTER TABLE itam.cuentas_por_pagar ADD COLUMN fecha_fin_recurrencia DATE"))
    except:
        pass

    db.commit()
    print('OK')

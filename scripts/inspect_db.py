from sqlalchemy import create_engine, text
engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
with engine.connect() as db:
    cats = db.execute(text("SELECT DISTINCT categoria, COUNT(*) as total FROM itam.assets GROUP BY categoria ORDER BY total DESC LIMIT 30")).fetchall()
    print('--- Categorias (flat) ---')
    for r in cats: print(f'  {r[0]}: {r[1]}')
    
    ubis = db.execute(text("SELECT DISTINCT ubicacion, COUNT(*) as total FROM itam.assets GROUP BY ubicacion ORDER BY total DESC")).fetchall()
    print('--- Ubicaciones (flat) ---')
    for r in ubis: print(f'  {r[0]}: {r[1]}')
    
    stats = db.execute(text("SELECT DISTINCT status, COUNT(*) as total FROM itam.assets GROUP BY status ORDER BY total DESC")).fetchall()
    print('--- Statuses ---')
    for r in stats: print(f'  {r[0]}: {r[1]}')
    
    health_count = db.execute(text('SELECT COUNT(*) FROM itam.asset_health')).scalar()
    print(f'--- asset_health rows: {health_count} ---')
    
    sample = db.execute(text('SELECT a.id, a.asset_name, a.categoria, a.ubicacion, ah.health_score, ah.health_status FROM itam.assets a LEFT JOIN itam.asset_health ah ON ah.asset_id=a.id LIMIT 3')).fetchall()
    print('--- Sample assets+health ---')
    for r in sample: print(r)
    
    # Check type values in categoria
    tipo = db.execute(text("SELECT DISTINCT extra->>'tipo_equipo' as tipo FROM itam.assets LIMIT 20")).fetchall()
    print('--- tipo_equipo samples ---')
    for r in tipo: print(f'  {r[0]}')

from sqlalchemy import create_engine, text
e = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
c = e.connect()
rows = c.execute(text("""
    SELECT DISTINCT SPLIT_PART(asset_tag, '-', 1) as prefix, categoria, COUNT(*) as cnt 
    FROM itam.assets WHERE asset_tag IS NOT NULL AND asset_tag != '' 
    GROUP BY prefix, categoria ORDER BY prefix, categoria
""")).fetchall()
for r in rows:
    print(r)

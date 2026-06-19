from sqlalchemy import create_engine, text
engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
db = engine.connect()
try:
    # Auto folio
    row = db.execute(text("SELECT MAX(CAST(SPLIT_PART(folio, '-', 3) AS INTEGER)) FROM itam.ordenes_mantenimiento WHERE folio LIKE 'ORD-%'")).fetchone()
    next_num = (row[0] or 0) + 1 if row else 1
    import datetime
    year = datetime.datetime.now().year
    folio = f"ORD-{year}-{next_num:05d}"

    query = """
    INSERT INTO itam.ordenes_mantenimiento (folio, equipo_id, tipo_servicio, estado, prioridad, diagnostico_inicial, analista_asignado_id, fecha_programada, estado_equipo_previo)
    VALUES (:folio, :equipo_id, :tipo_servicio, 'abierta', :prioridad, :diagnostico_inicial, :analista_asignado_id, :fecha_programada, (SELECT status FROM itam.assets WHERE id = :equipo_id))
    RETURNING id
    """
    result = db.execute(text(query), {
        "folio": folio,
        "equipo_id": "1",
        "tipo_servicio": "correctivo",
        "prioridad": "media",
        "diagnostico_inicial": "test",
        "analista_asignado_id": None,
        "fecha_programada": None
    })
    print("SUCCESS")
except Exception as e:
    import traceback
    traceback.print_exc()

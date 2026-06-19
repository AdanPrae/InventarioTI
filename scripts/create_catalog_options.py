"""
Creates itam.catalog_options table and populates it with all distinct values
from the existing asset data for every catalog-able field.
"""
from sqlalchemy import create_engine, text

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')

with engine.begin() as db:
    # 1. Create table
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS itam.catalog_options (
            id SERIAL PRIMARY KEY,
            catalog_type VARCHAR(50) NOT NULL,
            value VARCHAR(255) NOT NULL,
            parent_value VARCHAR(255),
            sort_order INT DEFAULT 0,
            is_active BOOLEAN DEFAULT TRUE,
            created_at TIMESTAMP DEFAULT NOW(),
            UNIQUE(catalog_type, value)
        )
    """))
    print("Table created.")

    # 2. Define catalog types and their source columns
    CATALOGS = {
        'marca':        "SELECT DISTINCT marca FROM itam.assets WHERE marca IS NOT NULL AND TRIM(marca) != ''",
        'modelo':       "SELECT DISTINCT modelo, marca FROM itam.assets WHERE modelo IS NOT NULL AND TRIM(modelo) != ''",
        'proveedor':    "SELECT DISTINCT proveedor FROM itam.assets WHERE proveedor IS NOT NULL AND TRIM(proveedor) != ''",
        'ubicacion':    "SELECT DISTINCT ubicacion FROM itam.assets WHERE ubicacion IS NOT NULL AND TRIM(ubicacion) != ''",
        'categoria':    "SELECT DISTINCT categoria FROM itam.assets WHERE categoria IS NOT NULL AND TRIM(categoria) != ''",
        'departamento': "SELECT DISTINCT departamento FROM itam.assets WHERE departamento IS NOT NULL AND TRIM(departamento) != ''",
        'puesto':       "SELECT DISTINCT assigned_position FROM itam.assets WHERE assigned_position IS NOT NULL AND TRIM(assigned_position) != ''",
        'persona':      "SELECT DISTINCT assigned_to FROM itam.assets WHERE assigned_to IS NOT NULL AND TRIM(assigned_to) != ''",
        'os':           "SELECT DISTINCT os_name FROM itam.assets WHERE os_name IS NOT NULL AND TRIM(os_name) != ''",
        'ram':          "SELECT DISTINCT ram FROM itam.assets WHERE ram IS NOT NULL AND TRIM(ram) != ''",
        'cpu':          "SELECT DISTINCT cpu FROM itam.assets WHERE cpu IS NOT NULL AND TRIM(cpu) != ''",
        'cpu_gen':      "SELECT DISTINCT cpu_generation::TEXT FROM itam.assets WHERE cpu_generation IS NOT NULL",
        'storage':      "SELECT DISTINCT storage_1 FROM itam.assets WHERE storage_1 IS NOT NULL AND TRIM(storage_1) != '' UNION SELECT DISTINCT storage_2 FROM itam.assets WHERE storage_2 IS NOT NULL AND TRIM(storage_2) != ''",
        'antivirus':    "SELECT DISTINCT antivirus FROM itam.assets WHERE antivirus IS NOT NULL AND TRIM(antivirus) != ''",
    }

    # Extra catalogs not directly from columns but useful
    EXTRA_STATIC = {
        'status': ['ACTIVO','INACTIVO','DAÑADO','BAJA','EN BODEGA','EN TRANSITO','SIN ASIGNAR','PERDIDO','VENDIDO','OBSOLETO'],
        'ownership': ['COMPRADO','RENTADO','DONADO'],
        'scope': ['OPERATIVO','EDUCATIVO'],
        'resolucion': ['720p','1080p','2MP','4MP','5MP','4K UHD','8MP'],
        'capacidad_va': ['500 VA','700 VA','900 VA','1000 VA','1200 VA','1500 VA','2000 VA','3000 VA'],
        'pulgadas': ['15"','17"','19"','21"','24"','27"','32"','40"','43"','50"','55"','65"','75"'],
        'lumenes': ['2000','2500','3000','3500','4000','5000'],
        'print_type': ['Blanco y Negro','Color','Multifuncional'],
        'camera_type': ['BALA','DOMO','PTZ','NVR','DVR','TURRET'],
        'health_status': ['SALUDABLE','ATENCION_PRONTO','CRITICO','PLAN_REEMPLAZO','DADO_DE_BAJA'],
    }

    total = 0
    # Clear existing
    db.execute(text("DELETE FROM itam.catalog_options"))

    # Dynamic from DB
    for cat_type, sql in CATALOGS.items():
        rows = db.execute(text(sql)).fetchall()
        for i, row in enumerate(rows):
            val = str(row[0]).strip()
            parent = str(row[1]).strip() if len(row) > 1 else None
            if not val:
                continue
            try:
                db.execute(text("""
                    INSERT INTO itam.catalog_options (catalog_type, value, parent_value, sort_order)
                    VALUES (:type, :val, :parent, :order)
                    ON CONFLICT (catalog_type, value) DO NOTHING
                """), {"type": cat_type, "val": val, "parent": parent, "order": i})
                total += 1
            except Exception as e:
                pass

    # Static catalogs
    for cat_type, values in EXTRA_STATIC.items():
        for i, val in enumerate(values):
            try:
                db.execute(text("""
                    INSERT INTO itam.catalog_options (catalog_type, value, sort_order)
                    VALUES (:type, :val, :order)
                    ON CONFLICT (catalog_type, value) DO NOTHING
                """), {"type": cat_type, "val": val, "order": i})
                total += 1
            except:
                pass

    print(f"Inserted {total} catalog options.")

    # Show summary
    summary = db.execute(text("""
        SELECT catalog_type, COUNT(*) FROM itam.catalog_options 
        GROUP BY catalog_type ORDER BY catalog_type
    """)).fetchall()
    print("\nCatalog summary:")
    for s in summary:
        print(f"  {s[0]}: {s[1]} options")

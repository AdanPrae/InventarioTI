from sqlalchemy import create_engine, text
engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')
with engine.connect() as conn:
    conn.execute(text("""
        INSERT INTO itam.acciones_correctivas_catalogo (nombre, descripcion, activo) VALUES
        ('Limpieza Física Interna', 'Remoción de polvo y limpieza de componentes internos', TRUE),
        ('Limpieza Lógica / Optimización', 'Eliminación de temporales, malware y optimización de SO', TRUE),
        ('Formateo de Sistema Operativo', 'Reinstalación limpia del SO', TRUE),
        ('Instalación de Software', 'Instalación de paquetería y software especializado', TRUE),
        ('Actualización de Memoria RAM', 'Sustitución o agregado de módulos RAM', TRUE),
        ('Cambio de Unidad de Almacenamiento', 'Sustitución de HDD a SSD o reemplazo por fallo', TRUE),
        ('Cambio de Batería', 'Sustitución de batería interna o externa', TRUE),
        ('Cambio de Teclado', 'Sustitución de teclado integrado de laptop', TRUE),
        ('Cambio de Pantalla', 'Sustitución de display LCD/LED', TRUE),
        ('Revisión General / Diagnóstico', 'Diagnóstico general de hardware y software', TRUE)
        ON CONFLICT DO NOTHING;
    """))
    conn.commit()
    print('Catálogo de acciones poblado.')

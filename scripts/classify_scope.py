from sqlalchemy import create_engine, text

engine = create_engine('postgresql://postgres:Pr0y3ct0r0bt1@localhost/postgres')

with engine.begin() as db:
    assets = db.execute(text("SELECT id, ubicacion, departamento, extra->>'categoria_equipo' as cat_eq, extra->>'programa_asociado' as prog FROM itam.assets")).fetchall()
    
    operativo = 0
    educativo = 0
    
    for a in assets:
        id_ = a[0]
        ubi = str(a[1] or '').lower()
        depto = str(a[2] or '').lower()
        cat_eq = str(a[3] or '').lower()
        prog = str(a[4] or '').lower()
        
        # Rule check
        is_edu = False
        
        if 'educativ' in cat_eq or 'educativ' in depto or 'educativ' in prog or 'educativ' in ubi:
            is_edu = True
        elif 'primaria' in prog or 'preescolar' in prog or 'kokone' in prog or 'rehilete' in prog:
            is_edu = True
        elif 'aula' in ubi or 'lab' in ubi or 'computo' in ubi:
            # wait, 'equipos_computo_operativos' has computo
            if 'operativ' not in cat_eq and 'operativ' not in prog:
                # it's a bit fuzzy, let's be strict:
                pass
                
        # Default fallback by cat_eq if explicit
        if 'educativ' in cat_eq:
            is_edu = True
        elif 'operativ' in cat_eq:
            is_edu = False
        
        # some known ones
        if 'venta' in prog or 'salud' in prog or 'comedor' in prog or 'direccion' in prog or 'administracion' in prog:
            is_edu = False
            
        scope = 'EDUCATIVO' if is_edu else 'OPERATIVO'
        
        db.execute(text("UPDATE itam.assets SET scope_type = :scope WHERE id = :id"), {"scope": scope, "id": id_})
        
        if scope == 'EDUCATIVO': educativo += 1
        else: operativo += 1

    print(f"Clasificacin completada. OPERATIVOS: {operativo}, EDUCATIVOS: {educativo}")

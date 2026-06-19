from sqlalchemy import create_engine, text

DB_HOST = "localhost"
DB_PORT = "5432"
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASSWORD = "Pr0y3ct0r0bt1"


def get_engine():
    conn_str = (
        f"postgresql+psycopg2://{DB_USER}:{DB_PASSWORD}"
        f"@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    )
    return create_engine(conn_str, future=True)


def main():
    engine = get_engine()

    with engine.begin() as conn:

        # 1) Resolver alertas que ya no aplican
        conn.execute(text("""
            UPDATE itam.alerts al
            SET is_active = FALSE,
                resolved_at = CURRENT_TIMESTAMP
            WHERE al.alert_type = 'HEALTH_WARNING'
              AND al.is_active = TRUE
              AND NOT EXISTS (
                SELECT 1 FROM itam.asset_health ah
                WHERE ah.asset_id = al.asset_id
                  AND ah.health_status IN ('CRITICO', 'PLAN_REEMPLAZO')
              )
        """))

        conn.execute(text("""
            UPDATE itam.alerts al
            SET is_active = FALSE,
                resolved_at = CURRENT_TIMESTAMP
            WHERE al.alert_type = 'WARRANTY_EXPIRING'
              AND al.is_active = TRUE
              AND NOT EXISTS (
                SELECT 1 FROM itam.warranties w
                WHERE w.asset_id = al.asset_id
                  AND w.end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days'
              )
        """))

        conn.execute(text("""
            UPDATE itam.alerts al
            SET is_active = FALSE,
                resolved_at = CURRENT_TIMESTAMP
            WHERE al.alert_type = 'MISSING_DATA'
              AND al.is_active = TRUE
              AND EXISTS (
                SELECT 1 FROM itam.asset_health ah
                WHERE ah.asset_id = al.asset_id
              )
        """))

        # 2) Alertas de health (CRITICO / PLAN_REEMPLAZO)
        conn.execute(text("""
            INSERT INTO itam.alerts (asset_id, alert_type, severity, title, message)
            SELECT
                ah.asset_id,
                'HEALTH_WARNING',
                CASE
                    WHEN ah.health_status = 'CRITICO' THEN 'CRITICAL'
                    WHEN ah.health_status = 'PLAN_REEMPLAZO' THEN 'WARNING'
                    ELSE 'INFO'
                END,
                'Equipo con salud comprometida',
                'Estado: ' || ah.health_status ||
                ' | Score: ' || ah.health_score ||
                ' | Edad: ' || ah.age_years || ' años' ||
                ' | ' || COALESCE(ah.recommendation, 'Sin recomendación')
            FROM itam.asset_health ah
            WHERE ah.health_status IN ('CRITICO', 'PLAN_REEMPLAZO')
            ON CONFLICT (asset_id, alert_type, title) DO UPDATE
                SET message = EXCLUDED.message,
                    severity = EXCLUDED.severity,
                    is_active = TRUE,
                    resolved_at = NULL
        """))

        # 3) Alertas de garantía próxima a vencer (30 días)
        conn.execute(text("""
            INSERT INTO itam.alerts (asset_id, alert_type, severity, title, message)
            SELECT
                w.asset_id,
                'WARRANTY_EXPIRING',
                CASE
                    WHEN w.end_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'CRITICAL'
                    ELSE 'WARNING'
                END,
                'Garantía próxima a vencer',
                'La garantía vence el ' || w.end_date::text
            FROM itam.warranties w
            WHERE w.end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '30 days'
            ON CONFLICT (asset_id, alert_type, title) DO UPDATE
                SET message = EXCLUDED.message,
                    severity = EXCLUDED.severity,
                    is_active = TRUE,
                    resolved_at = NULL
        """))

        # 4) Alertas por datos faltantes (sin purchase_date o sin política)
        conn.execute(text("""
            INSERT INTO itam.alerts (asset_id, alert_type, severity, title, message)
            SELECT
                a.id,
                'MISSING_DATA',
                'INFO',
                'Datos incompletos para cálculo de salud',
                CASE
                    WHEN a.purchase_date IS NULL AND lp.id IS NULL
                        THEN 'Falta fecha de compra y política de ciclo de vida.'
                    WHEN a.purchase_date IS NULL
                        THEN 'Falta fecha de compra.'
                    WHEN lp.id IS NULL
                        THEN 'No hay política de ciclo de vida para la categoría.'
                    ELSE 'Datos insuficientes.'
                END
            FROM itam.assets a
            LEFT JOIN itam.lifecycle_policies lp ON lp.category_id = a.category_id
            LEFT JOIN itam.asset_health ah ON ah.asset_id = a.id
            WHERE a.status NOT IN ('BAJA', 'VENDIDO', 'PERDIDO')
              AND ah.asset_id IS NULL
            ON CONFLICT (asset_id, alert_type, title) DO NOTHING
        """))

        # 5) Alertas por activos DANADO
        conn.execute(text("""
            INSERT INTO itam.alerts (asset_id, alert_type, severity, title, message)
            SELECT
                a.id,
                'ASSET_DAMAGED',
                'WARNING',
                'Activo reportado como dañado',
                'El activo tiene status DANADO. Requiere revisión o baja.'
            FROM itam.assets a
            WHERE a.status = 'DANADO'
            ON CONFLICT (asset_id, alert_type, title) DO NOTHING
        """))

        # Resumen
        result = conn.execute(text("""
            SELECT alert_type, severity, COUNT(*) AS total
            FROM itam.alerts
            WHERE is_active = TRUE
            GROUP BY alert_type, severity
            ORDER BY alert_type, severity
        """)).fetchall()

    print("\n========== RESUMEN ALERTAS ACTIVAS ==========")
    for row in result:
        print(f"  {row[0]:<20} {row[1]:<10} {row[2]}")
    print("=============================================")


if __name__ == "__main__":
    main()
from datetime import date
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


def calculate_health_score(purchase_date, useful_life_years: int):
    """
    Calcula health score de 0 a 100 con base en fecha de compra
    y vida útil esperada.
    """
    if not purchase_date or not useful_life_years or useful_life_years <= 0:
        return {
            "health_score": None,
            "health_status": "SIN_DATOS",
            "age_years": None,
            "used_ratio": None,
            "recommendation": "No hay datos suficientes para calcular salud."
        }

    today = date.today()
    age_days = (today - purchase_date).days
    age_years = round(age_days / 365.25, 2)

    used_ratio = age_years / useful_life_years
    remaining_ratio = max(0, 1 - used_ratio)
    health_score = round(max(0, min(100, remaining_ratio * 100)), 2)

    if used_ratio >= 1:
        health_status = "CRITICO"
        recommendation = "El equipo ya superó su vida útil. Reemplazo urgente."
    elif used_ratio >= 0.8:
        health_status = "PLAN_REEMPLAZO"
        recommendation = "El equipo está cerca del fin de vida. Planear reemplazo."
    elif used_ratio >= 0.6:
        health_status = "OBSERVACION"
        recommendation = "El equipo aún opera, pero debe monitorearse."
    else:
        health_status = "SALUDABLE"
        recommendation = "El equipo está dentro de su vida útil esperada."

    return {
        "health_score": health_score,
        "health_status": health_status,
        "age_years": age_years,
        "used_ratio": round(used_ratio, 2),
        "recommendation": recommendation
    }


def main():
    engine = get_engine()

    query = text("""
        SELECT
            a.id AS asset_id,
            a.purchase_date,
            c.name AS category_name,
            lp.useful_life_years
        FROM itam.assets a
        JOIN itam.categories c ON c.id = a.category_id
        LEFT JOIN itam.lifecycle_policies lp ON lp.category_id = a.category_id
        WHERE a.status <> 'BAJA'
    """)

    upsert = text("""
        INSERT INTO itam.asset_health (
            asset_id,
            health_score,
            health_status,
            age_years,
            review_date,
            recommendation
        )
        VALUES (
            :asset_id,
            :health_score,
            :health_status,
            :age_years,
            CURRENT_DATE,
            :recommendation
        )
        ON CONFLICT (asset_id)
        DO UPDATE SET
            health_score = EXCLUDED.health_score,
            health_status = EXCLUDED.health_status,
            age_years = EXCLUDED.age_years,
            review_date = EXCLUDED.review_date,
            recommendation = EXCLUDED.recommendation
    """)

    total = 0
    calculados = 0
    sin_datos = 0

    with engine.begin() as conn:
        rows = conn.execute(query).mappings().all()

        for row in rows:
            total += 1

            result = calculate_health_score(
                purchase_date=row["purchase_date"],
                useful_life_years=row["useful_life_years"]
            )

            if result["health_score"] is None:
                sin_datos += 1
                continue

            conn.execute(upsert, {
                "asset_id": row["asset_id"],
                "health_score": result["health_score"],
                "health_status": result["health_status"],
                "age_years": result["age_years"],
                "recommendation": result["recommendation"]
            })
            calculados += 1

    print("========== RESUMEN HEALTH ==========")
    print(f"Activos revisados : {total}")
    print(f"Health calculado  : {calculados}")
    print(f"Sin datos         : {sin_datos}")
    print("====================================")


if __name__ == "__main__":
    main()
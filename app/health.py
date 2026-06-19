from datetime import date


def calculate_health_score(purchase_date, useful_life_years: int):
    """
    Calcula health score de 0 a 100 con base en la fecha de compra
    y la vida útil esperada.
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
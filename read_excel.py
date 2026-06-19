import pandas as pd
df = pd.read_excel(r'D:\SistemasNuevos\InventarioTI\data\BD AVANCE PRESUPUESTAL 2026.xlsx', sheet_name='INTEGRAL')
with open(r'D:\SistemasNuevos\InventarioTI\excel_out.txt', 'w', encoding='utf-8') as f:
    for i in range(15):
        f.write(str(df.iloc[i].tolist()) + '\n')

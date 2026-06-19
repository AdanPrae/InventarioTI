# Diccionario de Datos del ERP — `INV_TIM_LIMPIO_ERP.xlsx`

Esquema relacional documentado por tabla. Una tabla por cada hoja del archivo Excel.

**Convenciones**
- `id_equipo` es la **clave primaria sintética** de cada tabla.
- Las claves marcadas como **FK lógica** indican relación conceptual con un catálogo, sin restricción FK física, para evitar inventar relaciones que el archivo no soporta explícitamente.
- Los tipos `BOOLEAN` aceptan NULL para representar `REQUIERE_VERIFICACION`.
- Las columnas marcadas con **⚠ Requiere confirmación de tipo de dato** contienen datos mixtos o ambiguos.

## Tabla: `equipos_computo_operativos`
_Filas: 100 · Columnas: 49_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `usuario_asignado` | VARCHAR(150) |  |
| 5 | `Puesto_Posicion` | VARCHAR(100) | FK lógica → cat_puestos. (Único caso de columna con CamelCase heredado del archivo; convendría normalizar a `puesto_posicion`.) |
| 6 | `programa_asociado` | VARCHAR(80) | FK lógica → cat_programas |
| 7 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 8 | `nombre_equipo` | VARCHAR(120) |  |
| 9 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 10 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 11 | `modelo` | VARCHAR(120) |  |
| 12 | `fecha_adquisicion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 13 | `sistema_operativo` | VARCHAR(200) |  |
| 14 | `ram` | VARCHAR(200) |  |
| 15 | `procesador` | VARCHAR(200) |  |
| 16 | `generacion_procesador` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `almacenamiento_1` | VARCHAR(200) |  |
| 18 | `almacenamiento_2` | VARCHAR(200) |  |
| 19 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 20 | `arrendamiento` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 21 | `antiguedad_anios` | VARCHAR(200) |  |
| 22 | `tiene_garantia` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 23 | `fecha_fin_garantia` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 24 | `tiene_seguro` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 25 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 26 | `requiere_mantenimiento` | VARCHAR(200) |  |
| 27 | `comentarios` | TEXT |  |
| 28 | `actualizado_por` | VARCHAR(50) |  |
| 29 | `fecha_actualizacion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 30 | `mac_lan` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 31 | `mac_wifi` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 32 | `licencia_so` | VARCHAR(200) |  |
| 33 | `licencia_office` | VARCHAR(200) |  |
| 34 | `antivirus` | VARCHAR(200) |  |
| 35 | `acceso_anydesk` | VARCHAR(200) |  |
| 36 | `contrasena_anydesk` | VARCHAR(200) |  |
| 37 | `fecha_envio` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 38 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 39 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 40 | `enlace_factura` | VARCHAR(500) | URL |
| 41 | `unnamed_363` | VARCHAR(200) | ⚠ **Requiere confirmación de propósito** — columna sin encabezado original; todos los valores son 'REQUIERE_VERIFICACION'. Se conserva por la regla de no omitir campos. |
| 42 | `unnamed_364` | VARCHAR(200) | ⚠ **Requiere confirmación de propósito** — columna sin encabezado original; todos los valores son 'REQUIERE_VERIFICACION'. Se conserva por la regla de no omitir campos. |
| 43 | `categoria_dispositivo` | VARCHAR(40) | Enum: Laptop, Desktop, AIO, MacBook, iMac/Mac, All-in-One |
| 44 | `dominio_ad_unido` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 45 | `cifrado_disco` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 46 | `firewall_local_activo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 47 | `gpu_dedicada` | VARCHAR(200) |  |
| 48 | `tipo_conexion_red` | VARCHAR(200) |  |
| 49 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `equipos_computo_educativos`
_Filas: 44 · Columnas: 47_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `usuario_asignado` | VARCHAR(150) |  |
| 5 | `Puesto_Posicion` | VARCHAR(100) | FK lógica → cat_puestos. (Único caso de columna con CamelCase heredado del archivo; convendría normalizar a `puesto_posicion`.) |
| 6 | `programa_asociado` | VARCHAR(80) | FK lógica → cat_programas |
| 7 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 8 | `nombre_equipo` | VARCHAR(120) |  |
| 9 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 10 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 11 | `modelo` | VARCHAR(120) |  |
| 12 | `fecha_adquisicion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 13 | `sistema_operativo` | VARCHAR(200) |  |
| 14 | `ram` | VARCHAR(200) |  |
| 15 | `procesador` | VARCHAR(200) |  |
| 16 | `generacion_procesador` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `almacenamiento_1` | VARCHAR(200) |  |
| 18 | `almacenamiento_2` | VARCHAR(200) |  |
| 19 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 20 | `arrendamiento` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 21 | `antiguedad_anios` | VARCHAR(200) |  |
| 22 | `tiene_garantia` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 23 | `fecha_fin_garantia` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 24 | `tiene_seguro` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 25 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 26 | `requiere_mantenimiento` | VARCHAR(200) |  |
| 27 | `comentarios` | TEXT |  |
| 28 | `actualizado_por` | VARCHAR(50) |  |
| 29 | `fecha_actualizacion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 30 | `mac_lan` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 31 | `mac_wifi` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 32 | `licencia_so` | VARCHAR(200) |  |
| 33 | `licencia_office` | VARCHAR(200) |  |
| 34 | `antivirus` | VARCHAR(200) |  |
| 35 | `acceso_anydesk` | VARCHAR(200) |  |
| 36 | `contrasena_anydesk` | VARCHAR(200) |  |
| 37 | `fecha_envio` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 38 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 39 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 40 | `enlace_factura` | VARCHAR(500) | URL |
| 41 | `categoria_dispositivo` | VARCHAR(40) | Enum: Laptop, Desktop, AIO, MacBook, iMac/Mac, All-in-One |
| 42 | `dominio_ad_unido` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 43 | `cifrado_disco` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 44 | `firewall_local_activo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 45 | `gpu_dedicada` | VARCHAR(200) |  |
| 46 | `tipo_conexion_red` | VARCHAR(200) |  |
| 47 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `equipos_computo_cctv`
_Filas: 2 · Columnas: 45_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `ubicacion_fisica` | VARCHAR(200) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `nombre_equipo` | VARCHAR(120) |  |
| 7 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 8 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 9 | `modelo` | VARCHAR(120) |  |
| 10 | `fecha_adquisicion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 11 | `sistema_operativo` | VARCHAR(200) |  |
| 12 | `ram` | VARCHAR(200) |  |
| 13 | `procesador` | VARCHAR(200) |  |
| 14 | `generacion_procesador` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `almacenamiento_1` | VARCHAR(200) |  |
| 16 | `almacenamiento_2` | VARCHAR(200) |  |
| 17 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 18 | `arrendamiento` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 19 | `antiguedad_anios` | VARCHAR(200) |  |
| 20 | `tiene_garantia` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 21 | `fecha_fin_garantia` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 22 | `tiene_seguro` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 23 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 24 | `requiere_mantenimiento` | VARCHAR(200) |  |
| 25 | `comentarios` | TEXT |  |
| 26 | `actualizado_por` | VARCHAR(50) |  |
| 27 | `fecha_actualizacion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 28 | `mac_lan` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 29 | `mac_wifi` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 30 | `licencia_so` | VARCHAR(200) |  |
| 31 | `licencia_office` | VARCHAR(200) |  |
| 32 | `antivirus` | VARCHAR(200) |  |
| 33 | `acceso_anydesk` | VARCHAR(200) |  |
| 34 | `contrasena_anydesk` | VARCHAR(200) |  |
| 35 | `fecha_envio` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 36 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 37 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 38 | `enlace_factura` | VARCHAR(500) | URL |
| 39 | `categoria_dispositivo` | VARCHAR(40) | Enum: Laptop, Desktop, AIO, MacBook, iMac/Mac, All-in-One |
| 40 | `dominio_ad_unido` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 41 | `cifrado_disco` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 42 | `firewall_local_activo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 43 | `gpu_dedicada` | VARCHAR(200) |  |
| 44 | `tipo_conexion_red` | VARCHAR(200) |  |
| 45 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `equipo_computo_remoto`
_Filas: 3 · Columnas: 45_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `programa_asociado` | VARCHAR(80) | FK lógica → cat_programas |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `nombre_equipo` | VARCHAR(120) |  |
| 7 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 8 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 9 | `modelo` | VARCHAR(120) |  |
| 10 | `fecha_adquisicion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 11 | `sistema_operativo` | VARCHAR(200) |  |
| 12 | `ram` | VARCHAR(200) |  |
| 13 | `procesador` | VARCHAR(200) |  |
| 14 | `generacion_procesador` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `almacenamiento_1` | VARCHAR(200) |  |
| 16 | `almacenamiento_2` | VARCHAR(200) |  |
| 17 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 18 | `arrendamiento` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 19 | `antiguedad_anios` | VARCHAR(200) |  |
| 20 | `tiene_garantia` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 21 | `fecha_fin_garantia` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 22 | `tiene_seguro` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 23 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 24 | `requiere_mantenimiento` | VARCHAR(200) |  |
| 25 | `comentarios` | TEXT |  |
| 26 | `actualizado_por` | VARCHAR(50) |  |
| 27 | `fecha_actualizacion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 28 | `mac_lan` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 29 | `mac_wifi` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 30 | `licencia_so` | VARCHAR(200) |  |
| 31 | `licencia_office` | VARCHAR(200) |  |
| 32 | `antivirus` | VARCHAR(200) |  |
| 33 | `acceso_anydesk` | VARCHAR(200) |  |
| 34 | `contrasena_anydesk` | VARCHAR(200) |  |
| 35 | `fecha_envio` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 36 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 37 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 38 | `enlace_factura` | VARCHAR(500) | URL |
| 39 | `categoria_dispositivo` | VARCHAR(40) | Enum: Laptop, Desktop, AIO, MacBook, iMac/Mac, All-in-One |
| 40 | `dominio_ad_unido` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 41 | `cifrado_disco` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 42 | `firewall_local_activo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 43 | `gpu_dedicada` | VARCHAR(200) |  |
| 44 | `tipo_conexion_red` | VARCHAR(200) |  |
| 45 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `equipos_computo_videoconf`
_Filas: 2 · Columnas: 45_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `programa_asociado` | VARCHAR(80) | FK lógica → cat_programas |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `nombre_equipo` | VARCHAR(120) |  |
| 7 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 8 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 9 | `modelo` | VARCHAR(120) |  |
| 10 | `fecha_adquisicion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 11 | `sistema_operativo` | VARCHAR(200) |  |
| 12 | `ram` | VARCHAR(200) |  |
| 13 | `procesador` | VARCHAR(200) |  |
| 14 | `generacion_procesador` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `almacenamiento_1` | VARCHAR(200) |  |
| 16 | `almacenamiento_2` | VARCHAR(200) |  |
| 17 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 18 | `arrendamiento` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 19 | `antiguedad_anios` | VARCHAR(200) |  |
| 20 | `tiene_garantia` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 21 | `fecha_fin_garantia` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 22 | `tiene_seguro` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 23 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 24 | `requiere_mantenimiento` | VARCHAR(200) |  |
| 25 | `comentarios` | TEXT |  |
| 26 | `actualizado_por` | VARCHAR(50) |  |
| 27 | `fecha_actualizacion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 28 | `mac_lan` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 29 | `mac_wifi` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 30 | `licencia_so` | VARCHAR(200) |  |
| 31 | `licencia_office` | VARCHAR(200) |  |
| 32 | `antivirus` | VARCHAR(200) |  |
| 33 | `acceso_anydesk` | VARCHAR(200) |  |
| 34 | `contrasena_anydesk` | VARCHAR(200) |  |
| 35 | `fecha_envio` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 36 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 37 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 38 | `enlace_factura` | VARCHAR(500) | URL |
| 39 | `categoria_dispositivo` | VARCHAR(40) | Enum: Laptop, Desktop, AIO, MacBook, iMac/Mac, All-in-One |
| 40 | `dominio_ad_unido` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 41 | `cifrado_disco` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 42 | `firewall_local_activo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 43 | `gpu_dedicada` | VARCHAR(200) |  |
| 44 | `tipo_conexion_red` | VARCHAR(200) |  |
| 45 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `bodega_equipos_computo`
_Filas: 18 · Columnas: 43_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `nombre_equipo` | VARCHAR(120) |  |
| 7 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 8 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 9 | `modelo` | VARCHAR(120) |  |
| 10 | `fecha_adquisicion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 11 | `sistema_operativo` | VARCHAR(200) |  |
| 12 | `ram` | VARCHAR(200) |  |
| 13 | `procesador` | VARCHAR(200) |  |
| 14 | `generacion_procesador` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `almacenamiento_1` | VARCHAR(200) |  |
| 16 | `almacenamiento_2` | VARCHAR(200) |  |
| 17 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 18 | `antiguedad_anios` | VARCHAR(200) |  |
| 19 | `tiene_garantia` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 20 | `fecha_fin_garantia` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 21 | `tiene_seguro` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 22 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 23 | `requiere_mantenimiento` | VARCHAR(200) |  |
| 24 | `comentarios` | TEXT |  |
| 25 | `actualizado_por` | VARCHAR(50) |  |
| 26 | `fecha_actualizacion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 27 | `mac_lan` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 28 | `mac_wifi` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 29 | `licencia_so` | VARCHAR(200) |  |
| 30 | `licencia_office` | VARCHAR(200) |  |
| 31 | `antivirus` | VARCHAR(200) |  |
| 32 | `acceso_anydesk` | VARCHAR(200) |  |
| 33 | `contrasena_anydesk` | VARCHAR(200) |  |
| 34 | `fecha_envio` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 35 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 36 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 37 | `categoria_dispositivo` | VARCHAR(40) | Enum: Laptop, Desktop, AIO, MacBook, iMac/Mac, All-in-One |
| 38 | `dominio_ad_unido` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 39 | `cifrado_disco` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 40 | `firewall_local_activo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 41 | `gpu_dedicada` | VARCHAR(200) |  |
| 42 | `tipo_conexion_red` | VARCHAR(200) |  |
| 43 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `tablets_educativas`
_Filas: 120 · Columnas: 23_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `numero_tablet` | INTEGER |  |
| 5 | `nombre_equipo` | VARCHAR(120) |  |
| 6 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 7 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 8 | `modelo` | VARCHAR(120) |  |
| 9 | `sistema_operativo` | VARCHAR(200) |  |
| 10 | `programa_asociado` | VARCHAR(80) | FK lógica → cat_programas |
| 11 | `anio_adquisicion` | SMALLINT |  |
| 12 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 13 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 14 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 15 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 16 | `enlace_factura` | VARCHAR(500) | URL |
| 17 | `imei` | VARCHAR(200) |  |
| 18 | `numero_telefono_sim` | VARCHAR(200) |  |
| 19 | `cifrado_dispositivo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 20 | `mdm_inscrito` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 21 | `version_so_actual` | VARCHAR(200) |  |
| 22 | `bateria_porcentaje_salud` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 23 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `tablets_operativas`
_Filas: 40 · Columnas: 23_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `numero_tablet` | INTEGER |  |
| 5 | `nombre_equipo` | VARCHAR(120) |  |
| 6 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 7 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 8 | `modelo` | VARCHAR(120) |  |
| 9 | `sistema_operativo` | VARCHAR(200) |  |
| 10 | `programa_asociado` | VARCHAR(80) | FK lógica → cat_programas |
| 11 | `anio_adquisicion` | SMALLINT |  |
| 12 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 13 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 14 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 15 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 16 | `enlace_factura` | VARCHAR(500) | URL |
| 17 | `imei` | VARCHAR(200) |  |
| 18 | `numero_telefono_sim` | VARCHAR(200) |  |
| 19 | `cifrado_dispositivo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 20 | `mdm_inscrito` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 21 | `version_so_actual` | VARCHAR(200) |  |
| 22 | `bateria_porcentaje_salud` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 23 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `camaras`
_Filas: 169 · Columnas: 29_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `ubicacion_fisica` | VARCHAR(200) |  |
| 10 | `canal_puerto` | VARCHAR(200) |  |
| 11 | `equipo_conectado` | VARCHAR(200) |  |
| 12 | `anio_adquisicion` | SMALLINT |  |
| 13 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 14 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 15 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 16 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 17 | `enlace_factura` | VARCHAR(500) | URL |
| 18 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 19 | `mac_address` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 20 | `resolucion_mp` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 21 | `tipo_lente` | VARCHAR(200) |  |
| 22 | `vision_nocturna` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 23 | `distancia_ir_metros` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 24 | `audio_integrado` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 25 | `tipo_conexion` | VARCHAR(200) |  |
| 26 | `protocolo` | VARCHAR(200) |  |
| 27 | `proteccion_ip66` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 28 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 29 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `dvr`
_Filas: 15 · Columnas: 26_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `ubicacion_fisica` | VARCHAR(200) |  |
| 10 | `anio_adquisicion` | SMALLINT |  |
| 11 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 12 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 13 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 14 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 15 | `total_canales` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 16 | `canales_ocupados` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `canales_disponibles` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 18 | `capacidad_disco_tb` | DECIMAL(6,2) |  |
| 19 | `tipo_grabacion` | VARCHAR(200) |  |
| 20 | `dias_retencion_video` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 21 | `acceso_remoto` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 22 | `usuario_admin` | VARCHAR(60) |  |
| 23 | `protocolo_camaras` | VARCHAR(200) |  |
| 24 | `version_firmware` | VARCHAR(200) |  |
| 25 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 26 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `nvr`
_Filas: 1 · Columnas: 26_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `ubicacion_fisica` | VARCHAR(200) |  |
| 10 | `anio_adquisicion` | SMALLINT |  |
| 11 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 12 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 13 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 14 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 15 | `total_canales` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 16 | `canales_ocupados` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `canales_disponibles` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 18 | `capacidad_disco_tb` | DECIMAL(6,2) |  |
| 19 | `tipo_grabacion` | VARCHAR(200) |  |
| 20 | `dias_retencion_video` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 21 | `acceso_remoto` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 22 | `usuario_admin` | VARCHAR(60) |  |
| 23 | `protocolo_camaras` | VARCHAR(200) |  |
| 24 | `version_firmware` | VARCHAR(200) |  |
| 25 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 26 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `servidores`
_Filas: 4 · Columnas: 47_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `usuario_asignado` | VARCHAR(150) |  |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 6 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 7 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 8 | `modelo` | VARCHAR(120) |  |
| 9 | `fecha_adquisicion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 10 | `sistema_operativo` | VARCHAR(200) |  |
| 11 | `ram` | VARCHAR(200) |  |
| 12 | `procesador` | VARCHAR(200) |  |
| 13 | `generacion_procesador` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 14 | `almacenamiento_1` | VARCHAR(200) |  |
| 15 | `almacenamiento_2` | VARCHAR(200) |  |
| 16 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 17 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 18 | `requiere_mantenimiento` | VARCHAR(200) |  |
| 19 | `tipo_usuario` | VARCHAR(50) |  |
| 20 | `actualizado_por` | VARCHAR(50) |  |
| 21 | `mac_lan` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 22 | `licencia_so` | VARCHAR(200) |  |
| 23 | `licencia_office` | VARCHAR(200) |  |
| 24 | `antivirus` | VARCHAR(200) | ⚠ **Requiere confirmación de tipo de dato** — todos los valores contienen 'CPMT-NWN5-3PA2-VS5V-5PFW' que aparenta ser una license key, no el nombre del antivirus. |
| 25 | `fecha_envio` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 26 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 27 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 28 | `enlace_factura` | VARCHAR(500) | URL |
| 29 | `unidades_rack` | VARCHAR(200) |  |
| 30 | `tipo_servidor` | VARCHAR(200) |  |
| 31 | `ram_gb_max` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 32 | `tipo_ram` | VARCHAR(200) |  |
| 33 | `interfaces_red_gbe` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 34 | `gestion_remota` | VARCHAR(200) |  |
| 35 | `redundancia_psu_disponible` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 36 | `cantidad_cpu_max` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 37 | `cores_max` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 38 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 39 | `hostname` | VARCHAR(100) |  |
| 40 | `dominio_ad` | VARCHAR(200) |  |
| 41 | `rol_servidor` | VARCHAR(200) |  |
| 42 | `hipervisor` | VARCHAR(200) |  |
| 43 | `capacidad_almacenamiento_tb` | DECIMAL(6,2) |  |
| 44 | `tipo_almacenamiento` | VARCHAR(200) |  |
| 45 | `cantidad_discos` | VARCHAR(200) |  |
| 46 | `raid_config` | VARCHAR(200) |  |
| 47 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `fuentes_poder`
_Filas: 3 · Columnas: 21_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `ubicacion_fisica` | VARCHAR(200) |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `anio_adquisicion` | SMALLINT |  |
| 12 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 13 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 14 | `voltaje_entrada_vac` | VARCHAR(200) |  |
| 15 | `voltaje_salida_vdc` | VARCHAR(200) |  |
| 16 | `corriente_amperios` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `potencia_watts` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 18 | `tipo_fuente` | VARCHAR(200) |  |
| 19 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 20 | `equipo_alimentado` | TEXT |  |
| 21 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `controladoras_red`
_Filas: 2 · Columnas: 22_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `ubicacion_fisica` | VARCHAR(200) |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `anio_adquisicion` | SMALLINT |  |
| 12 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 13 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 14 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 15 | `version_software_controladora` | VARCHAR(200) |  |
| 16 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 17 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 18 | `version_firmware` | VARCHAR(200) |  |
| 19 | `aps_administrados` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 20 | `switches_administrados` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 21 | `usuario_admin` | VARCHAR(60) |  |
| 22 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `access_points`
_Filas: 31 · Columnas: 27_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `ubicacion_fisica` | VARCHAR(200) |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `anio_adquisicion` | SMALLINT |  |
| 12 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 13 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 14 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 15 | `wifi_standard` | VARCHAR(200) |  |
| 16 | `bandas_frecuencia` | VARCHAR(200) |  |
| 17 | `velocidad_max_mbps` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 18 | `es_poe` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 19 | `tipo_montaje` | VARCHAR(200) |  |
| 20 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 21 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 22 | `mac_address` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 23 | `ssid_principal` | VARCHAR(200) |  |
| 24 | `ssid_invitados` | VARCHAR(200) |  |
| 25 | `controladora_asociada` | VARCHAR(200) |  |
| 26 | `firmware_version` | VARCHAR(200) | ⚠ Requiere confirmación de tipo de dato |
| 27 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `switches`
_Filas: 25 · Columnas: 32_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `ubicacion_fisica` | VARCHAR(200) |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `anio_adquisicion` | SMALLINT |  |
| 12 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 13 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 14 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 15 | `tipo_switch` | VARCHAR(200) |  |
| 16 | `es_administrable` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 17 | `total_puertos` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 18 | `total_puertos_poe` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 19 | `total_puertos_sfp` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 20 | `velocidad_puertos` | VARCHAR(200) |  |
| 21 | `presupuesto_poe_watts` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 22 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 23 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 24 | `gateway` | VARCHAR(45) |  |
| 25 | `mascara_subred` | VARCHAR(45) |  |
| 26 | `vlan_management` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 27 | `puertos_ocupados` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 28 | `puertos_disponibles` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 29 | `dispositivos_conectados_por_puerto` | TEXT |  |
| 30 | `firmware_version` | VARCHAR(200) | ⚠ Requiere confirmación de tipo de dato |
| 31 | `usuario_admin` | VARCHAR(60) |  |
| 32 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `firewalls`
_Filas: 6 · Columnas: 32_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `ubicacion_fisica` | VARCHAR(200) |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `anio_adquisicion` | SMALLINT |  |
| 12 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 13 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 14 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 15 | `interfaces_wan` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 16 | `interfaces_lan` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `interfaces_dmz` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 18 | `interfaces_poe` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 19 | `total_interfaces_ge` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 20 | `throughput_firewall_gbps` | DECIMAL(6,2) |  |
| 21 | `throughput_ips_mbps` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 22 | `throughput_ngfw_mbps` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 23 | `wifi_integrado` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 24 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 25 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 26 | `version_firmware` | VARCHAR(200) |  |
| 27 | `vpn_sitio_a_sitio_activo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 28 | `tuneles_vpn_activos` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 29 | `tipo_licencia` | VARCHAR(200) |  |
| 30 | `fecha_vencimiento_licencia` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 31 | `usuario_admin` | VARCHAR(60) |  |
| 32 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `pantallas`
_Filas: 16 · Columnas: 20_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `usuario_asignado` | VARCHAR(150) |  |
| 10 | `anio_adquisicion` | SMALLINT |  |
| 11 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 12 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 13 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 14 | `tamano_pulgadas` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `resolucion` | VARCHAR(200) |  |
| 16 | `tipo_panel` | VARCHAR(200) |  |
| 17 | `entradas_video` | VARCHAR(200) |  |
| 18 | `equipo_conectado_actual` | VARCHAR(200) |  |
| 19 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 20 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `monitores`
_Filas: 30 · Columnas: 21_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 5 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 6 | `modelo` | VARCHAR(120) |  |
| 7 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 8 | `usuario_asignado` | VARCHAR(150) |  |
| 9 | `anio_adquisicion` | SMALLINT |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 12 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 13 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 14 | `tamano_pulgadas` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `resolucion` | VARCHAR(200) |  |
| 16 | `tipo_panel` | VARCHAR(200) |  |
| 17 | `entradas_video` | VARCHAR(200) |  |
| 18 | `equipo_conectado_actual` | VARCHAR(200) |  |
| 19 | `tasa_refresco_hz` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 20 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 21 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `proyectores`
_Filas: 13 · Columnas: 21_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 5 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 6 | `modelo` | VARCHAR(120) |  |
| 7 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 8 | `usuario_asignado` | VARCHAR(150) |  |
| 9 | `anio_adquisicion` | SMALLINT |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 12 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 13 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 14 | `tamano_pulgadas` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `resolucion` | VARCHAR(200) |  |
| 16 | `tipo_panel` | VARCHAR(200) |  |
| 17 | `entradas_video` | VARCHAR(200) |  |
| 18 | `equipo_conectado_actual` | VARCHAR(200) |  |
| 19 | `lumenes` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 20 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 21 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `impresoras`
_Filas: 35 · Columnas: 24_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `anio_adquisicion` | SMALLINT |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 12 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 13 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 14 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 15 | `tecnologia_impresion` | VARCHAR(200) |  |
| 16 | `color_monocromatica` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 17 | `tiene_red_ethernet` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 18 | `tiene_wifi` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 19 | `tiene_duplex_automatico` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 20 | `protocolo_impresion` | VARCHAR(200) |  |
| 21 | `contador_paginas_actual` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 22 | `consumibles_compatibles` | TEXT |  |
| 23 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 24 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `no_break`
_Filas: 37 · Columnas: 24_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `anio_adquisicion` | SMALLINT |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 12 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 13 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 14 | `enlace_factura` | VARCHAR(500) | URL |
| 15 | `capacidad_va` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 16 | `capacidad_watts` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `tiempo_respaldo_minutos` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 18 | `numero_tomas` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 19 | `tipo_tecnologia` | VARCHAR(200) |  |
| 20 | `estado_bateria` | VARCHAR(200) |  |
| 21 | `fecha_ultimo_test_bateria` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 22 | `equipos_protegidos` | TEXT |  |
| 23 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 24 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `reguladores`
_Filas: 33 · Columnas: 22_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 6 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 7 | `modelo` | VARCHAR(120) |  |
| 8 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 9 | `anio_adquisicion` | SMALLINT |  |
| 10 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 11 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 12 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 13 | `capacidad_va` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 14 | `capacidad_watts` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `tiempo_respaldo_minutos` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 16 | `numero_tomas` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `tipo_tecnologia` | VARCHAR(200) |  |
| 18 | `estado_bateria` | VARCHAR(200) |  |
| 19 | `fecha_ultimo_test_bateria` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 20 | `equipos_protegidos` | TEXT |  |
| 21 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 22 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `ups`
_Filas: 5 · Columnas: 23_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 4 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 5 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 6 | `modelo` | VARCHAR(120) |  |
| 7 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 8 | `ubicacion_fisica` | VARCHAR(200) |  |
| 9 | `estatus` | VARCHAR(40) | Enum: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| 10 | `anio_adquisicion` | SMALLINT |  |
| 11 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 12 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 13 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 14 | `capacidad_va` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 15 | `capacidad_watts` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 16 | `tiempo_respaldo_minutos` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 17 | `numero_tomas` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 18 | `tipo_tecnologia` | VARCHAR(200) |  |
| 19 | `estado_bateria` | VARCHAR(200) |  |
| 20 | `fecha_ultimo_test_bateria` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 21 | `equipos_protegidos` | TEXT |  |
| 22 | `fuente_especificaciones` | VARCHAR(500) | URL |
| 23 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

## Tabla: `bajas`
_Filas: 57 · Columnas: 48_

| # | Columna | Tipo SQL | Notas |
|---|---------|----------|-------|
| 1 | `id_equipo` | VARCHAR(20) PRIMARY KEY |  |
| 2 | `categoria_equipo` | VARCHAR(50) NOT NULL | FK lógica → cat_categorias_equipo |
| 3 | `usuario_asignado` | VARCHAR(150) |  |
| 4 | `nombre_equipo` | VARCHAR(120) |  |
| 5 | `numero_serie` | VARCHAR(80) | Considerar UNIQUE por categoría_equipo |
| 6 | `oficina_cdc` | VARCHAR(50) NOT NULL | FK lógica → cat_oficinas_cdc |
| 7 | `marca` | VARCHAR(60) | FK lógica → cat_marcas |
| 8 | `modelo` | VARCHAR(120) |  |
| 9 | `fecha_adquisicion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 10 | `sistema_operativo` | VARCHAR(200) |  |
| 11 | `ram` | VARCHAR(200) |  |
| 12 | `procesador` | VARCHAR(200) |  |
| 13 | `generacion_procesador` | INTEGER | Tras limpieza; el archivo aún contiene 'REQUIERE_VERIFICACION' como string |
| 14 | `almacenamiento_1` | VARCHAR(200) |  |
| 15 | `tipo_equipo` | VARCHAR(60) | FK lógica → cat_tipos_equipo |
| 16 | `programa_asociado` | VARCHAR(80) | FK lógica → cat_programas |
| 17 | `departamento` | VARCHAR(80) | FK lógica → cat_departamentos |
| 18 | `estatus` | VARCHAR(80) | ⚠ **Requiere confirmación de tipo de dato** — mezcla de estatus (BAJA), departamentos (TI), puestos (LIDER TI), ubicaciones (Casa_Niños_3, SALA DE COMPUTO). El propósito original es ambiguo. |
| 19 | `tipo_activo` | VARCHAR(20) | Enum: COMPRADO, DONADO, RENTADO |
| 20 | `arrendamiento` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 21 | `antiguedad_anios` | VARCHAR(200) |  |
| 22 | `tiene_garantia` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 23 | `fecha_fin_garantia` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 24 | `tiene_seguro` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 25 | `direccion_ip` | VARCHAR(45) | IPv4/IPv6/DHCP; algunos servidores tienen IP con comas (192,168,…) → corregir |
| 26 | `requiere_mantenimiento` | VARCHAR(200) |  |
| 27 | `tipo_usuario` | VARCHAR(50) |  |
| 28 | `comentarios` | TEXT |  |
| 29 | `actualizado_por` | VARCHAR(50) |  |
| 30 | `fecha_actualizacion` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 31 | `mac_lan` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 32 | `mac_wifi` | VARCHAR(17) | Formato AA:BB:CC:DD:EE:FF; normalizar a mayúsculas |
| 33 | `licencia_so` | VARCHAR(200) |  |
| 34 | `licencia_office` | VARCHAR(200) |  |
| 35 | `antivirus` | VARCHAR(200) |  |
| 36 | `acceso_anydesk` | VARCHAR(200) |  |
| 37 | `contrasena_anydesk` | VARCHAR(200) |  |
| 38 | `fecha_envio` | DATE | Algunas filas contienen 'REQUIERE_VERIFICACION'; tras limpieza → DATE |
| 39 | `proveedor` | VARCHAR(100) | FK lógica → cat_proveedores |
| 40 | `costo` | DECIMAL(12,2) | Tras limpieza; el archivo contiene mezcla de números y 'REQUIERE_VERIFICACION' |
| 41 | `enlace_factura` | VARCHAR(500) | URL |
| 42 | `categoria_dispositivo` | VARCHAR(40) | Enum: Laptop, Desktop, AIO, MacBook, iMac/Mac, All-in-One |
| 43 | `dominio_ad_unido` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 44 | `cifrado_disco` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 45 | `firewall_local_activo` | BOOLEAN | SI/NO → TRUE/FALSE; NULL si REQUIERE_VERIFICACION |
| 46 | `gpu_dedicada` | VARCHAR(200) |  |
| 47 | `tipo_conexion_red` | VARCHAR(200) |  |
| 48 | `fecha_carga_erp` | TIMESTAMP NOT NULL |  |

---

## ⚠ Columnas con propósito o tipo de dato ambiguo

Las siguientes columnas requieren validación manual antes de aplicar tipado estricto:

| Tabla | Columna | Razón |
|-------|---------|-------|
| `equipos_computo_operativos` | `unnamed_363` | Columna sin nombre original ni datos válidos |
| `equipos_computo_operativos` | `unnamed_364` | Columna sin nombre original ni datos válidos |
| `servidores` | `antivirus` | Contiene license key en lugar de nombre de antivirus |
| `bajas` | `estatus` | Mezcla de estados, puestos y ubicaciones |

---

## Tablas catálogo recomendadas (para FK físicas)

Antes de aplicar restricciones FK, se sugiere crear estos catálogos a partir de los valores únicos (ya homologados):

| Catálogo | Origen |
|----------|--------|
| `cat_oficinas_cdc` | Valores únicos de `oficina_cdc` (post-homologación) |
| `cat_proveedores` | Valores únicos de `proveedor` |
| `cat_marcas` | Valores únicos de `marca` |
| `cat_tipos_equipo` | Valores únicos de `tipo_equipo` |
| `cat_categorias_equipo` | Lista cerrada (25 categorías = 25 hojas) |
| `cat_programas` | Valores únicos de `programa_asociado` |
| `cat_puestos` | Valores únicos de `Puesto_Posicion` |
| `cat_estatus` | Lista cerrada: ACTIVO, INACTIVO, BAJA, EN BODEGA, EN TRANSITO, DAÑADO, SIN ASIGNAR |
| `cat_tipos_activo` | Lista cerrada: COMPRADO, DONADO, RENTADO |

> **Aclaración explícita (regla de veracidad):** No se han creado claves foráneas físicas entre tablas operativas (p.ej. `dvr` ↔ `camaras`, `controladoras_red` ↔ `access_points`) porque el archivo no contiene IDs explícitos que vinculen los registros, solo etiquetas de texto como `'DVR1'` o `'DVR2'` que pueden duplicarse entre oficinas. Esa relación física requiere validación manual.
# Manual Técnico de Arquitectura y Desarrollo - ITAM
### Sistema de Gestión de Activos de TI, Control de Bóveda y Conciliación de Gastos
**Cliente:** PROYECTO ROBERTO · FUNDACIÓN AMPARO
**Versión:** 1.0.0
**Fecha:** Junio de 2026

---

## 1. Introducción y Propósito del Sistema

El sistema **ITAM (IT Asset Management)** es una plataforma web integral diseñada para la gestión física y financiera de la infraestructura de tecnologías de la información de la organización. Su propósito es digitalizar el inventario de hardware y software, automatizar los planes de mantenimiento preventivo y correctivo, encriptar credenciales críticas institucionales y automatizar la conciliación mensual de facturas/comprobantes de gastos mediante la integración de la API de Google Gemini y Odoo ERP.

---

## 2. Arquitectura de Software y Tecnologías

El sistema utiliza una arquitectura desacoplada en tres capas (Cliente, Servidor, Base de Datos):

```mermaid
graph TD
    subgraph Cliente (Frontend)
        React[React 19 / Vite] --> Tailwind[TailwindCSS v4]
        React --> Recharts[Recharts]
        React --> Dnd[@hello-pangea/dnd]
        React --> jsPDF[jsPDF & AutoTable]
    end

    subgraph Servidor (Backend)
        FastAPI[FastAPI / Python 3] --> SQLAlchemy[SQLAlchemy ORM]
        FastAPI --> Gemini[Google Gemini 1.5 Flash API]
        FastAPI --> Odoo[Odoo XML-RPC Client]
        FastAPI --> Cryptography[cryptography Fernet / AES-256]
        FastAPI --> SatClient[SAT public SOAP Client]
    end

    subgraph Datos (PostgreSQL)
        Postgres[(PostgreSQL 15)]
    end

    React -- HTTPS / JSON --> FastAPI
    FastAPI -- SQL queries --> Postgres
```

### Stack de Componentes Técnicos

1. **Frontend (Capa de Presentación)**:
   - **React 19** con empaquetador **Vite** para compilación rápida.
   - **TailwindCSS v4** para el sistema de diseño visual responsivo y moderno.
   - **React Router Dom 7** para el enrutamiento de vistas.
   - **Recharts** para tableros interactivos de KPIs y ejecución de presupuestos.
   - **@hello-pangea/dnd** para el tablero Kanban dinámico (Drag-and-Drop) de órdenes de servicio.
   - **jsPDF y jsPDF-AutoTable** para generación local en el cliente de reportes técnicos descargables en PDF.
   - **qrcode** para la renderización dinámica de códigos QR descargables en PNG.

2. **Backend (Capa de Aplicación)**:
   - **FastAPI** (Python 3) por su alto rendimiento asíncrono y auto-documentación OpenAPI.
   - **Uvicorn** como servidor de desarrollo y producción ASGI.
   - **SQLAlchemy** como ORM para mapeo objeto-relacional y ejecución de sentencias raw SQL seguras mediante parámetros parametrizados.
   - **Pandas y openpyxl** para el procesamiento de matrices financieras y la inyección automatizada de rembolsos en plantillas de Excel con macros (`.xlsm`).
   - **cryptography (Fernet)** para el cifrado simétrico robusto de contraseñas.
   - **google-generativeai** para la lectura mediante inteligencia artificial de tickets/recibos en formato PDF sin estructura.

3. **Base de Datos**:
   - **PostgreSQL 15** bajo el esquema de base de datos `itam`, garantizando aislamiento de tablas respecto a otros sistemas corporativos en la misma base de datos.

---

## 3. Estructura del Proyecto (Estructura de Directorios)

```text
InventarioTI/
├── backend/
│   ├── app/
│   │   ├── routers/            # Modulos y endpoints del API
│   │   │   ├── alerts.py       # Alertas de vida util y red
│   │   │   ├── assets.py       # CRUD e inventario de activos TI
│   │   │   ├── auth.py         # JWT Tokens, bcrypt y RBAC
│   │   │   ├── budget.py       # CRUD y cargas de presupuesto
│   │   │   ├── catalogs.py     # Catalogos dinamicos, marcas, ubicaciones, logo
│   │   │   ├── dashboard.py    # KPIs e importaciones de contabilidad
│   │   │   ├── expenses.py     # XML CFDI, PDF Gemini, Excel Macros y Odoo
│   │   │   ├── maintenance.py  # Kanban, checklists, programaciones, PDF report
│   │   │   ├── refacciones.py  # Catalogo de refacciones
│   │   │   ├── services.py     # (Placeholder)
│   │   │   ├── software.py     # (Placeholder)
│   │   │   └── vault.py        # Encriptacion de credenciales (Bóveda)
│   │   ├── database.py         # Sesion SQLAlchemy y get_db
│   │   ├── main.py             # Registro de routers, CORS y static uploads
│   │   ├── models.py           # Modelos ORM (opcional, queries en raw)
│   │   └── schemas/            # Schemas Pydantic
│   ├── uploads/                # Archivos estaticos subidos (evidencias, logos)
│   └── requirements.txt        # Dependencias de Python
│
├── frontend/
│   ├── src/
│   │   ├── components/         # Componentes UI reutilizables
│   │   │   ├── Sidebar.jsx     # Navegacion lateral con RBAC
│   │   │   ├── AssetModal.jsx  # Formulario del inventario
│   │   │   ├── maintenance/    # Componentes del modulo de mantenimiento
│   │   │   │   ├── AccionesPanel.jsx
│   │   │   │   ├── CalendarioMantenimiento.jsx
│   │   │   │   ├── ChecklistPanel.jsx
│   │   │   │   ├── EvidenciasPanel.jsx
│   │   │   │   ├── FamiliasChecklistsView.jsx
│   │   │   │   ├── GarantiasView.jsx
│   │   │   │   ├── HistorialView.jsx
│   │   │   │   ├── KanbanBoard.jsx
│   │   │   │   ├── MaintenanceDashboard.jsx
│   │   │   │   ├── OrdenModal.jsx
│   │   │   │   ├── QRGenerator.jsx
│   │   │   │   ├── RefaccionesPanel.jsx
│   │   │   │   └── ReportePDF.jsx
│   │   │   ├── refacciones/
│   │   │   │   └── RefaccionModal.jsx
│   │   │   └── vault/
│   │   │       ├── BulkShareModal.jsx
│   │   │       ├── CredentialDetail.jsx
│   │   │       ├── CredentialModal.jsx
│   │   │       └── VaultUnlockModal.jsx
│   │   ├── pages/              # Paginas completas de la aplicacion
│   │   │   ├── Alerts.jsx
│   │   │   ├── Assets.jsx
│   │   │   ├── Budget.jsx
│   │   │   ├── BudgetDashboard.jsx
│   │   │   ├── Catalogs.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Expenses.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Maintenance.jsx
│   │   │   ├── Refacciones.jsx
│   │   │   └── Vault.jsx
│   │   ├── services/
│   │   │   └── api.js          # Instancia central de Axios e Interceptors JWT
│   │   ├── App.jsx             # Enrutamiento de vistas y control de Login
│   │   ├── index.css           # Estilos base
│   │   └── main.jsx            # Punto de entrada de React
│   └── package.json            # Scripts de compilacion y dependencias node
```

---

## 4. Diseño de Base de Datos (Esquema `itam`)

Todas las tablas operan bajo la firma de base de datos relacional PostgreSQL en el esquema `itam`.

```mermaid
erDiagram
    users ||--o{ ordenes_mantenimiento : "asigna/cierra"
    assets ||--o{ ordenes_mantenimiento : "recibe"
    assets ||--o{ garantias_equipo : "tiene"
    assets ||--o{ historial_equipo : "registra"
    familias_mantenimiento ||--o{ plantillas_checklist : "define"
    familias_mantenimiento ||--o{ familia_categoria_map : "asocia_categorias"
    ordenes_mantenimiento ||--o{ checklist_orden : "contiene"
    ordenes_mantenimiento ||--o{ refacciones_orden : "consume"
    ordenes_mantenimiento ||--o{ acciones_correctivas_orden : "realiza"
    ordenes_mantenimiento ||--o{ evidencias_orden : "adjunta"
    refacciones_inventario ||--o{ refacciones_orden : "provee"
    vaults ||--o{ vault_credentials : "contiene"
    vault_credentials ||--o{ credential_shares : "comparte"
    accounts ||--o{ budgets : "presupuesta"
    accounts ||--o{ expenses : "contabiliza"
```

### Mapeo de Tablas Principales

#### `itam.users`
Almacena las identidades y los permisos granulares de acceso (RBAC).
- `id` (SERIAL, PK)
- `username` (VARCHAR, UNIQUE)
- `password_hash` (VARCHAR): Contraseña encriptada en Bcrypt.
- `role` (VARCHAR): Rol del usuario (e.g. 'ADMIN', 'ANALISTA').
- `full_name` (VARCHAR): Nombre del colaborador.
- `is_active` (BOOLEAN): Estado del usuario.
- Permisos granulares: `can_create`, `can_edit`, `can_delete`, `can_view` (BOOLEAN).
- Módulos accesibles: `mod_dashboard`, `mod_assets`, `mod_catalogs`, `mod_budget`, `mod_expenses`, `mod_alerts`, `mod_vault`, `mod_maintenance` (BOOLEAN).

#### `itam.assets`
La tabla central de equipos y activos de tecnologías de la información.
- `id` (SERIAL, PK)
- `asset_tag` (VARCHAR, UNIQUE): Código autogenerado e.g. `EQU-00001`, `TAB-00001`, `SER-00001`.
- `asset_name`, `serial_number`, `status` (Operativo, En mantenimiento, De Baja, etc.)
- Campos técnicos: `hostname`, `os_name`, `ram`, `cpu`, `cpu_generation`, `storage_1`, `storage_2`, `ip_address`, `mac_lan`, `mac_wifi`, `anydesk_id`, `anydesk_password` (sin cifrar para soporte inmediato).
- Campos financieros: `purchase_date`, `purchase_cost`, `costo_mantenimiento_acumulado` (NUMERIC).
- Campos clasificatorios: `categoria`, `ubicacion`, `marca`, `modelo`, `proveedor`, `departamento`, `program`, `tipo_uso_equipo` (Administrativo / Educativo).

#### `itam.ordenes_mantenimiento`
Gestión de incidentes y preventivos.
- `id` (SERIAL, PK)
- `folio` (VARCHAR, UNIQUE): Estructura autogenerada `ORD-YYYY-XXXXX`.
- `equipo_id` (INTEGER, FK -> `itam.assets.id`)
- `tipo_servicio` (VARCHAR: preventivo, correctivo, garantia)
- `estado` (VARCHAR: abierta, en_diagnostico, en_proceso, en_espera_refaccion, cerrada, cancelada)
- `prioridad` (VARCHAR: baja, media, alta, critica)
- `diagnostico_inicial`, `diagnostico_final` (TEXT)
- `analista_asignado_id`, `analista_realizo_id`, `analista_cerro_id` (FKs -> `itam.users`)
- `orden_origen_id` (FK -> `itam.ordenes_mantenimiento`): Usado en series recurrentes.
- `fecha_programada` (DATE)
- `costo_mano_obra`, `costo_refacciones`, `costo_externo`, `costo_total` (NUMERIC)

#### `itam.checklist_orden`
Items de checklist específicos asociados a una orden de servicio.
- `id` (SERIAL, PK)
- `orden_id` (FK -> `itam.ordenes_mantenimiento`)
- `item_nombre` (VARCHAR): e.g. "Limpieza interna de componentes".
- `estado` (VARCHAR: pendiente, realizado, no_aplica, requiere_correccion)
- `notas` (TEXT)

#### `itam.refacciones_inventario`
Catálogo y stock de repuestos disponibles en TI.
- `id` (SERIAL, PK)
- `codigo_interno` (VARCHAR)
- `nombre`, `categoria` (VARCHAR)
- `stock_actual`, `stock_minimo` (INTEGER)
- `costo_unitario` (NUMERIC)
- `ubicacion` (VARCHAR)

#### `itam.refacciones_orden`
Refacciones reservadas o aplicadas en un mantenimiento específico.
- `id` (SERIAL, PK)
- `orden_id` (FK -> `itam.ordenes_mantenimiento`)
- `refaccion_inventario_id` (FK -> `itam.refacciones_inventario`): Si proviene de stock.
- `nombre` (VARCHAR): Texto plano (por si se compra externamente y no está en catálogo).
- `cantidad` (INTEGER)
- `costo_unitario`, `costo_total` (NUMERIC)
- `estado` (VARCHAR: reservada, aplicada, devuelta)

---

## 5. Módulos Core y Flujos Técnicos

### 5.1. Mantenimiento Preventivo Recurrente

El algoritmo de generación automática crea órdenes en el calendario programadas a 2 años a partir de la fecha seleccionada.

```mermaid
sequenceDiagram
    participant Frontend
    participant API as Backend (maintenance.py)
    participant DB as Base de Datos

    Frontend->>API: POST /maintenance/programar { equipo_id, fecha_inicio, tipo_servicio }
    API->>DB: Obtiene categoria del equipo
    DB-->>API: Categoria (e.g. "LAPTOP")
    Note over API: Mapea Categoria a Frecuencia en Meses<br/>LAPTOP => 6 meses<br/>SERVIDOR => 3 meses<br/>REGULADOR => 12 meses
    Note over API: Calcula array de fechas espaciadas por la frecuencia<br/>dentro del límite de 2 años (relativedelta)
    loop Para cada Fecha calculada
        API->>DB: Genera Folio y crea Orden en estado 'programada'
    end
    Note over API: Vincula las órdenes subsecuentes mediante<br/>orden_origen_id = ID de la primera orden
    API->>DB: Commit Transacción
    API-->>Frontend: JSON { status: ok, generadas: N, frecuencia_meses: M }
```

#### Reglas de Negocio del Programador de Calendario:
- **Exclusión de Equipos Educativos:** Cumpliendo con la política de la organización, los equipos clasificados con `tipo_uso_equipo = 'Educativo'` tienen prohibida la programación preventiva automática. Si se intenta realizar, el endpoint arroja una excepción HTTP 400.
- **Cancelación/Eliminación en Cadena:** Si una orden con recurrentes programadas es eliminada, el sistema elimina en cascada todas las órdenes ligadas que tengan `orden_origen_id` igual al ID de la orden borrada, evitando calendarios fantasmas.
- **Notas de Reprogramación:** Al reprogramar una orden (`PUT /maintenance/ordenes/{id}/reprogramar`), el sistema exige un motivo. Este motivo se concatena en el campo `notas` con fecha y hora actual, creando un registro de auditoría histórico e inmutable de por qué se cambió la fecha.

---

### 5.2. Checklists Dinámicos por Familia

Para evitar capturas de checklists genéricos, el sistema implementa **Checklists basados en Plantillas por Categoría**:
1. Al crear una orden, el backend consulta `itam.plantillas_checklist` filtrando por la familia que corresponde a la categoría del equipo (`categoria_nombre` mapeada en `itam.familia_categoria_map`) y el `tipo_servicio` (preventivo o correctivo).
2. Si existe la plantilla, se decodifica el JSONB (`items_json`) y se inserta cada elemento en `itam.checklist_orden` como un registro individual.
3. Si no existe una plantilla, el sistema aplica un fallback de checklists genéricos por código directamente en el router.
4. **Trigger de Orden Correctiva:** En la interfaz de checklist del técnico (`ChecklistPanel.jsx`), si un elemento se marca con el estado `'requiere_correccion'`, se habilita un trigger que notifica al usuario para crear automáticamente una orden de tipo correctivo asociada a esa falla detectada.

---

### 5.3. Bucle de Cierre de Órdenes y Actualización de Activos

El cierre de una orden (`POST /maintenance/ordenes/{id}/cerrar`) es una operación crítica que consolida inventario y costos:

```mermaid
graph TD
    A[Cerrar Orden] --> B[Actualizar stock de refacciones]
    B --> B1[Para cada refacción reservada, descontar de refacciones_inventario y cambiar estado a 'aplicada']
    A --> C[Consolidar Costos]
    C --> C1[Total = refacciones + mano de obra + externos]
    A --> D[Aplicar Mejoras de Hardware al Activo]
    D --> D1[Consultar acciones correctivas con es_mejora_equipo = TRUE]
    D1 --> D2[Si campo es ram, storage_1, storage_2, cpu o os_name, actualizar itam.assets]
    A --> E[Restaurar Activo]
    E --> E1[Restaurar status del activo a su estado previo o Operativo]
    E --> E2[Acumular costo total al campo costo_mantenimiento_acumulado del activo]
    A --> F[Cerrar Ticket]
    F --> F1[Cambiar estado de la orden a 'cerrada' y registrar fecha_cierre y analista]
```

---

### 5.4. Reporte Técnico en PDF y Generación de Códigos QR

- **Reporte PDF (`ReportePDF.jsx`):** Emplea `jspdf` y `jspdf-autotable`. Al presionar "Descargar Reporte PDF", consume los datos consolidados de la orden, descarga el logo de la organización codificado en Base64 desde el endpoint `/catalogs/logo/current`, dibuja las secciones con bordes elegantes en azul corporativo, mapea las refacciones y acciones en tablas estructuradas e integra al final de la página la firma digitalizada del técnico coordinador ("Rubén Adán Zavala Baltazar").
- **Generador de QR (`QRGenerator.jsx`):** Utiliza la biblioteca `qrcode` en React. Genera un QR que apunta dinámicamente a la URL del activo: `http://{servidor_ip}/assets/{equipo_id}`. Permite la visualización rápida del estado físico del equipo por parte de auditores u otros ingenieros escaneando la etiqueta pegada al chasis.

---

### 5.5. Gastos y Reembolsos (Integración de XML-RPC Odoo, XML CFDI y Gemini AI)

El flujo de comprobación de gastos automatiza la lectura de documentos heterogéneos y valida su autenticidad:

```mermaid
graph TD
    A[Subir Documento] --> B{¿Tipo de Archivo?}
    B -- XML (CFDI) --> C[Parsear XML en Frontend/Backend]
    C --> C1[Extraer RFC Emisor, RFC Receptor, UUID, Fecha, Total y Conceptos con ElementTree]
    B -- PDF (Recibo sin XML) --> D[Enviar PDF a API de Google Gemini]
    D --> D1[Gemini 1.5 Flash parsea estructura nativa de PDF y regresa JSON exacto]
    D1 -- Error / Fallback --> D2[pdfplumber extrae texto plano y aplica regex de búsqueda para proveedores comunes: Anthropic, Apple, Hootsuite]
    C1 & D1 & D2 --> E[Mostrar datos al usuario para guardar en itam.expenses]
    E --> F[Petición SOAP al Webservice de Validación del SAT]
    F --> F1[Actualizar sat_status a 'Vigente' o 'Cancelado']
    E --> G[Consultar requisiciones de compra en Odoo mediante XML-RPC]
    G --> G1[Llamar authenticate y search_read en purchase.order del Odoo corporativo]
    G1 --> G2[Vincular folio Odoo al gasto correspondiente]
    E --> H[Exportar a Rembolsos_PRAE 2026.xlsm]
    H --> H1[Cargar plantilla Excel con Macros via openpyxl]
    H1 --> H2[Dividir gastos en Deducibles y No Deducibles y rellenar celdas]
    H2 --> H3[Escribir totalizadores y regresar FileResponse al cliente]
```

#### Detalles de la Integración con SAT SOAP:
El endpoint `/expenses/verify/{expense_id}` realiza un HTTP POST al Webservice oficial del SAT (`https://consultaqr.facturaelectronica.sat.gob.mx/ConsultaCFDIService.svc`). Envía un cuerpo XML SOAP estructurado que contiene la cadena del código impreso del CFDI:
`?re={rfc_emisor}&rr={rfc_receptor}&tt={total}&id={uuid}`
El SAT responde el estatus en tiempo real (`Vigente`, `Cancelado`), el cual es guardado en base de datos para auditorías fiscales.

---

### 5.6. Bóveda Segura de Contraseñas (Vault Cryptography)

El módulo de credenciales (`vault.py`) emplea un modelo de encriptación de dos niveles para garantizar que los datos estén cifrados en reposo, pero que a la vez se puedan compartir de forma segura entre analistas.

#### 1. Estructura de Cifrado y Derivación de Clave
- **Cifrado Simétrico:** Se utiliza el módulo **Fernet** de la librería `cryptography`, el cual implementa de forma estándar **AES-256 en modo CBC** con firmas de autenticidad HMAC-SHA256.
- **Derivación de Clave (KDF):** Se utiliza **PBKDF2HMAC** (PBKDF2 con HMAC-SHA256) configurado con **390,000 iteraciones** y una semilla aleatoria (`salt`) de 32 bytes generada por el sistema por usuario para evitar ataques de diccionario y tablas arcoíris.
- **Clave del Sistema vs Clave del Usuario (Sharing):**
  - Para permitir compartir credenciales con otros usuarios, el campo confidencial se cifra con una clave del sistema (`SYSTEM_MASTER_PASSWORD` combinada con su propio salt de 32 bytes) para que el servidor pueda desencriptar y re-encriptar sin conocer las contraseñas individuales en base de datos.
  - Para autorizar la operación, el usuario está obligado a ingresar su **Contraseña Maestra Personal** en cada sesión (desbloqueo). El backend verifica la firma de esta contraseña maestra personal contra `itam.vault_master_keys` usando Bcrypt. Si es correcta, extrae la credencial descifrada mediante la clave simétrica y la expone en el canal HTTPS temporal.

#### 2. Permisos y Compartición
- Una credencial en la bóveda pertenece a una bóveda (`vaults`).
- Solo el creador de la bóveda o el usuario al que se le comparta la credencial en `itam.credential_shares` con permisos explícitos (`ver` o `editar`) puede consultar o mutar los registros.
- Cada visualización, descifrado ("revelar") o modificación es auditado insertando un registro en la tabla `itam.vault_audit_log` con la dirección IP del analista y marca de tiempo.

---

## 6. Configuración e Instalación (Guía de Despliegue)

### Requisitos del Sistema
- Servidor local o VPS con **Windows** (desarrollado en Windows 10/11) o **Linux**.
- **Python 3.10** o superior instalado.
- **Node.js v18** o superior instalado.
- **PostgreSQL 15** en ejecución local o remota.

### 6.1. Configuración del Backend

1. **Clonar/Ubicar el directorio del proyecto:**
   `cd d:\SistemasNuevos\InventarioTI`

2. **Crear y activar el entorno virtual de Python:**
   ```powershell
   python -m venv venv
   .\venv\Scripts\activate
   ```

3. **Instalar dependencias necesarias:**
   ```powershell
   pip install -r requirements.txt
   ```

4. **Variables de Conexión (Modificar en `backend/app/database.py` si cambian las credenciales de PostgreSQL):**
   ```python
   DB_HOST     = "localhost"
   DB_PORT     = "5432"
   DB_NAME     = "postgres"
   DB_USER     = "postgres"
   DB_PASSWORD = "TuPassword"
   ```

5. **Iniciar el servidor Uvicorn:**
   ```powershell
   cd backend
   uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
   ```
   *Nota: El servidor iniciará exponiendo el puerto `8001` y generará la documentación del API interactiva en `http://localhost:8001/docs`.*

---

### 6.2. Configuración del Frontend

1. **Navegar a la carpeta del frontend:**
   ```powershell
   cd d:\SistemasNuevos\InventarioTI\frontend
   ```

2. **Instalar los paquetes de Node.js:**
   ```powershell
   npm install
   ```

3. **Iniciar el servidor de desarrollo Vite:**
   ```powershell
   npm run dev
   ```
   *Nota: El frontend se ejecutará en el puerto `5173`. Debido a que `api.js` detecta `window.location.hostname` dinámicamente, los usuarios en la misma red local pueden entrar a la IP del servidor (e.g. `http://192.168.30.2:5173`) sin reconfigurar puertos.*

4. **Compilar para producción:**
   ```powershell
   npm run build
   ```
   *Los archivos optimizados se guardarán en la carpeta `dist/` para ser servidos por Nginx o Apache.*

---

### 6.3. Inicialización de la Base de Datos

Para crear las tablas correspondientes e insertar la configuración por defecto de mantenimiento, ejecute los scripts de migración en orden usando el entorno virtual:

```powershell
.\venv\Scripts\python migrate_maintenance.py
.\venv\Scripts\python migrate_refacciones.py
```

---

## 7. Guía de Mantenimiento y Actualizaciones para Programadores

### ¿Cómo agregar una nueva categoría de activos con su prefijo y frecuencia de mantenimiento?

Si la organización adquiere un nuevo tipo de dispositivo (por ejemplo, "DRONES") y se desea que tenga un prefijo único en el inventario (e.g. `DRN-XXXXX`) y planes de mantenimiento recurrentes:

1. **Registrar el Prefijo de Inventario:**
   Abre el archivo [assets.py](file:///d:/SistemasNuevos/InventarioTI/backend/app/routers/assets.py) y dirígete a la función `generate_asset_tag`. Agrega la correspondencia de categoría en el mapa de prefijos:
   ```python
   prefix_map = {
       ...
       "DRON": "DRN",
       "DRONES": "DRN",
   }
   ```

2. **Registrar la Frecuencia en Mantenimiento:**
   Abre el archivo [maintenance.py](file:///d:/SistemasNuevos/InventarioTI/backend/app/routers/maintenance.py) y dirígete a la función `programar_mantenimiento`. En el diccionario `freq_map`, especifica la frecuencia preventiva en meses (por ejemplo, cada 4 meses):
   ```python
   freq_map = {
       ...
       'DRONES': 4,
       'DRON': 4
   }
   ```

3. **Registrar en el Mapeo de Familias (Base de Datos):**
   Para que el sistema de checklists reconozca las plantillas asociadas, agrega la categoría en la tabla de mapeo:
   ```sql
   INSERT INTO itam.familias_mantenimiento (nombre, descripcion, frecuencia_default_dias)
   VALUES ('Drones y Dispositivos Aéreos', 'Drones preventivos', 120);

   INSERT INTO itam.familia_categoria_map (familia_id, categoria_nombre)
   VALUES ((SELECT id FROM itam.familias_mantenimiento WHERE nombre = 'Drones y Dispositivos Aéreos'), 'DRON');
   ```

---

## 8. Diagnóstico de Fallas Comunes

1. **Error CORS en el Navegador:**
   - *Síntoma:* La aplicación frontend no logra conectarse con el API, mostrando errores CORS en la consola de JavaScript.
   - *Causa:* La dirección IP desde la que se accede al frontend no está registrada en la lista de orígenes permitidos en el backend.
   - *Solución:* Abre `backend/app/main.py` y añade tu IP actual en el arreglo `allow_origins` de `CORSMiddleware`.

2. **Falla en el Servicio de Validación del SAT:**
   - *Síntoma:* Error 500 o mensaje de "No se pudo contactar al SAT" al validar gastos.
   - *Causa:* El servidor público del SAT está fuera de servicio o bloqueando peticiones por límite de tasa (Rate Limiting).
   - *Solución:* Reintentar más tarde. El sistema está protegido por try-except y mantendrá el gasto en estado "Error" o "No verificado" sin interrumpir la operación general.

3. **Error "Master key no configurada" en Bóveda:**
   - *Causa:* El usuario actual no ha inicializado su contraseña maestra de desbloqueo personal en el submenú de configuración de Bóveda.
   - *Solución:* Solicitar al usuario entrar al panel de Bóveda, presionar "Configurar Contraseña Maestra" y registrar su clave única de 8 caracteres.

---
*Fin del Manual Técnico. Elaborado para la continuidad operativa de PROYECTO ROBERTO.*

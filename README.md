# Sistema Integral de Gestión de Restaurantes

Frontend React + Vite + Tailwind CSS conectado a Supabase (PostgreSQL, Auth, Storage y Realtime). El proyecto está organizado por etapas y no incluye datos de prueba: los registros que veas en la app provienen únicamente de tu base de datos.

---

## 1. Configuración inicial

### 1.1 Crear el proyecto en Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Abre **SQL Editor** y ejecuta el contenido completo de:

   ```text
   supabase/migrations/0001_initial_schema.sql
   ```

   Ese script crea:

   - Enumeraciones, tablas, llaves primarias/foráneas, restricciones e índices.
   - Triggers de `updated_at`, creación automática de `profiles` y notificaciones.
   - Políticas RLS por rol.
   - Funciones RPC transaccionales para pedidos, turnos, pagos, roles y reportes.
   - Tabla pública `public_queue_board` sincronizada por trigger (sin datos personales, suscribible a Realtime).
   - Bucket de Storage `product-images`.
   - Publicación Realtime de las tablas operativas.

   El script es idempotente: puede ejecutarse más de una vez sin borrar datos reales.

### 1.2 Variables de entorno

Copia `.env.example` como `.env.local`:

```bash
cp .env.example .env.local
```

Completa únicamente:

```env
VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=TU_CLAVE_ANON_O_PUBLISHABLE
```

> Nunca coloques la clave `service_role` en el frontend. Las operaciones sensibles ya están resueltas con funciones `SECURITY DEFINER` y RLS en PostgreSQL.

### 1.3 Instalar y ejecutar

```bash
npm install
npm run dev
```

Build de producción:

```bash
npm run build
npm run preview
```

### 1.4 Crear el primer administrador

1. Regístrate desde `/registro` en la app. La cuenta se crea con rol `mesero`.
2. En Supabase SQL Editor ejecuta:

```sql
select public.promote_to_admin('tu@correo.com');
```

3. Inicia sesión y entra a **Usuarios y roles** para asignar los roles del resto del equipo.

Si tu proyecto tiene activada la confirmación de correo, confirma la cuenta antes de iniciar sesión.

---

## 2. Estructura de carpetas

```text
src/
├── components/
│   ├── forms/          Formularios de productos, pedidos y mesas
│   ├── layout/         Sidebar, Topbar y layout principal
│   └── ui/             Botones, inputs, modales, tablas, badges, estados
├── context/            AuthContext y ToastContext
├── hooks/              useRealtime, useDebounce
├── lib/                Cliente Supabase, constantes y utilidades
├── pages/              Cada pantalla del sistema
├── routes/             Protección de rutas por rol
├── App.jsx             Rutas y lazy loading de páginas
├── main.jsx            Punto de entrada y providers
└── index.css           Tailwind y estilos base

supabase/
└── migrations/
    └── 0001_initial_schema.sql
```

### Archivos principales

| Archivo | Función |
|---|---|
| `src/lib/supabase.js` | Crea el cliente Supabase y valida que existan las variables de entorno. |
| `src/lib/constants.js` | Roles, estados de pedido, modalidades, métodos de pago y badges. |
| `src/lib/utils.js` | Formato de moneda/fechas, CSV, mensajes de error y helpers. |
| `src/context/AuthContext.jsx` | Sesión, perfil, rol, login, registro, logout y verificación de permisos. |
| `src/hooks/useRealtime.js` | Suscripción Realtime con limpieza automática del canal. |
| `src/components/ui/*` | Componentes visuales reutilizables y consistentes. |
| `src/services/*` | Única capa de acceso a Supabase: queries, RPC y Storage. |
| `src/pages/DashboardPage.jsx` | Ventas, pedidos, mesas, gráficos y actividad reciente. |
| `src/pages/ProductsPage.jsx` | CRUD de productos, categorías y complementos + imágenes. |
| `src/pages/OrdersPage.jsx` | Alta de pedidos, filtros, detalle y cambio de estado. |
| `src/pages/TablesPage.jsx` | Mesas, estados en tiempo real y pedidos asociados. |
| `src/pages/KitchenPage.jsx` | KDS con columnas, antigüedad, prioridad y avisos. |
| `src/pages/QueuePage.jsx` | Llamada segura de turnos, espera estimada y acciones. |
| `src/pages/PublicQueuePage.jsx` | Pantalla pública de turnos sin datos personales. |
| `src/pages/ChatPage.jsx` | Conversaciones, mensajes y contador de no leídos. |
| `src/pages/UsersPage.jsx` | Cambio de roles y activación de usuarios. |
| `src/pages/PaymentsPage.jsx` | Cobros por efectivo, tarjeta o transferencia. |
| `src/pages/ReportsPage.jsx` | Reportes por fechas, gráficos y exportación CSV. |

---

## 3. Módulos incluidos

- **Dashboard:** ventas diarias/semanales/mensuales, conteo de pedidos y mesas, productos más vendidos, gráficos Recharts y actividad reciente.
- **Productos y menú:** categorías, complementos, disponibilidad, imagen en Storage y validación de formularios.
- **Pedidos:** múltiples productos, cantidades, observaciones, descuentos, modalidad mesa/recojo/delivery, turno automático e historial.
- **Mesas:** alta/edición/eliminación, estados en tiempo real y consulta de pedidos.
- **Cocina (KDS):** columnas pendiente/preparando/listo, orden por antigüedad y prioridad, sonido y notificación del navegador.
- **Colas:** número de turno diario, código único, hora de ingreso, llamada atómica con `FOR UPDATE SKIP LOCKED`, espera estimada y pantalla pública.
- **Mensajería:** conversaciones individuales y grupales, mensajes en tiempo real, no leídos e historial.
- **Usuarios y roles:** administrador, cajero, cocinero y mesero con rutas protegidas y RLS.
- **Pagos y reportes:** transacciones, ventas por fecha, métodos de pago, top products y CSV.

---

## 4. Operaciones críticas en PostgreSQL

| Función RPC | Propósito |
|---|---|
| `create_order_with_items` | Inserta pedido e ítems en una sola transacción, valida precios/disponibilidad y calcula totales. |
| `issue_queue_ticket` | Genera turnos únicos por día con bloqueo advisory. |
| `call_next_ticket` | Llama al siguiente turno con `FOR UPDATE SKIP LOCKED`: dos trabajadores nunca toman el mismo turno. |
| `complete_ticket` | Marca turno atendido o cancelado de forma segura. |
| `update_order_status` | Cambia estado del pedido, sincroniza cocina, turno y mesa. |
| `register_payment` | Valida montos, inserta pago y actualiza estado de pago. |
| `set_user_role` | Solo administradores pueden cambiar roles. |
| `get_dashboard_stats` / `get_sales_report` | Agregaciones de ventas y productos más vendidos. |

---

## 5. Seguridad

- RLS habilitado en todas las tablas operativas.
- Los escritos sensibles pasan por RPC `SECURITY DEFINER` con validación de rol.
- Los usuarios no pueden cambiar su propio rol: trigger `prevent_role_self_change`.
- El acceso anónimo solo puede leer la tabla `public_queue_board`, que no expone nombres ni teléfonos. Las funciones auxiliares de RLS no son invocables como RPC por `anon`.
- Las suscripciones Realtime se eliminan al desmontar cada componente.
- Las imágenes se suben al bucket `product-images`; solo roles autorizados pueden escribir.

---

## 6. Notas operativas

- La pantalla pública está en `/turnos-publicos`. Lee la tabla de proyección `public_queue_board` (solo código, número, estado y horarios, sin datos personales) y se actualiza por Realtime con un respaldo periódico de 15 segundos.
- El KDS y el panel de colas usan Realtime autenticado sobre `orders`, `order_items` y `queue_tickets`.
- El frontend no simula registros: catálogo, mesas, pedidos, turnos, mensajes y pagos se leen desde Supabase.
- Se aplicó lazy loading por ruta para evitar un bundle inicial innecesariamente pesado.

---

## 7.Estado de etapas

| Etapa | Estado |
|---|---|
| 1. Arquitectura y carpetas | Implementada |
| 2. Base de datos y SQL | Implementada |
| 3. React + Vite + Tailwind + Supabase | Implementada y compilada |
| 4. Autenticación y roles | Implementada |
| 5. Dashboard y módulos administrativos | Implementada |
| 6. Productos, mesas y pedidos | Implementada |
| 7. Cocina y colas | Implementada |
| 8. Mensajería y notificaciones | Implementada |
| 9. Pagos, reportes y estadísticas | Implementada |
| 10. Pruebas y optimización | Build verificado, dependencias de producción sin vulnerabilidades (`npm audit --omit=dev` = 0); falta prueba funcional contra tu proyecto Supabase |

Para la etapa 10, cuando tengas un proyecto Supabase configurado, lo ideal es recorrer este flujo:

1. Promover un usuario a administrador.
2. Crear categoría, producto y mesa.
3. Registrar pedido y verificar turno, notificación y KDS.
4. Llamar turno desde dos pestañas/sesiones para comprobar el bloqueo concurrente.
5. Registrar pago y generar reporte CSV.

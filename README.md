# Flow Inventory · Control de bodega

Catálogo de materiales con fotografía, movimientos de entrada y salida con trazabilidad, y mapa del recinto con cada estante clicable.

Stack: Node 20+ · Express 5 · MongoDB (Mongoose) · Cloudinary para fotos · Render · GitHub.

## Estructura

```
src/
  server.js           Express: API + archivos estáticos
  db.js               Conexión a MongoDB
  middleware.js       Clave de acceso compartida y verificación de BD
  models/             Warehouse, Location, Product, Movement
  routes/             warehouses, locations, products, movements, uploads
  services/storage.js Subida de imágenes (Cloudinary o ./uploads en local)
  seed.js             Datos de ejemplo
public/index.html     Frontend (si no encuentra la API, entra en modo demostración)
render.yaml           Blueprint para Render
```

## Dos vistas

- **Modo completo** (`https://TU-APP.onrender.com/`): resumen, mapa, movimientos, exportación. Para el administrador.
- **Modo bodeguero** (`https://TU-APP.onrender.com/#bodeguero`): vista simple para el levantamiento en terreno. Este es el link que se entrega al bodeguero.
  1. Ve su avance (estantes contados / total) y el plano con estantes verdes (contados) o grises (pendientes).
  2. **Nuevo estante**: foto obligatoria, sector/estante/nivel (el código se arma solo) y, opcional, su lugar en el plano.
  3. Dentro del estante: **Agregar producto aquí** (foto obligatoria, nombre, cantidad con botones − / +; el código se asigna solo: MAT-0001, HER-0001…).
  4. Si escribe un nombre parecido a uno existente, la app avisa **¿Ya está registrado?** para evitar duplicados.
  5. Tocar un producto permite **corregirlo**; si cambia la cantidad queda un movimiento **Ajuste** con la diferencia.
  6. **Marcar estante como contado** (o reabrirlo).
  7. Pestaña **Consultar** para buscar por foto o texto.

## Modelo de datos y equivalencia con NetSuite

| Colección | Qué es | NetSuite |
|---|---|---|
| `warehouses` | Bodega física + foto/croquis del plano | Location (`netsuite.locationId`) |
| `locations` | Sector · Estante · Nivel, con posición en el plano (`map.x/y` en %) y foto | Bin (`code` = Bin Number, `netsuite.binId`) |
| `products` | Material con foto, unidad, mínimo y ubicación | Inventory Item (`netsuite.itemId` / `internalId`) |
| `movements` | Entradas y salidas, inmutables | Inventory Adjustment / Transfer (`netsuite.synced`) |

Reglas importantes:
- **El stock solo cambia con movimientos.** `PATCH /api/products/:id` ignora el campo `stock`.
- Las salidas usan una condición atómica (`stock >= qty`) dentro de una transacción: nunca queda stock negativo aunque dos personas registren al mismo tiempo.
- Las transacciones requieren un replica set. MongoDB Atlas lo trae por defecto (incluido el plan gratuito M0).

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servidor y la BD |
| GET/POST | `/api/warehouses` | Bodegas |
| PATCH | `/api/warehouses/:id` | Editar (p. ej. `planUrl`) |
| GET/POST | `/api/locations?warehouse=` | Ubicaciones |
| PATCH/DELETE | `/api/locations/:id` | Editar / baja lógica |
| GET/POST | `/api/products?q=&location=` | Productos (POST acepta `stock` inicial) |
| PATCH | `/api/products/:id` | Editar datos (no stock) |
| GET/POST | `/api/movements?limit=&product=` | Movimientos |
| POST | `/api/uploads` | Imagen multipart (campo `photo`) → `{ url }`. **Se guarda** en Cloudinary |
| POST | `/api/search/photo` | Foto de consulta. **No se guarda**: se procesa en memoria y se descarta (responde 501 hasta integrar la IA visual) |

### Política de fotos

| Foto | ¿Se guarda? | Dónde |
|---|---|---|
| Producto (registro en catálogo) | Sí | Cloudinary; la URL queda en `products.photoUrl` |
| Estante / ubicación | Sí | Cloudinary; `locations.photoUrl` |
| Plano del recinto | Sí | Cloudinary; `warehouses.planUrl` |
| Consulta de ubicación y stock | **No** | Solo en la pantalla del usuario; se descarta al salir. En el servidor, solo en memoria durante la petición |

Si `APP_ACCESS_KEY` está definida, todas las rutas `/api` (salvo `/health`) exigen el encabezado `x-access-key`. Es una protección mínima mientras no haya login con usuarios.

### Búsqueda por foto (etapa actual, sin IA)

El botón **Buscar coincidencias** compara la foto de consulta con las fotos del catálogo **dentro del navegador**: la foto nunca sale del teléfono.

1. Detecta el color de fondo por los bordes de la imagen, lo descarta y encuadra solo el producto.
2. Calcula un histograma de color, la distribución de color en una grilla 8x8 y un hash de bordes.
3. Combina las tres medidas en un % de parecido y ordena el catálogo.

Umbrales (en `public/index.html`, calibrados con 28 fotos simuladas de celular: 27 aciertos): sobre 75 % = coincidencia; 55–75 % = posible; bajo 55 % = no está en el catálogo. La persona siempre confirma visualmente.

Limitaciones: distingue bien productos de forma o color distinto, pero puede confundir productos casi iguales (dos cables rojos de distinta sección). Para eso servirá la IA visual, que leerá la etiqueta. Las fotos de Cloudinary deben servirse con CORS (Cloudinary lo hace por defecto) para poder analizarlas en el navegador.

## Desarrollo local

```bash
cp .env.example .env      # completa MONGODB_URI
npm install
npm run seed              # opcional: datos de ejemplo
npm run dev               # http://localhost:3000
```

Sin `CLOUDINARY_URL`, en local las fotos se guardan en `./uploads`.

## Despliegue

1. **MongoDB Atlas**: se usa el mismo **Cluster0** de Flow Energy (plan gratuito, un cluster por proyecto). Copia la `MONGODB_URI` del servicio Flow Energy en Render; la app guarda todo en la base separada `flow_inventory` (`MONGODB_DB`), sin tocar `presupuestador_apu`. Las fotos van a Cloudinary para no consumir los 512 MB del plan gratuito.
2. **Cloudinary**: crea una cuenta y copia la variable `CLOUDINARY_URL` del dashboard.
3. **GitHub**: sube este repositorio (el `.gitignore` ya excluye `.env` y `node_modules`).
4. **Render**: *New → Blueprint* → elige el repositorio. Render lee `render.yaml` y te pide `MONGODB_URI`, `CLOUDINARY_URL` y `APP_ACCESS_KEY`.
5. Cada push a `main` despliega solo. Para pruebas, crea una rama `dev` con su propio servicio y su propia base de datos.

## Próximas etapas

- Login con usuarios y roles (reemplaza `APP_ACCESS_KEY`).
- Identificación de productos por foto con IA visual: lee la etiqueta y prellena el formulario; la persona confirma.
- Etiquetas QR por ubicación que abren el estante en la app.
- Sincronización con NetSuite (SuiteTalk REST): definir primero cuál sistema es la fuente de verdad del stock.

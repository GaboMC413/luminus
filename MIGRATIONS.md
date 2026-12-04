# Cómo correr migraciones de base de datos

Las migraciones de Prisma nunca corren automáticamente durante el build de Amplify. Siempre se corren manualmente desde la máquina local del desarrollador (con IP autorizada en el security group).

## Flujo obligatorio

1. Hacer cambios en `apps/platform/prisma/schema.prisma`.
2. Generar la migración localmente:
   ```bash
   npm run db:migrate -w platform -- --name descripcion-del-cambio
   ```
3. Hacer commit del archivo de migración generado en `apps/platform/prisma/migrations/`.
4. Antes de hacer push, correr la migración en producción (desde la raíz del repositorio o en `apps/platform`):
   ```bash
   DATABASE_URL="<prod_url>" npm run db:deploy -w platform
   ```
   *(En PowerShell: `$env:DATABASE_URL="<prod_url>"; npm run db:deploy -w platform`)*
5. Hacer push del código — Amplify hará el build (`db:generate` + `build`) sin tocar la base de datos.

## Orden importante

- **Columna nueva o tabla nueva** → migra primero, luego push del código.
- **Eliminar columna o tabla** → push del código primero, luego migra.

## Por qué

La base de datos RDS (`luminus-base`) no tiene acceso público. Solo puede ser alcanzada desde máquinas con IP autorizada en el security group. Amplify corre los builds fuera de la VPC y no puede conectarse (error `P1001`).

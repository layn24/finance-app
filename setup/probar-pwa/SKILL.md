---
name: probar-pwa
description: Prueba la PWA en un viewport Android con Playwright MCP después de cambios de UI o al cerrar una fase del plan. Úsala cuando se pida "probar la app", "revisar en móvil" o verificar criterios de aceptación visuales.
---

# Probar la PWA en Android (Playwright MCP)

## Requisitos

- Servidor MCP `playwright` conectado (verificar con `/mcp`). Si no aparece, avisar al usuario y detenerse.
- Usar **solo datos de prueba** de Supabase local (`supabase start`). Nunca probar contra producción ni escribir credenciales reales en los pasos.

## Pasos

1. Si no está corriendo, levantar el servidor de desarrollo con `pnpm dev` (por defecto http://localhost:5173).
2. Con Playwright abrir la app y ajustar el viewport a **412×915** (Android típico).
3. Recorrer el flujo principal:
   1. Inicio de sesión (+ código TOTP del usuario de prueba).
   2. Pantalla Inicio: balance, presupuesto y últimos movimientos visibles.
   3. Nuevo movimiento: registrar un gasto de ₡ 1 000 en "Supermercado" y guardar.
   4. Movimientos: el gasto nuevo aparece arriba con el monto correcto.
   5. Presupuesto, Ahorros, Préstamos y Ajustes cargan sin errores.
   6. Cerrar sesión y confirmar que al volver se pide login.
4. En cada pantalla:
   - Revisar mensajes de consola (errores o advertencias).
   - Tomar una captura.
   - Señalar elementos táctiles menores a 44 px, texto cortado o contenido detrás de la barra inferior.
5. Probar también el modo oscuro si está implementado.
6. Repetir capturas de Inicio, Resumen y Movimientos en **768×1024** (tablet), **1280×800** (laptop) y **1920×1080** (PC): en ≥ 1024 px debe verse el menú lateral y no la barra inferior; nada debe estirarse más de ~1280 px ni generar scroll horizontal.

## Reporte

Entregar un resumen corto en español:

- ✅ / ❌ por cada paso del flujo.
- Lista de problemas encontrados con pantalla, descripción y sugerencia de arreglo.
- Errores de consola relevantes (sin incluir tokens, correos ni datos personales).

# Compilación automática del APK de Isla Cuervo

Este proyecto está configurado con **Capacitor** y **GitHub Actions** para generar automáticamente el instalador **APK de Android** cada vez que subes cambios a GitHub.

## Cómo obtener tu APK

1. Sube o sincroniza este repositorio en **GitHub** (en la rama `main` o `master`).
2. Entra a la pestaña **Actions** de tu repositorio en GitHub.
3. Se ejecutará automáticamente el flujo **Build Android APK** (también puedes lanzarlo manualmente con **Run workflow**).
4. Cuando termine, descarga el archivo **`IslaCuervo-debug-apk`** desde la sección **Artifacts**.
5. Descomprime el `.zip`, copia `app-debug.apk` a tu teléfono Android e instálalo (permite *instalar apps desconocidas* si tu móvil lo solicita).

## Releases automáticos por versión

Si creas un tag de versión (por ejemplo `v1.0.0`):

```bash
git tag v1.0.0
git push origin v1.0.0
```

GitHub Actions adjuntará automáticamente `app-debug.apk` en la sección **Releases** del repositorio.

## Modo Híbrido (Web vs. APK)

- **En la web**: el Game Master usa el endpoint `/api/gm-turn` impulsado por IA para interpretar acciones libres con máxima riqueza narrativa.
- **En el APK Android (o sin conexión)**: el juego cambia de forma transparente a un motor de supervivencia local 100% offline que conserva las mismas reglas de peso (15 kg), clima, marea, fauna, heridas, crafteo y las tres rutas de escape (Radio, Balsa oceánica y Baliza).

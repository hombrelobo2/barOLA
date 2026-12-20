# 🍻 barOLA móvil

Versión **individual** de barOLA: una app de Android (APK) para **un solo móvil**, que funciona **sin Internet** y sin servidor. Todo (pedido, tragos y nombres) se guarda en el propio teléfono. No se comparte nada entre móviles.

Misma estética y funciones que la versión web: pedir con desplegables grandes, «➕ Nuevo…» para tragos y nombres, pedido agrupado por bebida con −, + y ✏️, 🍻 pantalla para el barman (no se apaga la pantalla), 🗑️ reset y listas editables.

## 📲 Instalarla en el móvil

1. En el móvil Android abre **https://github.com/hombrelobo2/barOLA/releases/tag/movil** y toca **barOLA-movil.apk** para descargarlo.
   (Mientras no esté en `main`: pestaña **Actions → APK barOLA móvil → la última ejecución → Artifacts → barOLA-movil-apk**. Baja un `.zip` que hay que abrir para sacar el `.apk`; hace falta haber iniciado sesión en GitHub.)
2. Abre el archivo descargado (desde la notificación o desde la app *Archivos → Descargas*).
3. Android avisará de que no deja instalar apps de ese origen: toca **Ajustes**, activa **Permitir de esta fuente** para el navegador (o *Archivos*) y vuelve atrás.
4. Toca **Instalar**. Si sale *Play Protect* diciendo que no conoce la app, toca **Más detalles → Instalar de todas formas**.
5. Aparece **barOLA** con el icono 🍻 en el cajón de apps.

**Actualizar:** descarga el APK nuevo e instálalo encima; los datos se conservan. Solo se pierden si **desinstalas** la app o le borras los datos en *Ajustes → Apps*.

## 🛠️ Cómo está hecha

- `www/`: la app (HTML, CSS y JavaScript, sin librerías). `datos.js` tiene las mismas reglas que el servidor Flask y guarda en `localStorage`.
- Empaquetada con [Capacitor](https://capacitorjs.com) 9 (`android/`). Plugin `@capacitor-community/keep-awake` para que la pantalla del barman no se apague.
- `.github/workflows/apk-movil.yml` compila el APK en GitHub Actions cada vez que cambia `movil/`. En `main` lo publica en la release fija `movil`, así el enlace de descarga no cambia.
- El APK se firma con `android/barola-movil.keystore` (contraseña `barola-movil`), guardada en el repo a propósito: no es un secreto, solo sirve para que cada APK nuevo se pueda instalar encima del anterior.
- La versión se lleva en `VERSION` y en `VERSION` de `www/app.js`.

```bash
cd movil
npm ci && npm test              # pruebas de las reglas del pedido
npx cap sync android            # copia www/ al proyecto Android
cd android && ./gradlew assembleRelease   # necesita Android SDK y Java 21
```

Para probar la interfaz basta con abrir `www/index.html` en el navegador.

---

Code por Hombrelobo · Software libre GPL-3.0

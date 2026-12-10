# Guía de Tablón (para empezar desde cero)

## 1. ¿De qué está hecha la app?

Una app web es, en el fondo, **una carpeta con archivos de texto** que el navegador sabe leer:

| Archivo      | Qué es                         | Comparación             |
|--------------|--------------------------------|-------------------------|
| `index.html` | La **estructura**: qué hay en la pantalla (botones, pestañas, cajas de texto) | El esqueleto de una casa |
| `styles.css` | El **aspecto**: colores, tamaños, el corcho, las notas de colores | La pintura y los muebles |
| `app.js`     | El **comportamiento**: qué pasa al pulsar, arrastrar o escribir | La instalación eléctrica |

No hay nada que "compilar" ni instalar: el navegador abre `index.html` y ya funciona.

## 2. ¿Dónde se guardan mis notas?

En el **propio navegador** (se llama *localStorage*): una pequeña memoria que cada web tiene en tu ordenador.

- ✅ Ventaja: no necesita internet, ni cuentas, ni servidores. Es privado.
- ⚠️ Límite: si borras los datos del navegador o cambias de dispositivo, no están allí.
  Por eso existen los botones **⬇ Copia** (descarga un archivo con todo) y **⬆ Restaurar**.

Si algún día es un producto, el siguiente paso sería guardar los datos "en la nube"
(un servidor con cuentas de usuario) para sincronizar móvil y ordenador.

## 3. ¿Qué es un "servidor local" y `localhost`?

Para probar la app, Claude arranca un mini servidor en tu ordenador. `http://localhost:5173`
significa "la web que está sirviendo **mi propio ordenador**, en la puerta 5173".
Nadie más puede verla; es tu banco de pruebas.

## 4. ¿Qué es un repositorio y Git?

Imagina un **Google Docs con historial de versiones**, pero para una carpeta entera de código.

- **Git** es el programa que lleva ese historial.
- Un **repositorio** ("repo") es una carpeta que Git está vigilando.
- Un **commit** es una "foto" guardada de cómo estaba todo en un momento, con un mensaje
  tipo *"Añadido el calendario"*. Puedes volver a cualquier foto anterior si algo se rompe.
- Una **rama** (*branch*) es una copia paralela para probar algo sin tocar la versión buena.
  Si sale bien, se **fusiona** (*merge*) con la principal.

### ¿Y GitHub?

**GitHub** es una web donde subes tu repositorio (como Dropbox, pero entiende Git).
Sirve para tener copia en la nube, trabajar con otras personas y **publicar la app**
en internet gratis (GitHub Pages) para abrirla desde el móvil.

Flujo típico:

```
editas archivos  →  commit (foto en tu PC)  →  push (subir a GitHub)  →  la app se actualiza online
```

## 5. Hoja de ruta posible

1. **Ahora** – app personal que funciona en el navegador. ✅
2. Instalar Git y hacer el primer commit.
3. Subirla a GitHub y publicarla → usarla desde el móvil.
4. Hacerla "instalable" en el móvil (PWA: icono en la pantalla de inicio, funciona sin conexión).
5. Si va a ser producto: cuentas de usuario y sincronización en la nube.

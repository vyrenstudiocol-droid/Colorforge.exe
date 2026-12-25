# ColorForge: Extract · Explore · Create

Aplicación de escritorio para Windows 10 y 11 que extrae la paleta cromática real de una imagen.

## Estado de la versión (Fase 1)

Incluido:
- Carga de imágenes por arrastre o desde el explorador de Windows (JPG, JPEG, PNG, WEBP, BMP y TIFF).
- Extracción de colores en un Web Worker, sin congelar la interfaz.
- Colores dominante, secundario, de acento y neutro, con porcentaje de presencia calculado sobre los píxeles.
- Valores HEX, RGB y HSL, con copia al portapapeles.
- Tonalidades (11 pasos de luminosidad y 5 de saturación) por cada color.
- Degradados lineales y radiales de 2, 3 y varios colores, con "Ver más" y copia de CSS.
- Rueda cromática interactiva con los colores reales de la imagen.
- "Copiar Todo" con colores, porcentajes, tonalidades y degradados.
- Exportación en ASE, JSON, CSS y SVG desde Ajustes.

Pendiente para la siguiente fase:
- Historial persistente (SQLite).
- Favoritos persistentes.
- Ajustes de formatos de color por defecto y almacenamiento local.
- Exportación PNG.

## Requisitos

- Windows 10 u 11, 64 bits.
- Node.js 20 LTS o superior.
- Git (opcional).

## Instalar y ejecutar

```bash
npm install
npm start
```

`npm start` compila el renderer y el proceso principal, y abre la aplicación.

Para desarrollo con recarga en caliente:

```bash
npm run build:electron
set COLORFORGE_DEV=1 && npm run dev
```

En otra terminal, abre Electron con `COLORFORGE_DEV=1 npx electron .`.

## Pruebas

```bash
npm test
```

Las pruebas cubren conversiones de color, extracción con proporciones conocidas, roles, tonalidades, degradados y exportaciones.

## Crear el instalador EXE

Opción A, con GitHub Actions: el workflow `.github/workflows/windows.yml` compila el instalador en cada push a `main`. Descárgalo desde la pestaña **Actions** → último run → **Artifacts** → `ColorForge-Windows`.

Opción B, en tu Windows. Ejecuta estos comandos en Windows, no en Linux. Así `sharp` descarga sus binarios de Windows:

```bash
npm install
npm run dist:win
```

El instalador queda en `release/ColorForge Setup 1.0.0.exe`.

## Estructura

```
electron/            Proceso principal y preload (IPC seguro)
src/core/            Lógica pura: color, extracción, tonalidades, degradados, exportación
src/workers/         Extracción en segundo plano
src/services/        Carga de imagen, cliente del worker, portapapeles, análisis
src/components/      Componentes visuales
src/App.tsx          Estado general y flujo de la aplicación
```

## Notas técnicas

- La extracción usa un histograma de 5 bits por canal (32 768 casillas) y k-means++ ponderado con semilla fija, así que el mismo archivo siempre da el mismo resultado.
- Las imágenes grandes se reducen a 1600 píxeles en su lado mayor antes de analizarlas. Los porcentajes son proporciones, así que no cambian por la reducción.
- TIFF se convierte con Sharp en el proceso principal, porque Chromium no lo decodifica.

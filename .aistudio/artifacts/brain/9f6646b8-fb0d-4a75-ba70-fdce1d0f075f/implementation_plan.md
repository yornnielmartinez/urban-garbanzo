# Plan de Optimización TV, Trampas, Nuevo Contenido y Mejoras Visuales — Isla Cuervo

Este plan elimina los tirones y el lag en **Android TV / Google TV** mediante caché espacial y sellos gráficos pre-horneados sin sacrificar las texturas ni la dirección artística del juego, a la vez que amplía la isla con nuevas trampas defensivas, fauna nocturna, ruinas con tesoros, un compañero doméstico, pesca en muelle vinculada a la marea y animaciones mucho más fluidas.

## User Review & Critical Decisions

> [!IMPORTANT]
> Todas tus respuestas de la fase de preguntas fueron confirmadas y se incluyen íntegras en este plan sin recortes.

- **Rendimiento en TV (Confirmado)**: Optimizar el motor gráfico interno y añadir un **selector de calidad gráfica** (`Auto`, `Alta`, `Media`, `Fluida / TV`) en la Portada y en el menú de Pausa, conservando intactas las texturas y el estilo visual en todos los modos.
- **Trampas y defensas nuevas (Confirmado)**: Trampas de pinchos y estacas, empalizadas y muros defensivos, lazos/redes para inmovilizar animales, antorchas y braseros fijos que iluminan y ahuyentan depredadores, y trampas de señuelo con campana.
- **Nuevo contenido de isla (Confirmado)**: Criaturas y depredadores nocturnos, ruinas antiguas y cofres con tesoros escondidos, más recetas de cocina/armas/armaduras, compañero doméstico de isla, y ciclo de mareas conectado a pesca en muelle.
- **Mejoras visuales y de animación (Confirmado)**: Animaciones más fluidas de personaje y combate, agua/oleaje/fogatas/humo más realistas, texturas más ricas en objetos/árboles/suelo, y sombras/reflejos/luces nocturnas mejoradas.
- **Valor recomendado por defecto**: En modo `Auto`, el juego detecta automáticamente pantallas tipo TV / dispositivos táctiles con baja tasa de cuadros o alta densidad de píxeles y ajusta la resolución interna y la densidad de partículas de forma transparente (el jugador puede cambiarlo cuando quiera con un solo botón o con el mando).

## 1. Overview & Core Concept

- **Qué hace**: Convierte **Isla Cuervo** en una experiencia de supervivencia en tiempo real mucho más rápida y estable en televisores Android, con construcción táctica de defensas, exploración de ruinas y mareas, un perro/zorro isleño aliado y un salto notable en realismo de agua, fuego, sombras y combate.
- **Público y contexto**: Jugadores en PC, móvil horizontal y **Android TV / Google TV** usando teclado, controles táctiles o mando/control remoto de TV a distancia (lectura cómoda desde el sofá).
- **Valor principal**: Mantener los gráficos ricos y texturizados que te gustan mientras el motor reduce drásticamente el trabajo por fotograma (eliminando cálculos repetidos, degradados dinámicos en caliente y recargas innecesarias de memoria).

## 2. User Experience & Visual Design

### Flujos clave del usuario

1. **Inicio y ajuste de calidad**: En la portada horizontal, el jugador puede iniciar o continuar su partida y ajustar el modo de calidad (`Auto · Alta · Media · Fluida / TV`) con navegación por foco visible para control remoto o clic.
2. **Construcción táctica en la isla**: Desde Crafteo (`C` o menú), el jugador fabrica y coloca **pinchos**, **empalizadas**, **lazos/redes**, **braseros/antorchas fijas** y **campanas señuelo** directamente en el mundo con vista previa clara del punto de colocación y botón de reparación/recogida.
3. **Combate y trampas en cadena**: Al caer la noche, los **acechadores nocturnos** (lobos de ceniza y sombras mejoradas) se acercan al campamento; la **campana señuelo** los atrae hacia **lazos** y **pinchos**, mientras los **braseros** mantienen iluminado el perímetro y las **empalizadas** frenan su avance.
4. **Exploración de ruinas, mascota y mareas**:
   - Encuentra **ruinas de piedra** y **cofres ocultos** (tu **compañero isleño** ladra y señala cuando hay un tesoro o peligro cerca).
   - Repara el **muelle de pesca** costero para capturar especies raras en **marea alta** y recolectar almejas, madera flotante y cajas en las pozas descubiertas durante **marea baja**.
   - Cocina nuevas recetas calientes y forja armas y armaduras avanzadas para enfrentarte a la isla con mayor margen táctico.
5. **Pausa y rendimiento en vivo**: En el menú de Pausa se incluye el selector de calidad gráfica instantáneo (sin reiniciar la partida) y un indicador sobrio de rendimiento para elegir el ajuste óptimo en cada TV.

### Identidad visual y diseño de interfaz

- **Dirección estética**: Supervivencia costera atmosférica y táctil (inspiración naturalista oscura, madera envejecida, lona, latón oxidado y fuego cálido). Sin estética neón ni tarjetas infladas.
- **Paleta y proporción 60-30-10**:
  - *60% Lienzo dominante*: Tonos profundos de océano y selva nocturna (`#091c27`, `#0e1211`, `#141a18`).
  - *30% Superficies estructurales*: Pizarra cálida y papel pergamino atenuado (`#e8dfce`, `#b8ae9a`) con líneas divisorias sutiles de 1 px.
  - *10% Acento focal*: Ámbar de fogata y latón (`#d98a36`, `#f5cfa0`) para botones principales, luz nocturna y foco del mando TV; verde salvia (`#5c8f6a`) para estado saludable y rojo arcilla (`#c4493b`) para peligro o sobrecarga.
- **Tipografía y jerarquía**: Se conservan las fuentes existentes del proyecto (títulos expresivos de display, cuerpo limpio y `tabular-nums` en contadores de peso, reloj, vida y recetas). Contraste alto AA para visibilidad desde el sofá en TV.
- **Estilo de controles y HUD**:
  - HUD compacto y sin obstruir la acción central, con **iconos y texto explícito** (sin depender solo del color).
  - Controles de un solo renglón (`whitespace-nowrap`), áreas táctiles/TV de al menos `44px`, anillos de enfoque nítidos para control remoto (`focus-visible:ring-2`).
  - Metadatos sin cápsulas decorativas (texto limpio separado por `·`).

### Respuesta interactiva y animaciones

- **Personaje y combate**: Respiración en reposo, ciclo de caminata y carrera mejorado, estela curva de ataque al golpear con lanza/hacha/pico/arco, retroceso con estiramiento y aplastamiento (`squash & stretch`), lanzamiento de anzuelo y boya flotante al pescar, y partículas de polvo al esquivar.
- **Compañero doméstico**: Animación viva de trote, cola en movimiento, salto de alerta al detectar enemigos y ladrido visual/sonoro con ondas sutiles.
- **Trampas y mundo**: Resorte y chispas en pinchos al impactar, red tensándose al atrapar una presa, oscilación sonora de la campana señuelo, capas de oleaje costero acordes a la marea, llamas multitono danzantes y volutas de humo con sellos suaves pre-horneados.
- **Micro-interacciones de menú**: Respuestas rápidas (`<= 200ms`) únicamente con propiedades de compositor (`transform`, `opacity`).

## 3. Key Product Decisions & Trade-Offs

- **Sellos gráficos pre-horneados en vez de degradados en cada fotograma**
  - *Enfoque elegido*: Al cargar la partida se crean una sola vez texturas en memoria para halos de luz cálida, sombras suaves bajo árboles/entidades, nubes difusas, volutas de humo y destellos del agua; durante el juego solo se copian con `drawImage`.
  - *Por qué*: En televisores Android WebView, calcular decenas de `createRadialGradient`, `createLinearGradient` y cambios de `save/restore` por fotograma causa el lag severo. Copiar sellos pre-horneados es entre 10 y 30 veces más rápido y **permite añadir todavía más luz y humo sin perder calidad**.
  - *Alternativa descartada*: Eliminar sombras, nubes o fogatas (rechazado porque degrada el estilo visual que te gusta).

- **Caché espacial de mundo y cola de render sin basura en memoria**
  - *Enfoque elegido*: Dividir micro-objetos del suelo, espuma costera, recursos y trampas en una **rejilla espacial (chunks)**. En cada fotograma solo se visitan las celdas visibles en cámara, y la cola de ordenamiento por profundidad reutiliza un único arreglo sin crear funciones nuevas por fotograma.
  - *Por qué*: Elimina los micro-parones del recolector de basura y el coste de recorrer miles de elementos invisibles fuera de pantalla.
  - *Alternativa descartada*: Seguir filtrando listas globales completas y creando cierres `fn: () => void` cada 16 ms.

- **Resolución interna escalable + selector de calidad (`Auto`, `Alta`, `Media`, `Fluida / TV`)**
  - *Enfoque elegido*: Mantener el 100% de las texturas horneadas del terreno y los sprites, permitiendo controlar el multiplicador de densidad de píxeles (`dpr`), la frecuencia de actualización del mapa de luces, el volumen de lluvia/luciérnagas y el límite de reflejos/cáusticas.
  - *Por qué*: Un televisor 4K dibuja cuatro veces más píxeles que uno 1080p con procesadores modestos; escalar el lienzo interno de forma inteligente recupera fluidez inmediata sin perder riqueza visual.
  - *Alternativa descartada*: Bloquear el juego a baja resolución en PC o forzar 2x DPR en TV.

- **Persistencia local (`localStorage`)**
  - *Enfoque elegido*: Guardar el progreso extendido (trampas, empalizadas, muelle, cofres abiertos, compañero doméstico y preferencia de calidad gráfica) en almacenamiento local con guardado diferido cada varios segundos y fuera del hilo de renderizado crítico.
  - *Por qué*: Mantiene compatibilidad total sin conexión en Android TV/APK y evita pausas al serializar el mundo en medio del combate.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Diagrama de arquitectura y flujo de renderizado

```text
┌──────────────────────────────────────────────────────────────────────┐
│                   Interfaz React (Portada / HUD / Menús)             │
│  Selector Calidad (Auto/Alta/Media/Fluida) · Crafteo · Mochila · TV  │
└─────────────────────────────────▲────────────────────────────────────┘
                                  │ Snapshots con detección de cambios (~5-6 Hz)
┌─────────────────────────────────┴────────────────────────────────────┐
│                    Motor de Juego (IslaCuervoGame)                   │
│  ┌────────────────────┐  ┌─────────────────────┐  ┌───────────────┐  │
│  │ Ciclo Principal    │  │ Simulación Isla     │  │ Entrada TV /  │  │
│  │ dt fijo + guardado │  │ Trampas · Defensas  │  │ Mando / Touch │  │
│  │ diferido local     │  │ Mascota · Mareas    │  │ D-pad / OK /  │  │
│  │                    │  │ Ruinas · Fauna noct.│  │ Back / Pads   │  │
│  └────────────────────┘  └─────────────────────┘  └───────────────┘  │
└─────────────────────────────────┬────────────────────────────────────┘
                                  ▼
┌──────────────────────────────────────────────────────────────────────┐
│               Canal Gráfico Optimizado (TV-Ready)                    │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ Atlas Pre-horneado (una sola vez al iniciar)                   │  │
│  │ Terreno con relieve · Cáusticas · Halos de luz · Sombras ·     │  │
│  │ Humo · Nubes · Texturas de madera/roca/ruinas                  │  │
│  └──────────────────────────────┬─────────────────────────────────┘  │
│                                 ▼                                    │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ Índice Espacial (Chunks) + Cola Reutilizable (Zero-Alloc)      │  │
│  │ Solo celdas en cámara · Menos save/restore · DrawImage rápido  │  │
│  └──────────────────────────────┬─────────────────────────────────┘  │
│                                 ▼                                    │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ Perfil de Calidad Activo (Auto / Alta / Media / Fluida TV)     │  │
│  │ Escala DPR · Mapa de luz · Densidad clima/partículas · Audio   │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

### Modelo de datos y entidades nuevas

- **Configuración gráfica**: `QualityMode = 'auto' | 'high' | 'medium' | 'performance'` almacenado de forma persistente junto con métricas internas para ajuste automático cuando el usuario elige `Auto` (detecta Android TV / pantallas grandes táctiles o caídas prolongadas de FPS).
- **Estructuras y defensas del mundo**: Extensión de estructuras con estado propio:
  - `spike_trap` (pinchos y estacas: durabilidad, enfriamiento de impacto).
  - `palisade` (empalizada/muro defensivo: vida, colisión sólida para depredadores).
  - `snare_trap` (lazo/red: estado armada/activada, criatura inmovilizada y temporizador).
  - `brazier` (brasero/antorcha fija: combustible, radio de calor/luz, ahuyenta fauna nocturna).
  - `decoy_bell` (campana señuelo: enfriamiento de repique, radio de atracción hacia trampas cercanas).
  - `fishing_dock` (muelle de pesca: nivel de reparación, bonificación con marea alta).
- **Exploración y tesoros**:
  - `ruin_pillar` / `treasure_chest`: estructuras de piedra antigua con botín único al abrirse (reliquias, bobina de cobre, medicinas, cuero reforzado, flechas) y pista olfativa del compañero.
- **Fauna y compañero**:
  - Nuevos tipos de criatura: `night_wolf` (lobo de ceniza nocturno en patrulla), `cave_bat` (acechador veloz cerca de cuevas y ruinas al anochecer) y versión mejorada de `shadow` con animación telegrafiada.
  - Entidad `companion` (zorro/cachorro isleño): vínculo/lealtad, salud, posición, objetivo (seguir, alertar tesoro, defender al jugador), temporizador de ladrido y animación de cola/trote.
- **Recetas, armas y armaduras**:
  - Armas: **Arco primitivo**, **Flechas de hueso**, **Lanza reforzada**.
  - Armadura y defensa: **Armadura de cuero y caparazón** (mejora la mitigación de daño y resiste el frío).
  - Cocina y medicina: **Almejas al vapor**, **Estofado isleño**, **Guiso picante** (protección temporal ante hipotermia), **Botiquín tropical**.
- **Ciclo de mareas y pesca**:
  - Estado continuo de elevación de marea (`tideLevel` entre marea baja y alta) que desplaza la espuma animada en la costa, habilita pozas de marea baja con almejas/madera y potencia capturas raras desde el **muelle de pesca** en marea alta.

### Mapeo de interacciones y recuperación ante errores

- **Selector de calidad**: Al cambiar entre `Auto`, `Alta`, `Media` y `Fluida / TV` en Portada o Pausa, el motor recalcula inmediatamente la escala del lienzo y la resolución del mapa de luz sin perder estado de la partida.
- **Colocación y uso de trampas**: Desde el panel de Crafteo se verifica energía e ingredientes, se coloca la estructura frente al jugador en una celda válida (evitando encimarse en agua profunda o rocas) y se muestra confirmación en pantalla y audio Web Audio específico (martilleo, metal, cuerda, campana).
- **Muerte/reparación de defensas**: Cuando una criatura choca con empalizadas o activa pinchos/lazos, se aplica daño/inmovilización, partículas, sonido metálico/madera y texto flotante; al interactuar (`E`/OK) sobre una defensa dañada se puede reparar o rearmar.
- **Compañero doméstico**: Interactuar con comida cerca del cachorro/zorro salvaje lo domestica de inmediato; luego reacciona automáticamente a enemigos y cofres cercanos, y se recupera junto a una fogata o comiendo sobras.
- **Compatibilidad de partidas guardadas**: Al cargar un guardado antiguo sin los nuevos campos (trampas nuevas, cofres, mascota, muelle o calidad), el cargador inicializa valores por defecto seguros sin borrar el progreso previo del jugador.
- **Audio enriquecido (Web Audio API)**: Nuevos efectos sintetizados ligeros (repique de campana señuelo, chasquido de lazo/pinchos, tensado y disparo de arco, ladrido de alerta del compañero, apertura de cofre de piedra y oleaje más profundo en marea alta), respetando el botón de silencio.

### Secuencia de optimización de renderizado por fotograma

1. **Fondo y terreno base**: Copia directa del mapa de terreno horneado con mayor riqueza de estratos, arena húmeda y vegetación de suelo.
2. **Agua, cáusticas y espuma**: Capa de cáusticas pre-horneada desplazándose suavemente según la marea + espuma consultada solo en celdas visibles cerca de la costa.
3. **Sombras y reflejos**: Sombras pre-horneadas bajo el jugador, compañero, árboles, ruinas y fauna orientadas según el sol; reflejos suaves en muelle y manantial.
4. **Entidades ordenadas por profundidad**: Reutilización del arreglo pre-alojado de dibujo para recursos, ruinas, cofres, trampas, empalizadas, muelle, fogatas, gotas, mascota, criaturas y jugador.
5. **Partículas, fuego, humo y luces**: Emisión acotada al presupuesto del perfil de calidad activo usando sellos pre-horneados (`drawImage`) para humo, chispas y halos cálidos aditivos.
6. **Mapa de luz nocturno y clima**: Actualización con escala acorde al perfil de calidad y recorte rápido mediante sellos radiales en caché.

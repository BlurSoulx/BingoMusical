Quiero desarrollar una aplicación web llamada provisionalmente "Music Bingo".

La aplicación será un generador y reproductor de bingos musicales. La idea está inspirada visualmente en los cartones de bingo musicales clásicos, como el ejemplo proporcionado, pero NO quiero una copia 1:1 de la imagen.

El proyecto debe construirse con:

- HTML moderno y semántico
- CSS moderno
- JavaScript vanilla moderno
- Vite
- PNPM

REGLA ABSOLUTA:

NPM ESTÁ PROHIBIDO.

No utilices npm en ningún momento.
No generes instrucciones con npm.
No uses package-lock.json.
No instales dependencias mediante npm.

Todo debe utilizar PNPM:

pnpm install
pnpm dev
pnpm build
pnpm preview
pnpm add ...
pnpm remove ...

Si una dependencia es necesaria, debe instalarse mediante PNPM.

No utilizar React.
No utilizar Vue.
No utilizar Svelte.
No utilizar Tailwind.
No utilizar Bootstrap.
No utilizar ningún framework frontend.

Quiero HTML + CSS + JavaScript vanilla.

Vite solamente será utilizado como tooling/build system.

==================================================
OBJETIVO GENERAL
==================================================

La aplicación permitirá crear partidas de Music Bingo.

El usuario podrá seleccionar:

- géneros musicales
- décadas
- país/región
- cantidad de cartones
- tamaño del cartón
- nivel de popularidad
- diferentes modos de juego

A partir de esas preferencias, posteriormente la aplicación generará diferentes cartones de bingo utilizando canciones.

Cada cartón tendrá una estructura similar a:

┌────────────┬────────────┬────────────┬────────────┐
│ Canción    │ Canción    │ Canción    │ Canción    │
├────────────┼────────────┼────────────┼────────────┤
│ Canción    │ Canción    │ Canción    │ Canción    │
├────────────┼────────────┼────────────┼────────────┤
│ Canción    │ Canción    │ Canción    │ Canción    │
├────────────┼────────────┼────────────┼────────────┤
│ Canción    │ Canción    │ Canción    │ Canción    │
└────────────┴────────────┴────────────┴────────────┘

IMPORTANTE:

La primera versión NO debe implementar APIs musicales.

La primera iteración debe ser EXCLUSIVAMENTE visual y de UX.

==================================================
FASES DEL PROYECTO
==================================================

FASE 1 — INTERFAZ Y EXPERIENCIA VISUAL

Esta es la única fase que debes implementar inicialmente.

NO implementar todavía:

- Spotify API
- YouTube API
- Last.fm API
- OAuth
- autenticación
- backend
- base de datos
- creación real de playlists
- búsquedas reales de canciones
- credenciales
- secretos
- llamadas HTTP a APIs externas

En esta primera fase todo debe funcionar con datos mock/locales.

La prioridad absoluta es conseguir una interfaz visualmente sólida, coherente y agradable.

Solamente cuando la interfaz esté relativamente terminada se continuará con la integración musical.

NO te adelantes a la FASE 2.

==================================================
DIRECCIÓN VISUAL
==================================================

Quiero una interfaz moderna, divertida y relacionada con la música, pero sin parecer una aplicación infantil.

La referencia visual proporcionada muestra un bingo musical colorido, con:

- cartón central
- cuadrícula claramente definida
- tipografía grande
- colores vivos
- sensación de juego de fiesta
- elementos decorativos
- composición sencilla

Utiliza esa referencia como inspiración conceptual, NO como plantilla para copiar.

Quiero llevar esa idea a una aplicación web moderna.

La interfaz debería sentirse como una mezcla entre:

- party game
- reproductor musical
- juego de mesa moderno
- herramienta para organizar una fiesta

Debe tener personalidad.

Evitar una estética genérica de dashboard SaaS.

NO quiero:

- dashboard empresarial
- demasiados paneles
- exceso de cards
- gradientes genéricos de IA
- glassmorphism exagerado
- interfaces tipo Bootstrap
- exceso de sombras
- diseño excesivamente minimalista y sin personalidad

Quiero una interfaz que tenga una identidad propia.

==================================================
ESTRUCTURA GENERAL DE LA APP
==================================================

La aplicación tendrá inicialmente varias vistas/pantallas.

1. HOME / LANDING
2. CONFIGURACIÓN DEL BINGO
3. GENERACIÓN / PREVIEW
4. VISTA DE CARTONES
5. VISTA DE UNA PARTIDA
6. MODAL DE PLAYLIST

En esta primera iteración todas estas vistas pueden utilizar datos falsos.

No es necesario implementar todavía un router complejo.

Puedes utilizar un pequeño sistema de navegación basado en estado de JavaScript.

==================================================
1. HOME
==================================================

Crear una pantalla inicial atractiva.

Debe mostrar:

- nombre/logo de Music Bingo
- breve descripción
- botón principal "Crear Bingo"
- botón secundario para explorar/demo si tiene sentido
- algún elemento visual relacionado con música/bingo

Ejemplo conceptual:

MUSIC
BINGO

"Turn your playlist into a game."

[ CREAR BINGO ]

La pantalla no debe sentirse como una landing corporativa.

Debe parecer el inicio de un juego.

==================================================
2. CONFIGURACIÓN DEL BINGO
==================================================

Esta será una de las pantallas más importantes.

Debe permitir configurar el bingo.

Secciones:

TIPO DE BINGO

- Fiesta
- Argentina
- Clásicos
- Random
- Personalizado

Estos son presets visuales por ahora.

GÉNEROS

Mostrar opciones seleccionables:

- Pop
- Rock
- Cumbia
- Reggaeton
- Electrónica
- Disco
- Hip Hop
- R&B
- Cuarteto
- Rock Nacional
- Latino
- Indie

Utilizar chips, pills o botones seleccionables.

DÉCADAS

- 70s
- 80s
- 90s
- 2000s
- 2010s
- 2020s

También debe existir:

"Todas"

PAÍS / REGIÓN

Ejemplos:

- Argentina
- Latinoamérica
- España
- Estados Unidos
- Reino Unido
- Internacional

TAMAÑO DEL CARTÓN

Opciones:

3 × 3
4 × 4
5 × 5

Por defecto:

4 × 4

CANTIDAD DE CARTONES

Control para seleccionar:

1
2
4
6
8
10
12
20
etc.

Puede ser un input number, slider o selector visual.

POPULARIDAD

Opciones conceptuales:

- Hits
- Conocidas
- Mezcla
- Sorpresa

Todavía no tiene que modificar canciones reales.

Solo debe cambiar el estado visual/mock.

==================================================
3. PREVIEW DEL BINGO
==================================================

Antes de generar definitivamente los cartones quiero una vista previa.

Debe mostrar algo similar a:

┌─────────────────────────────────────┐
│ YOUR MUSIC BINGO                    │
│                                     │
│ Pop · Rock · Cumbia                 │
│ 90s · 2000s                         │
│                                     │
│ 12 cartones · 4×4                   │
│                                     │
│ [ EDITAR ]       [ GENERAR BINGOS ] │
└─────────────────────────────────────┘

También puede mostrar una preview de un cartón.

==================================================
4. GENERACIÓN DE CARTONES
==================================================

Cuando el usuario pulse generar:

Mostrar una pequeña transición de generación.

NO hace falta implementar un algoritmo complejo todavía.

Utilizar canciones mock.

Crear un catálogo local de canciones ficticias o ejemplos reales solamente como datos de demostración.

Por ejemplo:

[
  {
    title: "Persiana Americana",
    artist: "Soda Stereo",
    year: 1986,
    genre: "Rock"
  },
  {
    title: "Gasolina",
    artist: "Daddy Yankee",
    year: 2004,
    genre: "Reggaeton"
  }
]

etc.

IMPORTANTE:

Los datos mock deben estar separados del código de UI.

Crear algo como:

src/data/mockSongs.js

No hardcodear todas las canciones directamente dentro de los componentes.

==================================================
5. VISTA DE CARTONES
==================================================

Mostrar todos los cartones generados.

Por ejemplo:

BINGO PARTY

12 CARTONES

[ CARTÓN 01 ]
[ CARTÓN 02 ]
[ CARTÓN 03 ]
...

Cada cartón debe verse claramente como un objeto independiente.

La estética puede recordar a una tarjeta física de bingo moderna.

Cada casilla debe mostrar:

TÍTULO
ARTISTA

Opcionalmente:

año pequeño

No utilizar demasiado texto.

La información debe ser legible a simple vista.

==================================================
6. CARTÓN INDIVIDUAL
==================================================

Crear una vista ampliada de un cartón.

Debe ser visualmente muy importante.

Ejemplo:

             MUSIC BINGO

┌────────────────┬────────────────┬────────────────┬────────────────┐
│                │                │                │                │
│  PERSIANA      │  GASOLINA     │  SUAVE         │  ...           │
│  AMERICANA     │                │                │                │
│  Soda Stereo   │  Daddy Yankee │  Luis Miguel   │                │
│                │                │                │                │
├────────────────┼────────────────┼────────────────┼────────────────┤
│                │                │                │                │
│ ...            │ ...            │ ...            │ ...            │
└────────────────┴────────────────┴────────────────┴────────────────┘

Cada casilla debe poder:

- hacer hover
- seleccionarse
- marcarse como encontrada

Crear un estado visual para:

default
hover
selected/marked

No hace falta todavía sincronización entre jugadores.

==================================================
7. VISTA DE PARTIDA
==================================================

Crear una pantalla que represente una partida de bingo.

Debe tener:

- cartón
- canción actual
- controles
- progreso
- canciones encontradas
- botón para marcar
- botón para siguiente canción

Por ahora todo es mock.

Ejemplo:

┌──────────────────────────────────────────┐
│ MUSIC BINGO                              │
│                                          │
│             NOW PLAYING                  │
│                                          │
│          PERSIANA AMERICANA              │
│             Soda Stereo                  │
│                                          │
│       [ ▶ PLAY ]    [ NEXT ]             │
│                                          │
└──────────────────────────────────────────┘

Debajo:

cartón de bingo.

==================================================
8. PLAYLIST MODAL
==================================================

Crear una interfaz para cuando posteriormente se pueda crear una playlist.

Por ahora NO crear playlists reales.

Solo crear el modal visual.

Ejemplo:

CREATE PLAYLIST

Your bingo contains 48 songs.

Where do you want to create it?

[ Spotify ]

[ YouTube ]

[ Cancel ]

Mostrar también:

48 songs
12 cards
4 × 4

Esto debe quedar preparado para una futura integración.

==================================================
COMPONENTES VISUALES
==================================================

Crear componentes reutilizables mediante HTML/CSS/JS.

No crear un único archivo HTML gigantesco.

Separar razonablemente:

- Header
- Button
- Chip
- Selectable option
- Bingo card
- Bingo cell
- Modal
- Toast
- Navigation
- Song item
- Filter section
- Player controls

No hace falta convertir absolutamente todo en un framework artificial.

Mantenerlo simple.

==================================================
ARQUITECTURA DE ARCHIVOS
==================================================

Proponer una estructura similar a:

/
├── index.html
├── package.json
├── vite.config.js
├── pnpm-lock.yaml
├── public/
│   └── ...
└── src/
    ├── main.js
    ├── styles/
    │   ├── main.css
    │   ├── variables.css
    │   ├── reset.css
    │   ├── components.css
    │   └── views.css
    │
    ├── data/
    │   ├── mockSongs.js
    │   └── mockBingos.js
    │
    ├── state/
    │   └── appState.js
    │
    ├── components/
    │   ├── Header.js
    │   ├── BingoCard.js
    │   ├── BingoCell.js
    │   ├── Button.js
    │   ├── Modal.js
    │   └── ...
    │
    ├── views/
    │   ├── HomeView.js
    │   ├── SetupView.js
    │   ├── PreviewView.js
    │   ├── CardsView.js
    │   ├── GameView.js
    │   └── ...
    │
    └── utils/
        ├── random.js
        └── formatters.js

La estructura puede modificarse si existe una razón técnica mejor.

No quiero sobrearquitectura.

==================================================
CSS
==================================================

Utilizar CSS moderno.

Utilizar:

- CSS custom properties
- CSS Grid
- Flexbox
- clamp()
- min()
- max()
- container queries cuando tengan sentido
- CSS nesting si resulta conveniente
- :has() cuando aporte valor
- modern responsive CSS

No utilizar:

- Bootstrap
- Tailwind
- utility class spam
- estilos inline salvo casos muy puntuales

Crear un sistema de diseño pequeño.

Ejemplo:

--color-background
--color-surface
--color-primary
--color-secondary
--color-text
--color-muted
--radius-sm
--radius-md
--radius-lg
--shadow-card
--spacing-*

No hace falta utilizar estos nombres exactamente.

==================================================
TIPOGRAFÍA
==================================================

La tipografía debe tener personalidad.

Utilizar una fuente moderna y legible.

Puedes utilizar una fuente web si es apropiado, pero evita depender de muchas fuentes externas.

Quiero una jerarquía clara:

Display
Heading
Body
Label
Caption

Los títulos del bingo pueden tener una tipografía más expresiva.

La información de canciones debe priorizar legibilidad.

==================================================
ANIMACIONES
==================================================

Utilizar animaciones sutiles.

Por ejemplo:

- hover de botones
- selección de chips
- aparición de cartones
- transición entre pantallas
- generación de cartones
- selección de una casilla
- modal
- cambio de canción

No llenar la aplicación de animaciones.

Debe sentirse pulida, no sobrecargada.

Utilizar preferentemente:

transform
opacity
scale
translate
filter

Respetar:

prefers-reduced-motion

==================================================
RESPONSIVE
==================================================

La aplicación debe funcionar principalmente en desktop porque probablemente se utilizará desde una computadora o pantalla durante una fiesta.

Pero debe ser responsive.

En móvil:

- los controles deben reorganizarse
- los cartones deben seguir siendo utilizables
- la grilla no debe romper el layout
- los textos deben mantenerse legibles

Para cartones grandes puedes permitir scroll horizontal interno si es necesario.

==================================================
ACCESIBILIDAD
==================================================

Utilizar HTML semántico.

Los botones deben ser botones reales.

Los controles seleccionables deben ser accesibles mediante teclado.

Los modales deben poder cerrarse con Escape.

Los elementos interactivos deben tener:

:hover
:focus-visible
:active

No eliminar outlines sin reemplazarlos.

Los textos deben tener suficiente contraste.

==================================================
DATOS MOCK
==================================================

Crear un conjunto suficientemente grande de canciones mock para que la aplicación parezca real.

Por ejemplo 50-100 canciones.

Cada canción puede tener:

{
    id,
    title,
    artist,
    year,
    genre,
    country,
    popularity
}

Ejemplo:

{
    id: "song-001",
    title: "Persiana Americana",
    artist: "Soda Stereo",
    year: 1986,
    genre: "Rock",
    country: "Argentina",
    popularity: 95
}

Utilizar datos musicales conocidos como demostración si resulta conveniente.

No importa que todavía no provengan de una API.

==================================================
GENERACIÓN MOCK
==================================================

Implementar una primera versión simple del generador.

Debe:

1. tomar la configuración actual
2. filtrar mockSongs
3. seleccionar canciones
4. generar N cartones
5. evitar duplicados dentro de un cartón
6. intentar que los cartones sean diferentes
7. devolver los cartones al estado de la aplicación

Esto sí debe funcionar en la FASE 1 porque nos permitirá probar la interfaz.

No intentar implementar todavía el algoritmo definitivo.

==================================================
ESTADO DE LA APLICACIÓN
==================================================

Crear un estado central simple.

Por ejemplo:

{
    currentView,
    settings,
    songs,
    bingoCards,
    currentCard,
    currentSong,
    markedSongs
}

No utilizar Redux ni ninguna librería de state management.

JavaScript vanilla es suficiente.

==================================================
INTERACCIONES QUE DEBEN FUNCIONAR EN FASE 1
==================================================

Aunque las APIs todavía no existan, la interfaz debe sentirse funcional.

Debe funcionar:

- navegar desde Home a Setup
- seleccionar géneros
- seleccionar décadas
- seleccionar regiones
- modificar tamaño
- modificar cantidad de cartones
- seleccionar preset
- volver atrás
- ver preview
- generar cartones
- visualizar cartones
- abrir un cartón
- marcar canciones
- cambiar canción actual
- abrir modal de playlist
- cerrar modal
- responsive navigation

Todo utilizando datos locales.

==================================================
IMPORTANTE: NO IMPLEMENTAR TODAVÍA APIs
==================================================

NO hagas todavía:

Spotify API
Last.fm API
YouTube API
OAuth
tokens
client secrets
backend
database
server
playlist creation
external requests

Aunque conozcas cómo hacerlo, NO lo implementes todavía.

Puedes dejar puntos de extensión claros.

Por ejemplo:

src/services/

spotifyService.js
lastfmService.js
youtubeService.js

PERO si crearlos hace que el proyecto quede más limpio, deben contener solamente placeholders o interfaces vacías.

No realizar llamadas reales.

La primera fase debe poder ejecutarse completamente offline después de instalar las dependencias.

==================================================
FASE 2 — FUTURA
==================================================

Cuando la interfaz esté aprobada, el siguiente paso será implementar el sistema musical real.

La arquitectura futura debería permitir:

Last.fm
    ↓
descubrimiento de canciones
    ↓
catálogo interno
    ↓
Spotify
    ↓
resolver canciones
    ↓
YouTube
    ↓
resolver vídeos
    ↓
playlist

La aplicación deberá eventualmente poder:

1. buscar canciones populares
2. filtrar por género
3. filtrar por década
4. filtrar por país
5. filtrar por popularidad
6. construir un pool de canciones
7. generar cartones diferentes
8. obtener IDs de Spotify
9. obtener IDs de YouTube
10. crear playlists
11. asociar cada playlist a una partida

Pero TODO ESO ES FASE 2.

No implementarlo ahora.

==================================================
FUTURA ARQUITECTURA DE SERVICIOS
==================================================

Pensar el código actual para que posteriormente podamos tener:

src/services/music/
    musicCatalog.js
    lastfmService.js
    spotifyService.js
    youtubeService.js
    playlistService.js

La UI no debería saber cómo funciona Spotify.

Por ejemplo:

UI
 ↓
playlistService.createPlaylist(songs)

y no:

UI
 ↓
fetch(...)
 ↓
Spotify API

La capa de servicios deberá encargarse posteriormente de APIs externas.

==================================================
SEGURIDAD FUTURA
==================================================

Recordar que las credenciales de APIs NO deben terminar hardcodeadas en el frontend.

Cuando lleguemos a Spotify/YouTube/Last.fm:

- evaluar qué claves pueden utilizarse públicamente
- utilizar variables de entorno cuando corresponda
- utilizar backend para secretos
- no subir secrets al repositorio
- crear .env.example
- agregar .env al .gitignore

Pero NO implementar esto todavía.

==================================================
REGLAS DE DESARROLLO
==================================================

Antes de modificar archivos:

1. inspeccionar el proyecto existente
2. entender la estructura
3. reutilizar lo que tenga sentido
4. evitar sobrescribir archivos innecesariamente

Si el proyecto todavía no existe:

crear un proyecto Vite vanilla.

Utilizar PNPM exclusivamente.

El comando inicial debería ser equivalente a:

pnpm create vite

seleccionando:

Vanilla
JavaScript

Luego:

pnpm install

No ejecutar npm.

==================================================
CALIDAD DEL CÓDIGO
==================================================

Quiero código:

- limpio
- legible
- modular
- mantenible
- moderno
- sencillo

No necesito comentarios explicando cada línea.

No quiero comentarios obvios como:

// Add class
element.classList.add(...)

Los comentarios deben utilizarse únicamente cuando expliquen una decisión no obvia.

Evitar funciones gigantes.

Evitar archivos gigantes.

Evitar duplicación innecesaria.

No crear abstracciones únicamente porque "podrían ser útiles".

==================================================
PRIORIDAD DE LA PRIMERA ITERACIÓN
==================================================

La prioridad es:

1. IDENTIDAD VISUAL
2. LAYOUT
3. UX
4. CARTONES
5. INTERACCIONES
6. RESPONSIVE
7. ANIMACIONES
8. ARQUITECTURA

Y NO:

APIs
Backend
OAuth
Spotify
YouTube

Todavía.

==================================================
CRITERIO DE FINALIZACIÓN DE FASE 1
==================================================

La FASE 1 estará terminada cuando pueda:

1. abrir la aplicación
2. entrar a Crear Bingo
3. elegir géneros
4. elegir décadas
5. elegir región
6. elegir tamaño
7. elegir cantidad de cartones
8. ver una preview
9. generar cartones mock
10. navegar entre ellos
11. abrir un cartón
12. marcar canciones
13. simular una partida
14. abrir el modal de playlist
15. utilizar la aplicación en desktop y móvil

Y, sobre todo:

LA INTERFAZ DEBE VERSE COMO UN PRODUCTO REAL, NO COMO UN PROTOTIPO TÉCNICO.

==================================================
METODOLOGÍA DE TRABAJO
==================================================

No intentes completar todo de una sola vez.

Trabaja por iteraciones.

ITERACIÓN 1:

- crear estructura Vite
- crear sistema visual
- crear Home
- crear Setup
- crear componentes base
- crear mock data

ITERACIÓN 2:

- mejorar Setup
- crear Preview
- crear Bingo Cards
- implementar mock generator

ITERACIÓN 3:

- crear Game View
- crear playlist modal
- pulir interacciones

ITERACIÓN 4:

- responsive
- accesibilidad
- animaciones
- detalles visuales
- limpieza del código

Después de cada iteración verifica que:

pnpm dev

funcione correctamente.

También comprobar:

pnpm build

No continuar agregando funcionalidades nuevas si la interfaz actual todavía tiene problemas visuales importantes.

==================================================
MUY IMPORTANTE
==================================================

Quiero que actúes como desarrollador frontend y también como diseñador UI/UX.

No te limites a hacer una interfaz funcional.

Presta atención a:

- jerarquía visual
- spacing
- proporciones
- composición
- tipografía
- estados
- interacción
- consistencia
- personalidad visual

La imagen de referencia adjunta sirve como inspiración para el concepto de Music Bingo y la estructura de los cartones.

NO copiar exactamente sus colores, tipografía ni composición.

Crear una interpretación moderna propia.

==================================================
PRIMER OBJETIVO
==================================================

EMPIEZA ÚNICAMENTE POR LA FASE 1.

Primero inspecciona el proyecto y, si está vacío, crea el proyecto Vite con PNPM.

Después implementa la interfaz visual y los datos mock.

NO IMPLEMENTES NINGUNA API MUSICAL.

NO IMPLEMENTES SPOTIFY.

NO IMPLEMENTES YOUTUBE.

NO IMPLEMENTES LAST.FM.

NO IMPLEMENTES BACKEND.

NO IMPLEMENTES OAUTH.

Primero quiero ver y evaluar el producto visual.

Cuando la interfaz esté relativamente bien terminada, nos detendremos y posteriormente pasaremos a la arquitectura de APIs.

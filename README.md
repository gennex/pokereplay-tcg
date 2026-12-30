# Pokereplay TCG

Pega el historial de Pokémon TCG Live y repasa la partida en un tablero animado, jugada a jugada.

- Funciona en el navegador, sin cuenta ni instalación. Las partidas y las notas se quedan en tu navegador.
- Está en versión Alpha: puede tener errores.
- La web está en español, inglés, japonés y alemán. Lee historiales en los siete idiomas del juego: español de España y de Latinoamérica, inglés, francés, alemán, italiano y portugués de Brasil.
- Lee los historiales con el código de cada carta, como `(sv6_17) Applin`, y también los que solo llevan el nombre.
- La mano del rival, los premios y el orden del mazo salen boca abajo si el historial no los dice.

## Probarla en tu ordenador

```
python3 -m http.server 8000
```

Después abre `http://localhost:8000`.

## Cómo está hecha

| Parte | Archivo | Qué hace |
| --- | --- | --- |
| Lector | `src/lector.js` | Convierte el texto en una lista de eventos |
| Frases | `src/frases.js` | Las frases con las que el juego escribe el historial, en cada idioma |
| Estado | `src/estado.js` | Calcula el tablero después de cada evento |
| Visor | `src/visor.js` | Dibuja el tablero y maneja los controles |

No usa librerías ni hay que compilar nada. En `herramientas/` están los programas que descargan los datos y los dibujos.

## Créditos

Proyecto de un aficionado, sin relación con Nintendo, Creatures, GAME FREAK ni The Pokémon Company. Pokémon y las ilustraciones de las cartas son de sus dueños. Las animaciones vienen de [Pokémon Showdown](https://pokemonshowdown.com) y los datos y dibujos de las cartas, de [TCGdex](https://tcgdex.dev). Las frases del historial en cada idioma son textos del juego, recopilados por [ptcgl-battle-log-parser](https://github.com/cdierkens/ptcgl-battle-log-parser) (cdierkens y PokeDojo). Las letras en píxeles de la portada son Tiny5 y DotGothic16, con licencia SIL OFL (en `licencias/`).

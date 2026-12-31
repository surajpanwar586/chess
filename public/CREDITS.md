
# Third-Party Artwork Credits

This chess website uses openly licensed chess piece artwork.

## Chess Piece Designs

| Design | Creator | Licence |
|---|---|---|
| Classic (Cburnett) | Colin M.L. Burnett | GPL v2 or later |
| Chessnut | Alexis Luengas | Apache 2.0 |
| Merida | Armando Hernandez Marroquin | GPL v2 or later |
| Fantasy | Maurizio Monge | MIT |
| Spatial | Maurizio Monge | MIT |
| Celtic | Maurizio Monge | MIT |

## Artwork Source

https://github.com/lichess-org/lila/tree/master/public/piece

## Original Licensing Documentation

https://github.com/lichess-org/lila/blob/master/COPYING.md

## Licence Files

- GPL: /licenses/GPL-2.0.txt
- Chessnut: /licenses/Chessnut-LICENSE.txt
- Monge: /licenses/Monge-LICENSE.txt
- Original documentation: /pieces/COPYING.md

The chess piece artwork remains subject to its respective
original licences and copyright notices.

## Sound Effects Credits

### Kenney Interface Sounds
- Creator: Kenney
- Licence: CC0 1.0 Universal
- Source: https://kenney.nl/assets/interface-sounds
- Licence file: /licenses/Kenney-LICENSE.txt

### SFXMint Chess Sounds
- Creator: SFXMint
- Licence: CC0 1.0 Universal
- Source: https://sfxmint.com/sounds/chess
- Licence information: https://sfxmint.com/license
- Original sound IDs: chess-02, chess-03, chess-06
- AI-generated or procedurally synthesized audio.

Both collections permit commercial use and redistribution.
## Chess Engine Credits

### Stockfish 19

- Engine: Stockfish 19 Lite WASM
- Package version: 19.0.2
- Developers: The Stockfish developers
- WASM port: Nathan Rugg
- Contributor: Chess.com
- Licence: GNU General Public License v3
- Licence file: /licenses/Stockfish-GPL-3.0.txt
- Engine variant: Lite single-threaded
- Evaluation model: NNUE (nn-61e7af4bb97d.nnue)

### Upstream Repositories

Stockfish:
https://github.com/official-stockfish/Stockfish

Stockfish WebAssembly port:
https://github.com/nmrugg/stockfish.js

### Corresponding Source Code

Release: Stockfish.js v19.0.2

Release repository:
https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2

Source archive:
[Download source code](/engine/source/stockfish-19.0.2-source.zip)

NNUE evaluation network:
[Download NNUE model](/engine/source/nn-61e7af4bb97d.nnue)

NNUE SHA-256:
61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b

Build environment: Emscripten 6.0.9

Build command:
npm run build-single-lite

The source archive includes the engine source,
build scripts, author credits and GPL v3 licence.

## Opening explorer and game archive

The Masters sample uses the move records and results from two CC0 1.0 files in
[Brian Erdelyi's ChessPGN collection](https://github.com/brianerdelyi/ChessPGN/tree/d5931a52bb673bcf2f0bd22f1933f6a1fa773dc9).
The files are “Life and Games of Mikhail Tal.pgn” and “My Memorable 60.pgn”.
The index excludes annotations and combines duplicate move sequences. These
159 selected games describe this sample only. They do not represent all master play.
The archive includes factual game tags and main-line moves from the same sample.
Opening names and ECO codes come from the site's opening book.

Rebuild with `node scripts/build-master-explorer.mjs "Life and Games of Mikhail Tal.pgn" "My Memorable 60.pgn"`.

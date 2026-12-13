
export const pieceThemes = {
  cburnett: "Classic",
  chessnut: "Chessnut",
  merida: "Merida",
  fantasy: "Fantasy",
  spatial: "Spatial",
  celtic: "Celtic",
};

export function createCustomPieces(theme) {
  const pieces = {};

  for (const color of ["w", "b"]) {
    for (const type of ["K", "Q", "R", "B", "N", "P"]) {
      const piece = `${color}${type}`;

      pieces[piece] = () => (
        <img
          src={`/pieces/${theme}/${piece}.svg`}
          alt={piece}
          draggable={false}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            pointerEvents: "none",
          }}
        />
      );
    }
  }

  return pieces;
}

import { useState } from "react";
import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";
import { loadBook } from "../utils/openingBook";
import { checkPosition, parseStudy, snapshot } from "../utils/positionTools";

const classics = [
  {
    name: "Opera Game · Morphy",
    moves: "1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#",
  },
  {
    name: "Evergreen Game · Anderssen – Dufresne",
    moves: "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#",
  },
];

// Short main lines let players step through the opening as well as play it.
const openings = [
  { name: "Alekhine Defense", eco: "B02", moves: "1. e4 Nf6" },
  { name: "Benko Gambit", eco: "A57", moves: "1. d4 Nf6 2. c4 c5 3. d5 b5" },
  { name: "Bird Opening", eco: "A02", moves: "1. f4" },
  { name: "Caro-Kann Defense", eco: "B10", moves: "1. e4 c6" },
  { name: "Catalan Opening", eco: "E00", moves: "1. d4 Nf6 2. c4 e6 3. g3" },
  { name: "Dutch Defense", eco: "A80", moves: "1. d4 f5" },
  { name: "English Opening", eco: "A10", moves: "1. c4" },
  { name: "French Defense", eco: "C00", moves: "1. e4 e6" },
  { name: "Grünfeld Defense", eco: "D80", moves: "1. d4 Nf6 2. c4 g6 3. Nc3 d5" },
  { name: "Italian Game", eco: "C50", moves: "1. e4 e5 2. Nf3 Nc6 3. Bc4" },
  { name: "King's Gambit", eco: "C30", moves: "1. e4 e5 2. f4" },
  { name: "King's Indian Defense", eco: "E61", moves: "1. d4 Nf6 2. c4 g6 3. Nc3" },
  { name: "London System", eco: "A48", moves: "1. d4 Nf6 2. Nf3 g6 3. Bf4" },
  { name: "Modern Defense", eco: "B06", moves: "1. e4 g6" },
  { name: "Nimzo-Indian Defense", eco: "E20", moves: "1. d4 Nf6 2. c4 e6 3. Nc3 Bb4" },
  { name: "Nimzo-Larsen Attack", eco: "A01", moves: "1. b3" },
  { name: "Petrov's Defense", eco: "C42", moves: "1. e4 e5 2. Nf3 Nf6" },
  { name: "Pirc Defense", eco: "B07", moves: "1. e4 d6 2. d4 Nf6 3. Nc3 g6" },
  { name: "Queen's Gambit", eco: "D06", moves: "1. d4 d5 2. c4" },
  { name: "Queen's Gambit Accepted", eco: "D20", moves: "1. d4 d5 2. c4 dxc4" },
  { name: "Queen's Gambit Declined", eco: "D30", moves: "1. d4 d5 2. c4 e6" },
  { name: "Réti Opening", eco: "A09", moves: "1. Nf3 d5 2. c4" },
  { name: "Ruy Lopez", eco: "C60", moves: "1. e4 e5 2. Nf3 Nc6 3. Bb5" },
  { name: "Scandinavian Defense", eco: "B01", moves: "1. e4 d5" },
  { name: "Scotch Game", eco: "C44", moves: "1. e4 e5 2. Nf3 Nc6 3. d4" },
  { name: "Sicilian Defense", eco: "B20", moves: "1. e4 c5" },
  { name: "Slav Defense", eco: "D10", moves: "1. d4 d5 2. c4 c6" },
  { name: "Vienna Game", eco: "C25", moves: "1. e4 e5 2. Nc3" },
];

export default function PracticeSources({ load, opening }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(30);
  const [book, setBook] = useState();
  const term = query.trim().toLowerCase();
  const results = term && book ? Object.entries(book.positions)
    .filter(([, entry]) => entry.join(" ").toLowerCase().includes(term)) : [];
  return <>
    <select aria-label={t("Choose a classic game")} value="" onChange={event => {
      const study = parseStudy(classics[Number(event.target.value)].moves);
      load(study, study.moves.length - 5);
      setQuery("");
    }}>
      <option value="" disabled><Label>Choose a classic game</Label></option>
      {classics.map((game, index) => <option key={game.name} value={index}>{game.name}</option>)}
    </select>
    <select aria-label={t("Choose an opening")} value={opening ?? ""} onChange={event => {
      const choice = openings.find(item => item.name === event.target.value);
      load({ ...parseStudy(choice.moves), opening: choice.name });
      setQuery("");
    }}>
      <option value="" disabled><Label>Choose an opening</Label></option>
      {openings.map(item => <option key={item.name} value={item.name}>{item.name} · {item.eco}</option>)}
    </select>
    <input type="search" placeholder={t("Search openings by name or ECO")}
      aria-label={t("Search openings by name or ECO")} value={query}
      onChange={event => {
        setQuery(event.target.value);
        setLimit(30);
        if (!book) loadBook().then(setBook);
      }} />
    {term && (book === null ? <p role="alert"><Label>Opening list unavailable</Label></p> :
      book && (results.length ? <div className="study-moves">
        {results.slice(0, limit).map(([key, [eco, name]]) => <button key={key} onClick={() => {
          // The opening index stores four FEN fields, without clock or move counters.
          load(snapshot(checkPosition(key + " 0 1")));
          setQuery("");
        }}>{eco} · {name}</button>)}
        {results.length > limit && <button onClick={() => setLimit(limit + 30)}>
          <Label>More openings</Label> ({results.length - limit})
        </button>}
      </div> : <p><Label>No openings found</Label></p>))}
  </>;
}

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

export default function PracticeSources({ load }) {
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

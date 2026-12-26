import { useState } from "react";
import { getArticles } from "../api";
import ArticleCard from "../components/ArticleCard";
import "./Home.css";

export default function Search() {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);

  function onSubmit(e) {
    e.preventDefault();
    if (!term.trim()) return;
    getArticles({ search: term.trim() }).then((r) => {
      setResults(r);
      setSearched(true);
    });
  }

  return (
    <div className="container home">
      <h1 className="section-heading" style={{ marginTop: 32 }}>
        Search
      </h1>
      <form onSubmit={onSubmit} style={{ display: "flex", gap: 10, marginBottom: 30, maxWidth: 480 }}>
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Search headlines and summaries&hellip;"
          style={{
            flex: 1,
            padding: "10px 12px",
            border: "1px solid var(--rule)",
            fontFamily: "var(--font-body)",
            fontSize: "0.95rem"
          }}
        />
        <button
          type="submit"
          style={{
            background: "var(--ink)",
            color: "var(--paper)",
            border: "none",
            padding: "0 20px",
            fontFamily: "var(--font-mono)",
            fontSize: "0.8rem",
            letterSpacing: "0.06em",
            textTransform: "uppercase"
          }}
        >
          Search
        </button>
      </form>

      {searched && results.length === 0 && <p className="status">No stories matched "{term}".</p>}

      <div className="latest-grid">
        {results.map((a) => (
          <ArticleCard key={a.id} article={a} />
        ))}
      </div>
    </div>
  );
}

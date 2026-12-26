import { Link } from "react-router-dom";
import "./BreakingTicker.css";

export default function BreakingTicker({ items }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="ticker" role="region" aria-label="Breaking news">
      <span className="ticker-label">Breaking</span>
      <div className="ticker-track">
        <div className="ticker-content">
          {items.concat(items).map((a, i) => (
            <Link key={i} to={`/article/${a.slug}`} className="ticker-item">
              {a.title}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

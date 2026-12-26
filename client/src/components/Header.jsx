import { Link, NavLink } from "react-router-dom";
import "./Header.css";

const today = new Date().toLocaleDateString(undefined, {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric"
});

export default function Header({ categories }) {
  return (
    <header className="masthead">
      <div className="masthead-spine" aria-hidden="true">
        VALLEY EXPRESS NEWS EDITION
      </div>
      <div className="masthead-main container">
        <div className="masthead-row">
          <span className="masthead-date">{today}</span>
          <Link to="/search" className="masthead-search">
            Search &rarr;
          </Link>
        </div>
        <Link to="/" className="masthead-title">
          Valley Express News
        </Link>
        <p className="masthead-tag">Independent local news, since the presses started rolling.</p>
      </div>
      <nav className="masthead-nav">
        <div className="container nav-row">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            Front Page
          </NavLink>
          {categories.map((c) => (
            <NavLink key={c.id} to={`/category/${c.slug}`} className={({ isActive }) => (isActive ? "active" : "")}>
              {c.name}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  );
}

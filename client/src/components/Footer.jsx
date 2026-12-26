import { Link } from "react-router-dom";
import { getRssFeedUrl } from "../api";
import "./Footer.css";

export default function Footer({ categories }) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <div className="footer-title">Valley Express News</div>
          <p className="footer-desc">
            Locally owned, locally reported. Tips: <a href="mailto:newsroom@valleyexpressnews.example">newsroom@valleyexpressnews.example</a>
          </p>
        </div>
        <div>
          <div className="footer-heading">Sections</div>
          <ul>
            {categories.map((c) => (
              <li key={c.id}>
                <Link to={`/category/${c.slug}`}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="footer-heading">Newsroom</div>
          <ul>
            <li>
              <Link to="/admin/login">Staff login</Link>
            </li>
            <li>
              <Link to="/journalist/apply">Apply to be a journalist</Link>
            </li>
            <li>
              <a href={getRssFeedUrl()}>RSS feed</a>
            </li>
          </ul>
        </div>
      </div>
      <div className="footer-bottom container">&copy; {new Date().getFullYear()} Valley Express News. All rights reserved.</div>
    </footer>
  );
}

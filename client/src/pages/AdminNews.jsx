import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { deleteArticle, getAdminArticles, getCategories } from "../api";
import "./Admin.css";

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value.replace(" ", "T")}Z`);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "—";
}

function isExpired(article) {
  if (!article.expires_at) return false;
  return new Date(`${article.expires_at.replace(" ", "T")}Z`).getTime() <= Date.now();
}

export default function AdminNews() {
  const [categories, setCategories] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [filters, setFilters] = useState({ search: "", category: "", status: "all" });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/admin/login");
      return;
    }
    if (localStorage.getItem("role") !== "admin") {
      navigate("/admin");
      return;
    }
    setAuthorized(true);
  }, [navigate]);

  useEffect(() => {
    if (!authorized) return undefined;
    let active = true;
    getCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [authorized]);

  useEffect(() => {
    if (!authorized) return undefined;
    let active = true;
    setLoading(true);
    setError(null);
    getAdminArticles({ ...filters, page })
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authorized, filters, page, refreshKey]);

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setFilters({
      search: searchText.trim(),
      category: categoryFilter,
      status: statusFilter
    });
  }

  function clearFilters() {
    setSearchText("");
    setCategoryFilter("");
    setStatusFilter("all");
    setPage(1);
    setFilters({ search: "", category: "", status: "all" });
  }

  async function onDelete(article) {
    if (!confirm(`Delete "${article.title}"? This cannot be undone.`)) return;
    try {
      await deleteArticle(article.id);
      if (result.articles.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setRefreshKey((current) => current + 1);
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const totalPages = result?.totalPages || 0;

  return (
    <div className="container admin-wide">
      <div className="admin-header-row">
        <div>
          <Link to="/admin" className="admin-back-link">← Newsroom dashboard</Link>
          <h1 className="section-heading">Manage News</h1>
        </div>
        <Link to="/admin/new" className="admin-btn-primary">+ New Article</Link>
      </div>

      <form className="news-filter-form" onSubmit={applyFilters}>
        <label>
          Search news
          <input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            maxLength={120}
            placeholder="Search title, summary, or author"
          />
        </label>
        <label>
          Category
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.slug}>{category.name}</option>
            ))}
          </select>
        </label>
        <label>
          Expiration
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">All articles</option>
            <option value="active">Public (not expired)</option>
            <option value="expired">Expired</option>
            <option value="no-expiry">No expiration set</option>
          </select>
        </label>
        <div className="news-filter-actions">
          <button type="submit" className="admin-btn-primary">Apply filters</button>
          <button type="button" className="admin-btn-ghost" onClick={clearFilters}>Clear</button>
        </div>
      </form>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {loading && <p className="admin-hint" role="status">Loading articles…</p>}
      {!loading && result && (
        <>
          <p className="admin-hint">{result.total} article{result.total === 1 ? "" : "s"} found.</p>
          {result.articles.length === 0 ? (
            <p className="admin-hint">No articles match these filters.</p>
          ) : (
            <table className="admin-table news-management-table">
              <thead>
                <tr>
                  <th>News</th>
                  <th>Category</th>
                  <th>Author</th>
                  <th>Published</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {result.articles.map((article) => {
                  const expired = isExpired(article);
                  return (
                    <tr key={article.id}>
                      <td>
                        {expired ? article.title : <Link to={`/article/${article.slug}`}>{article.title}</Link>}
                      </td>
                      <td>{article.category}</td>
                      <td>{article.author}</td>
                      <td>{formatDate(article.published_at)}</td>
                      <td>{article.expires_at ? formatDate(article.expires_at) : "Never"}</td>
                      <td>
                        <span className={`tag ${expired ? "tag-red" : "tag-gold"}`}>
                          {expired ? "Expired" : "Public"}
                        </span>
                      </td>
                      <td className="admin-actions">
                        <Link to={`/admin/edit/${article.id}`}>Edit</Link>
                        <button type="button" className="admin-link-danger" onClick={() => onDelete(article)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <div className="news-pagination">
            <button
              type="button"
              className="admin-btn-ghost"
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>
            <span className="admin-hint">
              Page {totalPages ? page : 0} of {totalPages}
            </span>
            <button
              type="button"
              className="admin-btn-ghost"
              disabled={!totalPages || page >= totalPages || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </div>
  );
}

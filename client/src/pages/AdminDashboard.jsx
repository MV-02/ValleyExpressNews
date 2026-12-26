import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createCategory,
  deleteCategory,
  deleteArticle,
  getCategories,
  getJournalistApplications,
  getManagedArticles,
  updateCategory,
  updateJournalistApplication
} from "../api";
import "./Admin.css";

export default function AdminDashboard() {
  const [articles, setArticles] = useState([]);
  const [applications, setApplications] = useState([]);
  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategory, setEditingCategory] = useState(null);
  const [error, setError] = useState(null);
  const [role] = useState(() => localStorage.getItem("role") || "admin");
  const navigate = useNavigate();

  async function load() {
    setError(null);
    try {
      if (role === "admin") {
        const [journalistApplications, availableCategories] = await Promise.all([
          getJournalistApplications(),
          getCategories()
        ]);
        setApplications(journalistApplications);
        setCategories(availableCategories);
        setArticles([]);
      } else {
        setArticles(await getManagedArticles());
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/admin/login");
      return;
    }
    load();
  }, [navigate, role]);

  async function onDelete(id) {
    if (!confirm("Delete this article? This cannot be undone.")) return;
    try {
      await deleteArticle(id);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function onApplicationDecision(id, status) {
    try {
      await updateJournalistApplication(id, status);
      setApplications((current) => current.filter((application) => application.id !== id));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function onCreateCategory(event) {
    event.preventDefault();
    try {
      await createCategory(newCategoryName);
      setNewCategoryName("");
      window.dispatchEvent(new Event("categories-updated"));
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function onUpdateCategory(event, id) {
    event.preventDefault();
    try {
      await updateCategory(id, editingCategory.name);
      setEditingCategory(null);
      window.dispatchEvent(new Event("categories-updated"));
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function onDeleteCategory(category) {
    if (!confirm(`Delete the "${category.name}" category?`)) return;
    try {
      await deleteCategory(category.id);
      window.dispatchEvent(new Event("categories-updated"));
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("displayName");
    navigate("/admin/login");
  }

  return (
    <div className="container admin-wide">
      <div className="admin-header-row">
        <h1 className="section-heading">{role === "admin" ? "Newsroom Dashboard" : "My Articles"}</h1>
        <div>
          {role === "admin" && (
            <Link to="/admin/news" className="admin-btn-ghost">
              Manage news
            </Link>
          )}
          <Link to="/admin/new" className="admin-btn-primary">
            + New Article
          </Link>
          <button onClick={logout} className="admin-btn-ghost">
            Log out
          </button>
        </div>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}

      {role === "admin" && (
        <section className="applications-section">
          <h2 className="applications-heading">Journalist applications</h2>
          {applications.length === 0 ? (
            <p className="admin-hint">No applications awaiting review.</p>
          ) : (
            <ul className="application-list">
              {applications.map((application) => (
                <li key={application.id} className="application-card">
                  <div>
                    <strong>{application.name}</strong>
                    <a href={`mailto:${application.email}`}>{application.email}</a>
                    <span className="admin-hint">Applied {new Date(`${application.created_at}Z`).toLocaleDateString()}</span>
                  </div>
                  <div className="application-actions">
                    <button className="admin-btn-primary" onClick={() => onApplicationDecision(application.id, "approved")}>
                      Approve
                    </button>
                    <button className="admin-btn-ghost" onClick={() => onApplicationDecision(application.id, "rejected")}>
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {role === "admin" && (
        <section className="applications-section">
          <h2 className="applications-heading">News categories</h2>
          <p className="admin-hint">Journalists can choose these categories when they publish or edit an article.</p>
          <form className="category-create-form" onSubmit={onCreateCategory}>
            <label>
              Add a category
              <input
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
                maxLength={60}
                required
              />
            </label>
            <button type="submit" className="admin-btn-primary">Add category</button>
          </form>
          <ul className="category-list">
            {categories.map((category) => (
              <li key={category.id} className="category-row">
                {editingCategory?.id === category.id ? (
                  <form className="category-edit-form" onSubmit={(event) => onUpdateCategory(event, category.id)}>
                    <label>
                      Category name
                      <input
                        value={editingCategory.name}
                        onChange={(event) => setEditingCategory({ ...editingCategory, name: event.target.value })}
                        maxLength={60}
                        required
                        autoFocus
                      />
                    </label>
                    <div className="category-actions">
                      <button type="submit" className="admin-btn-primary">Save</button>
                      <button type="button" className="admin-btn-ghost" onClick={() => setEditingCategory(null)}>
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <strong>{category.name}</strong>
                    <div className="category-actions">
                      <button
                        type="button"
                        className="admin-btn-ghost"
                        onClick={() => setEditingCategory({ id: category.id, name: category.name })}
                      >
                        Edit
                      </button>
                      <button type="button" className="admin-link-danger" onClick={() => onDeleteCategory(category)}>
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {role === "admin" ? (
        <section className="applications-section">
          <h2 className="applications-heading">News management</h2>
          <p className="admin-hint">Search, filter, edit, and remove published articles from the news management page.</p>
          <Link to="/admin/news" className="admin-btn-primary">Open news management</Link>
        </section>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Author</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {articles.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link to={`/article/${a.slug}`}>{a.title}</Link>
                </td>
                <td>{a.category}</td>
                <td>{a.author}</td>
                <td className="admin-actions">
                  <Link to={`/admin/edit/${a.id}`}>Edit</Link>
                  <button onClick={() => onDelete(a.id)} className="admin-link-danger">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  createArticle,
  getCategories,
  getManagedArticle,
  getMediaUrl,
  updateArticle
} from "../api";
import "./Admin.css";

function defaultExpiresAt() {
  const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function toLocalDateTime(value) {
  if (!value) return "";
  const normalized = value.replace(" ", "T");
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized);
  const date = new Date(hasTimezone ? normalized : `${normalized}Z`);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

const empty = {
  title: "",
  summary: "",
  content: "",
  category_id: "",
  author: "",
  image_url: "",
  media_type: "image",
  expires_at: "",
  is_breaking: false,
  is_featured: false
};

export default function AdminEditor() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(() => ({ ...empty, expires_at: defaultExpiresAt() }));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [mediaFile, setMediaFile] = useState(null);
  const [localMediaUrl, setLocalMediaUrl] = useState("");
  const mediaInputRef = useRef(null);
  const [role] = useState(() => localStorage.getItem("role") || "admin");
  const navigate = useNavigate();

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/admin/login");
      return;
    }
    getCategories()
      .then((cats) => {
        setCategories(cats);
        if (!isEdit) {
          setForm((current) => ({
            ...current,
            category_id: cats[0]?.id || "",
            author: role === "journalist" ? localStorage.getItem("displayName") || "" : ""
          }));
        }
      })
      .catch((requestError) => setError(requestError.message));
  }, [navigate, isEdit, role]);

  useEffect(() => {
    if (!mediaFile) {
      setLocalMediaUrl("");
      return undefined;
    }

    const objectUrl = URL.createObjectURL(mediaFile);
    setLocalMediaUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [mediaFile]);

  useEffect(() => {
    if (!isEdit) return;
    Promise.all([getManagedArticle(id), getCategories()])
      .then(([found, cats]) => {
        const cat = cats.find((c) => c.slug === found.category_slug);
        setForm({
          title: found.title,
          summary: found.summary,
          content: found.content,
          category_id: cat?.id || "",
          author: found.author,
          image_url: found.image_url || "",
          media_type: found.media_type || "image",
          expires_at: toLocalDateTime(found.expires_at),
          is_breaking: Boolean(found.is_breaking),
          is_featured: Boolean(found.is_featured)
        });
      })
      .catch((requestError) => setError(requestError.message));
  }, [id, isEdit]);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function clearMediaSelection() {
    setMediaFile(null);
    if (mediaInputRef.current) mediaInputRef.current.value = "";
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        category_id: Number(form.category_id),
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : ""
      };
      if (isEdit) {
        await updateArticle(id, payload, mediaFile);
      } else {
        await createArticle(payload, mediaFile);
      }
      navigate(role === "admin" ? "/admin/news" : "/admin");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container admin-narrow">
      <h1 className="section-heading">{isEdit ? "Edit Article" : "New Article"}</h1>
      <form onSubmit={onSubmit} className="admin-form">
        <label>
          Title
          <input value={form.title} onChange={(e) => update("title", e.target.value)} required />
        </label>
        <label>
          Summary
          <textarea rows={2} value={form.summary} onChange={(e) => update("summary", e.target.value)} required />
        </label>
        <label>
          Content (separate paragraphs with a blank line)
          <textarea rows={10} value={form.content} onChange={(e) => update("content", e.target.value)} required />
        </label>
        <label>
          Category
          <select value={form.category_id} onChange={(e) => update("category_id", e.target.value)} required>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Expiration date and time
          <input
            type="datetime-local"
            value={form.expires_at}
            onChange={(e) => update("expires_at", e.target.value)}
            required={!isEdit}
          />
        </label>
        <p className="admin-hint">
          New articles expire after 7 days by default. Existing articles without an expiration remain public until one is set.
        </p>
        {role === "admin" && (
          <label>
            Author
            <input value={form.author} onChange={(e) => update("author", e.target.value)} required />
          </label>
        )}
        <label>
          Image URL (optional)
          <input value={form.image_url} onChange={(e) => update("image_url", e.target.value)} placeholder="https://..." />
        </label>
        <label>
          Upload image or video (optional)
          <input
            ref={mediaInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;
              setMediaFile(file);
              if (file) update("media_type", file.type.startsWith("video/") ? "video" : "image");
            }}
          />
        </label>
        <p className="admin-hint">JPEG, PNG, GIF, WebP, MP4, or WebM. Maximum file size: 100 MB.</p>
        {(localMediaUrl || form.image_url) && (
          <div className="admin-media-preview">
            {((mediaFile?.type.startsWith("video/")) || (!mediaFile && form.media_type === "video")) ? (
              <video src={localMediaUrl || getMediaUrl(form.image_url)} controls playsInline preload="metadata" />
            ) : (
              <img src={localMediaUrl || getMediaUrl(form.image_url)} alt="Article media preview" />
            )}
            {mediaFile ? (
              <button type="button" className="admin-btn-ghost" onClick={clearMediaSelection}>
                Clear selected file
              </button>
            ) : (
              <button
                type="button"
                className="admin-btn-ghost"
                onClick={() => {
                  update("image_url", "");
                  update("media_type", "image");
                }}
              >
                Remove current media
              </button>
            )}
          </div>
        )}
        {role === "admin" && (
          <div className="admin-checkboxes">
            <label className="checkbox-label">
              <input type="checkbox" checked={form.is_breaking} onChange={(e) => update("is_breaking", e.target.checked)} />
              Mark as breaking
            </label>
            <label className="checkbox-label">
              <input type="checkbox" checked={form.is_featured} onChange={(e) => update("is_featured", e.target.checked)} />
              Feature on front page
            </label>
          </div>
        )}
        {error && <p className="admin-error">{error}</p>}
        <button type="submit" className="admin-btn-primary" disabled={saving}>
          {saving ? "Saving…" : isEdit ? "Save changes" : "Publish article"}
        </button>
      </form>
    </div>
  );
}

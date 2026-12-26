import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getArticle, getMediaUrl } from "../api";
import "./Article.css";

export default function Article() {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setArticle(null);
    setError(null);
    getArticle(slug).then(setArticle).catch((e) => setError(e.message));
  }, [slug]);

  if (error) return <p className="container status">{error}</p>;
  if (!article) return <p className="container status">Loading&hellip;</p>;

  const published = new Date(article.published_at + "Z").toLocaleString(undefined, {
    dateStyle: "long",
    timeStyle: "short"
  });

  return (
    <article className="container article-page">
      <Link to={`/category/${article.category_slug}`} className="eyebrow">
        {article.category}
      </Link>
      <h1 className="article-title">{article.title}</h1>
      <p className="article-summary">{article.summary}</p>
      <div className="article-byline">
        By <strong>{article.author}</strong> &middot; {published}
        {article.is_breaking ? <span className="breaking-badge">Breaking</span> : null}
      </div>
      {article.image_url && (
        <div className="article-image">
          {article.media_type === "video" ? (
            <video src={getMediaUrl(article.image_url)} controls playsInline preload="metadata" />
          ) : (
            <img src={getMediaUrl(article.image_url)} alt="" />
          )}
        </div>
      )}
      <div className="article-body">
        {article.content.split("\n\n").map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </article>
  );
}

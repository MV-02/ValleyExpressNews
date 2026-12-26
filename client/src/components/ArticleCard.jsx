import { Link } from "react-router-dom";
import { getMediaUrl } from "../api";
import "./ArticleCard.css";

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr + "Z").getTime()) / 1000;
  if (diff < 3600) return `${Math.max(1, Math.round(diff / 60))}m ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
  return `${Math.round(diff / 86400)}d ago`;
}

export default function ArticleCard({ article, size = "regular" }) {
  return (
    <article className={`card card-${size}`}>
      {article.image_url && (
        article.media_type === "video" ? (
          <div className="card-image-link card-video">
            <video src={getMediaUrl(article.image_url)} controls preload="metadata" playsInline aria-label={`Video for ${article.title}`} />
          </div>
        ) : (
          <Link to={`/article/${article.slug}`} className="card-image-link">
            <img src={getMediaUrl(article.image_url)} alt="" loading="lazy" />
          </Link>
        )
      )}
      <div className="card-body">
        <span className="eyebrow">{article.category}</span>
        <h3 className="card-title">
          <Link to={`/article/${article.slug}`}>{article.title}</Link>
        </h3>
        {size !== "small" && <p className="card-summary">{article.summary}</p>}
        <div className="card-meta">
          <span>{article.author}</span>
          <span className="dot">&middot;</span>
          <span>{timeAgo(article.published_at)}</span>
        </div>
      </div>
    </article>
  );
}

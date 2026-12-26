import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getArticles } from "../api";
import ArticleCard from "../components/ArticleCard";
import "./Home.css";

export default function Category({ categories }) {
  const { slug } = useParams();
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const category = categories.find((c) => c.slug === slug);

  useEffect(() => {
    setLoading(true);
    getArticles({ category: slug })
      .then(setArticles)
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <div className="container home">
      <h1 className="section-heading" style={{ marginTop: 32 }}>
        {category ? category.name : slug}
      </h1>
      {loading ? (
        <p className="status">Loading&hellip;</p>
      ) : articles.length === 0 ? (
        <p className="status">No stories in this section yet.</p>
      ) : (
        <div className="latest-grid">
          {articles.map((a) => (
            <ArticleCard key={a.id} article={a} />
          ))}
        </div>
      )}
    </div>
  );
}

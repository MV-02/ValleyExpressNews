import { useEffect, useState } from "react";
import { getArticles } from "../api";
import ArticleCard from "../components/ArticleCard";
import "./Home.css";

export default function Home({ categories }) {
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getArticles({ featured: 1, limit: 4 }), getArticles({ limit: 12 })])
      .then(([f, l]) => {
        setFeatured(f);
        setLatest(l);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="container status">Loading the front page&hellip;</p>;

  const [lead, ...rest] = featured;

  return (
    <div className="container home">
      {lead && (
        <section className="hero">
          <div className="hero-lead">
            <ArticleCard article={lead} size="large" />
          </div>
          <div className="hero-side">
            {rest.slice(0, 3).map((a) => (
              <ArticleCard key={a.id} article={a} size="small" />
            ))}
          </div>
        </section>
      )}

      <section className="latest-section">
        <h2 className="section-heading">Latest Reports</h2>
        <div className="latest-grid">
          {latest.map((a) => (
            <ArticleCard key={a.id} article={a} />
          ))}
        </div>
      </section>

      <section className="sections-index">
        {categories.map((c) => (
          <CategoryPreview key={c.id} category={c} />
        ))}
      </section>
    </div>
  );
}

function CategoryPreview({ category }) {
  const [articles, setArticles] = useState([]);
  useEffect(() => {
    getArticles({ category: category.slug, limit: 3 }).then(setArticles);
  }, [category.slug]);

  if (articles.length === 0) return null;

  return (
    <div className="category-preview">
      <h2 className="section-heading">{category.name}</h2>
      <div className="latest-grid">
        {articles.map((a) => (
          <ArticleCard key={a.id} article={a} size="small" />
        ))}
      </div>
    </div>
  );
}

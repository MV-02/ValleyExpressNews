import { useEffect, useState } from "react";
import { Routes, Route } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import BreakingTicker from "./components/BreakingTicker";
import Home from "./pages/Home";
import Category from "./pages/Category";
import Article from "./pages/Article";
import Search from "./pages/Search";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import AdminEditor from "./pages/AdminEditor";
import AdminNews from "./pages/AdminNews";
import JournalistApplication from "./pages/JournalistApplication";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import { getCategories, getArticles } from "./api";

export default function App() {
  const [categories, setCategories] = useState([]);
  const [breaking, setBreaking] = useState([]);

  useEffect(() => {
    const loadCategories = () => getCategories().then(setCategories);
    loadCategories();
    getArticles({ breaking: 1 }).then(setBreaking);

    window.addEventListener("categories-updated", loadCategories);
    return () => window.removeEventListener("categories-updated", loadCategories);
  }, []);

  return (
    <>
      <Header categories={categories} />
      <BreakingTicker items={breaking} />
      <main>
        <Routes>
          <Route path="/" element={<Home categories={categories} />} />
          <Route path="/category/:slug" element={<Category categories={categories} />} />
          <Route path="/article/:slug" element={<Article />} />
          <Route path="/search" element={<Search />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/journalist/apply" element={<JournalistApplication />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/news" element={<AdminNews />} />
          <Route path="/admin/new" element={<AdminEditor />} />
          <Route path="/admin/edit/:id" element={<AdminEditor />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer categories={categories} />
    </>
  );
}

function NotFound() {
  return <p className="container" style={{ padding: "80px 20px", textAlign: "center" }}>Page not found.</p>;
}

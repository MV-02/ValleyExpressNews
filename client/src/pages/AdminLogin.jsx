import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../api";
import "./Admin.css";

export default function AdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      const { token, role, name } = await login(username, password);
      localStorage.setItem("token", token);
      localStorage.setItem("role", role);
      localStorage.setItem("displayName", name);
      navigate("/admin");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="container admin-narrow">
      <h1 className="section-heading">Newsroom Login</h1>
      <form onSubmit={onSubmit} className="admin-form">
        <label>
          Username or journalist email
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <p className="admin-error">{error}</p>}
        <button type="submit" className="admin-btn-primary">
          Log in
        </button>
        <Link to="/forgot-password">Forgot password?</Link>
        <p className="admin-hint">Journalists can sign in after the site owner approves their application.</p>
        <Link to="/journalist/apply">Apply to be a journalist</Link>
      </form>
    </div>
  );
}

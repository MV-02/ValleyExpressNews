import { useState } from "react";
import { Link } from "react-router-dom";
import { applyAsJournalist } from "../api";
import "./Admin.css";

export default function JournalistApplication() {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError(null);
    try {
      await applyAsJournalist(form);
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="container admin-narrow">
      <h1 className="section-heading">Apply to be a Journalist</h1>
      {submitted ? (
        <div className="application-confirmation">
          <p>Your application is with the site owner for review.</p>
          <p>You can log in after it has been approved.</p>
          <Link to="/admin/login">Return to staff login</Link>
        </div>
      ) : (
        <>
          <p className="admin-hint">Create an account to request newsroom access. The site owner must approve your application before you can sign in or publish.</p>
          <form onSubmit={onSubmit} className="admin-form">
            <label>
              Full name
              <input
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                autoComplete="name"
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                autoComplete="email"
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                value={form.password}
                onChange={(event) => update("password", event.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            {error && <p className="admin-error">{error}</p>}
            <button type="submit" className="admin-btn-primary">Submit application</button>
            <Link to="/admin/login">Already approved? Staff login</Link>
          </form>
        </>
      )}
    </div>
  );
}

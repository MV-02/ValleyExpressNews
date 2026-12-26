import { useState } from "react";
import { Link } from "react-router-dom";
import { requestPasswordReset } from "../api";
import "./Admin.css";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError(null);
    try {
      await requestPasswordReset(email);
      setSubmitted(true);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="container admin-narrow">
      <h1 className="section-heading">Forgot password?</h1>
      {submitted ? (
        <div className="application-confirmation" role="status">
          <p>If an account exists for that email, a password reset link will be sent.</p>
          <Link to="/admin/login">Return to newsroom login</Link>
        </div>
      ) : (
        <>
          <p className="admin-hint">Enter the email address linked to your account. The reset link expires after one hour.</p>
          <form onSubmit={onSubmit} className="admin-form">
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                autoFocus
                required
              />
            </label>
            {error && <p className="admin-error" role="alert">{error}</p>}
            <button type="submit" className="admin-btn-primary">Send reset link</button>
            <Link to="/admin/login">Back to newsroom login</Link>
          </form>
        </>
      )}
    </div>
  );
}

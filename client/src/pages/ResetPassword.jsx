import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { resetPassword } from "../api";
import "./Admin.css";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState(null);
  const [resetComplete, setResetComplete] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    try {
      await resetPassword(token, password);
      setResetComplete(true);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="container admin-narrow">
      <h1 className="section-heading">Reset your password</h1>
      {resetComplete ? (
        <div className="application-confirmation" role="status">
          <p>Your password has been updated.</p>
          <Link to="/admin/login">Sign in</Link>
        </div>
      ) : !token ? (
        <div className="application-confirmation">
          <p>This reset link is invalid or has expired.</p>
          <Link to="/forgot-password">Request another link</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="admin-form">
          <label>
            New password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          {error && <p className="admin-error" role="alert">{error}</p>}
          <button type="submit" className="admin-btn-primary">Update password</button>
        </form>
      )}
    </div>
  );
}

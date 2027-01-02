import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { fieldErrorsFromApiError } from "../api/client";

function AuthPage({ initialMode = "login" }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const { isAuthenticated, isLoading, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = location.state?.from || "/";

  if (!isLoading && isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setFieldErrors({});
  }

  function validateForm() {
    const errors = {};
    if (mode === "register" && name.trim().length < 2) {
      errors.name = "Name must be at least 2 characters.";
    }
    if (!email.trim() || !email.includes("@")) {
      errors.email = "Please enter a valid email address.";
    }
    if (mode === "register" && password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    } else if (!password) {
      errors.password = "Password is required.";
    }
    if (mode === "register" && password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      if (mode === "login") {
        await login({ email: email.trim(), password });
      } else {
        await register({
          name: name.trim(),
          email: email.trim(),
          password,
          confirmPassword,
        });
      }
      navigate(destination, { replace: true });
    } catch (err) {
      setFieldErrors(fieldErrorsFromApiError(err));
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card">
      <div style={{ textAlign: "center", marginBottom: "1.25rem" }}>
        <h1>{mode === "login" ? "Welcome Back" : "Create Account"}</h1>
        <p className="form-hint">
          {mode === "login"
            ? "Sign in to write and manage your BlogCraft posts."
            : "Join BlogCraft and start sharing your stories."}
        </p>
      </div>

      <div className="auth-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          className={`auth-tab${mode === "login" ? " active" : ""}`}
          onClick={() => switchMode("login")}
        >
          Login
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          className={`auth-tab${mode === "register" ? " active" : ""}`}
          onClick={() => switchMode("register")}
        >
          Register
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit} noValidate>
        {mode === "register" && (
          <div className="form-group">
            <label htmlFor="auth-name" className="form-label">
              Name
            </label>
            <input
              id="auth-name"
              type="text"
              className="form-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your display name"
              autoComplete="name"
            />
            {fieldErrors.name && (
              <div className="form-error">{fieldErrors.name}</div>
            )}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="auth-email" className="form-label">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            className="form-input"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
          />
          {fieldErrors.email && (
            <div className="form-error">{fieldErrors.email}</div>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="auth-password" className="form-label">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            className="form-input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={
              mode === "register" ? "At least 8 characters" : "Your password"
            }
            autoComplete={
              mode === "register" ? "new-password" : "current-password"
            }
          />
          {fieldErrors.password && (
            <div className="form-error">{fieldErrors.password}</div>
          )}
        </div>

        {mode === "register" && (
          <div className="form-group">
            <label htmlFor="auth-confirm-password" className="form-label">
              Confirm Password
            </label>
            <input
              id="auth-confirm-password"
              type="password"
              className="form-input"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Re-enter your password"
              autoComplete="new-password"
            />
            {fieldErrors.confirmPassword && (
              <div className="form-error">{fieldErrors.confirmPassword}</div>
            )}
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: "100%", marginTop: "0.5rem" }}
          disabled={submitting}
        >
          {submitting
            ? mode === "login"
              ? "Signing in..."
              : "Creating account..."
            : mode === "login"
              ? "Login"
              : "Register"}
        </button>
      </form>
    </section>
  );
}

export default AuthPage;

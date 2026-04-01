import { useState } from "react";

export function LoginPage({ onLogin }) {
  const [credentials, setCredentials] = useState({ username: "admin", password: "admin123" });
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    try {
      setError("");
      await onLogin(credentials);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="login-shell">
      <div className="login-card">
        <div>
          <p className="eyebrow">Gestion professionnelle</p>
          <h1>Best Power</h1>
          <p>Gestion simple du stock, des ventes et des factures pour votre boutique.</p>
        </div>
        <form onSubmit={submit} className="form-grid">
          <input
            value={credentials.username}
            onChange={(e) => setCredentials({ ...credentials, username: e.target.value })}
            placeholder="Nom utilisateur"
            autoComplete="username"
          />
          <input
            type="password"
            value={credentials.password}
            onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
            placeholder="Mot de passe"
            autoComplete="current-password"
          />
          {error ? <div className="error-box">{error}</div> : null}
          <button className="primary-button" type="submit">
            Se connecter
          </button>
        </form>
      </div>
    </div>
  );
}

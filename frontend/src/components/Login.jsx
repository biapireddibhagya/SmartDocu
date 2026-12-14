
import React, { useState } from "react";
import api from "../api";

function Login({ onLogin, onShowSignup }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      const response = await api.post("/login", {
        email,
        password
      });

      localStorage.setItem("token", response.data.token);

      if (onLogin) {
        onLogin(response.data);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Login failed. Check your details."
      );
    }
  };

  const handleForgotPassword = async () => {
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Please enter your registered email first.");
      return;
    }

    try {
      setForgotLoading(true);

      const response = await api.post("/forgot-password", {
        email
      });

      setMessage(response.data.message);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to send reset email. Please try again."
      );
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={handleLogin}>
        <h1>Welcome to SmartDoc</h1>
        <p>Login to access your documents</p>

        {error && <p className="auth-error">{error}</p>}
        {message && <p>{message}</p>}

        <label>Email</label>
        <input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label>Password</label>
        <input
          type="password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <p
          onClick={handleForgotPassword}
          style={{
            textAlign: "right",
            color: "#2563eb",
            cursor: "pointer",
            fontSize: "14px"
          }}
        >
          {forgotLoading ? "Sending..." : "Forgot Password?"}
        </p>

        <button type="submit">Login</button>

        <p>
          Don't have an account?{" "}
          <span onClick={onShowSignup}>Sign Up</span>
        </p>
      </form>
    </div>
  );
}

export default Login;

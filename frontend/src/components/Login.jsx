
import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import api from "../api";

function Login({ onLogin, onShowSignup }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      const response = await api.post("/login", { email, password });
      localStorage.setItem("token", response.data.token);

      if (onLogin) onLogin(response.data);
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
      const response = await api.post("/forgot-password", { email });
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

        <div
          style={{
            display: "flex",
            alignItems: "center",
            width: "100%",
            height: "45px",
            border: "1px solid #ccc",
            borderRadius: "6px",
            backgroundColor: "#fff",
            boxSizing: "border-box",
            overflow: "hidden"
          }}
        >
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{
              flex: "1",
              minWidth: "0",
              width: "0",
              height: "100%",
              padding: "0 12px",
              margin: "0",
              border: "none",
              outline: "none",
              boxShadow: "none",
              background: "transparent",
              boxSizing: "border-box"
            }}
          />

          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            style={{
              flexShrink: "0",
              width: "44px",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0",
              margin: "0",
              border: "none",
              borderRadius: "0",
              outline: "none",
              boxShadow: "none",
              background: "transparent",
              color: "#142b4a",
              cursor: "pointer"
            }}
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>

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

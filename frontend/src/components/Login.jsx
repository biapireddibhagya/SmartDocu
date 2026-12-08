
import React, { useState } from "react";
import axios from "axios";

function Login({ onLogin, onShowSignup }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const response = await axios.post(
        "http://localhost:5000/api/login",
        { email, password }
      );

      const token = response.data.token;
      localStorage.setItem("token", token);

      if (onLogin) {
        onLogin(response.data);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Login failed. Check your details."
      );
    }
  };

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={handleLogin}>
        <h1>Welcome to SmartDoc</h1>
        <p>Login to access your documents</p>

        {error && <p className="auth-error">{error}</p>}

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

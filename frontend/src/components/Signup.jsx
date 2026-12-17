
import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import api from "../api";

function Signup({ onShowLogin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSignup = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      await api.post("/signup", {
        name,
        email,
        password
      });

      setSuccess("Account created successfully! Please login.");
      setName("");
      setEmail("");
      setPassword("");
      setShowPassword(false);
    } catch (err) {
      setError(
        err.response?.data?.message || "Signup failed. Please try again."
      );
    }
  };

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={handleSignup}>
        <h1>Create Account</h1>
        <p>Join SmartDoc today</p>

        {error && <p className="auth-error">{error}</p>}
        {success && <p className="auth-success">{success}</p>}

        <label>Full Name</label>
        <input
          type="text"
          placeholder="Enter your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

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
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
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

        <button type="submit">Sign Up</button>

        <p>
          Already have an account?{" "}
          <span onClick={onShowLogin}>Login</span>
        </p>
      </form>
    </div>
  );
}

export default Signup;

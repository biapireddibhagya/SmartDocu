
import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import api from "../api";

function ResetPassword() {
  const token = window.location.pathname.split("/").pop();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleReset = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await api.post(
        `/reset-password/${token}`,
        { password }
      );

      setMessage(response.data.message);

      setTimeout(() => {
        window.location.href = "/";
      }, 2000);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Password reset failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const passwordBoxStyle = {
    display: "flex",
    alignItems: "center",
    width: "100%",
    height: "45px",
    border: "1px solid #ccc",
    borderRadius: "6px",
    backgroundColor: "#fff",
    boxSizing: "border-box",
    overflow: "hidden"
  };

  const inputStyle = {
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
  };

  const eyeButtonStyle = {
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
  };

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={handleReset}>
        <h1>Reset Password</h1>
        <p>Enter your new SmartDoc password.</p>

        {error && <p className="auth-error">{error}</p>}
        {message && <p>{message}</p>}

        <label>New Password</label>

        <div style={passwordBoxStyle}>
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Enter new password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
            style={inputStyle}
          />

          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            style={eyeButtonStyle}
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>

        <label>Confirm Password</label>

        <div style={passwordBoxStyle}>
          <input
            type={showConfirmPassword ? "text" : "password"}
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength={6}
            required
            style={inputStyle}
          />

          <button
            type="button"
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            aria-label={
              showConfirmPassword
                ? "Hide confirm password"
                : "Show confirm password"
            }
            style={eyeButtonStyle}
          >
            {showConfirmPassword ? (
              <EyeOff size={20} />
            ) : (
              <Eye size={20} />
            )}
          </button>
        </div>

        <button type="submit" disabled={loading}>
          {loading ? "Resetting..." : "Reset Password"}
        </button>
      </form>
    </div>
  );
}

export default ResetPassword;

import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <nav
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "14px 22px",
        background: "#0b1736",
        borderBottom: "1px solid #1f2937",
      }}
    >
      <h2 style={{ margin: 0, color: "white" }}>Shakti Telecom Services</h2>

      <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
        {!user && (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </>
        )}

        {user && (
          <>
            <span style={{ color: "white" }}>
              {user.name} ({user.role})
            </span>

            {user.role === "admin" && (
              <>
                <Link to="/admin">Admin</Link>
                <Link to="/admin/attendance">Attendance</Link>
                <Link to="/admin/live-tracking">Live Tracking</Link>
              </>
            )}

            {(user.role === "employee" || user.role === "admin") && (
              <Link to="/employee">Employee</Link>
            )}

            <button
              onClick={handleLogout}
              style={{
                background: "#ef4444",
                color: "white",
                border: "none",
                padding: "8px 12px",
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              Logout
            </button>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
import { Link, NavLink, useNavigate } from "react-router-dom";
import { LogOut, PenSquare, BookOpen } from "lucide-react";
import { useAuth } from "../context/AuthContext";

function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate("/");
    }
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand">
          <BookOpen size={22} aria-hidden="true" />
          <span>BLOGCRAFT</span>
        </Link>

        <nav className="navbar-links" aria-label="Primary navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `nav-link${isActive ? " active" : ""}`
            }
          >
            Home
          </NavLink>
          {isAuthenticated && (
            <NavLink
              to="/my-posts"
              className={({ isActive }) =>
                `nav-link${isActive ? " active" : ""}`
              }
            >
              My Posts
            </NavLink>
          )}
          <NavLink
            to="/write"
            className={({ isActive }) =>
              `nav-link${isActive ? " active" : ""}`
            }
          >
            Write
          </NavLink>
        </nav>

        <div className="navbar-actions">
          {isAuthenticated ? (
            <>
              <span className="nav-user">Hi, {user.name}</span>
              <button
                type="button"
                className="nav-btn-outline"
                onClick={handleLogout}
              >
                <LogOut size={16} aria-hidden="true" />
                Logout
              </button>
            </>
          ) : (
            <Link to="/auth" className="nav-btn-light">
              <PenSquare size={16} aria-hidden="true" />
              Login / Register
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;

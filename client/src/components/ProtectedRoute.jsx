import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <div className="loading-block">Checking your session...</div>;
  }

  if (!isAuthenticated) {
    return (
      <Navigate to="/auth" replace state={{ from: location.pathname }} />
    );
  }

  return children;
}

export default ProtectedRoute;

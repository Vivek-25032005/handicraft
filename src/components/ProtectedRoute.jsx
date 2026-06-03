import { Navigate, useLocation } from "react-router-dom";
import { isPageAllowed, getDefaultLandingPage } from "../utils/permissions";

function ProtectedRoute({ children }) {
    const role = localStorage.getItem("role");
    const location = useLocation();

    if (!role) {
        return <Navigate to="/login" replace />;
    }

    const path = location.pathname;
    if (path === "/" || path === "") {
        return <Navigate to={getDefaultLandingPage(role)} replace />;
    }

    if (!isPageAllowed(role, path)) {
        return <Navigate to={getDefaultLandingPage(role)} replace />;
    }

    return children;
}

export default ProtectedRoute;
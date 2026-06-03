import React from 'react';
import { Navigate } from 'react-router-dom';
import { getDefaultLandingPage } from '../utils/permissions';

export default function DefaultRedirect() {
    const role = localStorage.getItem("role") || "Admin";
    return <Navigate to={getDefaultLandingPage(role)} replace />;
}

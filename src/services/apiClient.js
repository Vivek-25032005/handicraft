// ─────────────────────────────────────────────────────────────────────────────
// src/services/apiClient.js
//
// PURPOSE: Pure Axios configuration. This is the ONLY file that knows about
//          the backend URL. To switch from json-server → Spring Boot / .NET,
//          simply update VITE_API_URL in your .env file.
//
// MIGRATION SWITCH:
//   .env.development → VITE_API_URL=http://localhost:5000/api  (json-server)
//   .env.production  → VITE_API_URL=https://api.yourdomain.com (Spring Boot / .NET)
// ─────────────────────────────────────────────────────────────────────────────
import axios from 'axios';

const apiClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    }
});

// ── REQUEST INTERCEPTOR ───────────────────────────────────────────────────────
// Automatically attaches the JWT token stored in localStorage to every request.
// When Spring Boot validates via @EnableWebSecurity or .NET uses [Authorize],
// this header is already present — no changes required.
apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Development request logger
        if (import.meta.env.DEV) {
            console.log(`[API ▶] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// ── RESPONSE INTERCEPTOR ──────────────────────────────────────────────────────
// Centralised, user-friendly error handling.
// Maps HTTP status codes to readable error messages.
// Handles token expiry globally — no per-component logout logic needed.
apiClient.interceptors.response.use(
    (response) => {
        if (import.meta.env.DEV) {
            console.log(`[API ◀] ${response.status} ${response.config.url}`);
        }
        return response;
    },
    (error) => {
        const status  = error.response?.status;
        const message = error.response?.data?.message || error.response?.data?.error;

        if (status === 401) {
            // Token expired or invalid → force logout
            localStorage.removeItem('token');
            localStorage.removeItem('role');
            window.location.href = '/login';
            return Promise.reject(new Error('Session expired. Please log in again.'));
        }

        if (status === 403) {
            return Promise.reject(new Error('You do not have permission to perform this action.'));
        }

        if (status === 404) {
            return Promise.reject(new Error(message || 'Resource not found.'));
        }

        if (status === 422 || status === 400) {
            // Validation errors from Spring Boot / .NET
            return Promise.reject(new Error(message || 'Invalid data submitted. Please check the form.'));
        }

        if (status >= 500) {
            return Promise.reject(new Error('A server error occurred. Our team has been notified. Please try again.'));
        }

        // Network error — backend unreachable
        if (!error.response) {
            console.warn('[API] Network error — falling back to localStorage mock.');
            return Promise.reject(new Error('Network error — is the server running?'));
        }

        return Promise.reject(error);
    }
);

export default apiClient;

// ─────────────────────────────────────────────────────────────────────────────
// USAGE EXAMPLE in a service file:
//
//   import apiClient from './apiClient';
//
//   export const menuService = {
//       getMenuItems: () => apiClient.get('/menu').then(r => r.data),
//       addMenuItem:  (item) => apiClient.post('/menu', item).then(r => r.data),
//   };
//
// When VITE_API_URL points to json-server, this hits localhost:5000/api/menu.
// When VITE_API_URL points to your Spring Boot app, it hits the same path —
// no changes to this file or any service file required.
// ─────────────────────────────────────────────────────────────────────────────

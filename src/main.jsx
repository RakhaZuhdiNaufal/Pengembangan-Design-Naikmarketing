import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { HistoryProvider } from './context/HistoryContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <HistoryProvider>
            <App />
          </HistoryProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);

// Flag mount
window.__DNM_MOUNTED = true;

// Hapus skeleton
requestAnimationFrame(() => {
  const initial = document.getElementById('initial-hero')
    || document.getElementById('initial-loader'); // legacy fallback
  if (initial) {
    initial.classList.add('is-hiding');
    setTimeout(() => initial.remove(), 350);
  }
});

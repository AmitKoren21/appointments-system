// Business screen: shows login / sign up when there is no token, otherwise the management screen
import { useEffect, useState } from 'react';
import { clearToken, getToken, setUnauthorizedHandler } from '../api.js';
import AuthScreen from './AuthScreen.jsx';
import Dashboard from './Dashboard.jsx';

function BusinessApp() {
  const [isLoggedIn, setIsLoggedIn] = useState(Boolean(getToken()));

  // If the server rejects the token (expired), api() calls this and we return to the login screen
  useEffect(() => {
    setUnauthorizedHandler(() => setIsLoggedIn(false));
  }, []);

  // Forgets the token and goes back to the login card
  const logout = () => {
    clearToken();
    setIsLoggedIn(false);
  };

  return isLoggedIn
    ? <Dashboard onLogout={logout} />
    : <AuthScreen onLogin={() => setIsLoggedIn(true)} />;
}

export default BusinessApp;

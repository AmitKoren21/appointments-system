// Business screen: shows login / sign up when there is no token, otherwise the management screen
import { useEffect, useState } from 'react';
import { clearToken, getToken, setUnauthorizedHandler } from '../api.js';
import AuthScreen from './AuthScreen.jsx';
import Dashboard from './Dashboard.jsx';

function BusinessApp() {
  const [isLoggedIn, setIsLoggedIn] = useState(Boolean(getToken()));

  const [isNewBusiness, setIsNewBusiness] = useState(false); // just signed up: open the setup steps

  // If the server rejects the token (expired), api() calls this and we return to the login screen
  useEffect(() => {
    setUnauthorizedHandler(() => setIsLoggedIn(false));
  }, []);

  // After login or sign up
  const login = (isSignup) => {
    setIsNewBusiness(isSignup);
    setIsLoggedIn(true);
  };

  // Forgets the token and goes back to the login card
  const logout = () => {
    clearToken();
    setIsLoggedIn(false);
  };

  return isLoggedIn
    ? <Dashboard isNewBusiness={isNewBusiness} onLogout={logout} />
    : <AuthScreen onLogin={login} />;
}

export default BusinessApp;

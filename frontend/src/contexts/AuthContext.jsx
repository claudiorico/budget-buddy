import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};

const CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;
const SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.appdata';
const USER_KEY = 'bb_user';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = sessionStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  const tokenClientRef = useRef(null);
  const accessTokenRef = useRef(null);
  // Queue of resolve/reject pairs waiting for a new access token
  const pendingRef = useRef([]);

  const resolveToken = useCallback((token) => {
    accessTokenRef.current = token;
    pendingRef.current.forEach(({ resolve }) => resolve(token));
    pendingRef.current = [];
  }, []);

  const rejectToken = useCallback((err) => {
    pendingRef.current.forEach(({ reject }) => reject(err));
    pendingRef.current = [];
  }, []);

  const handleTokenResponse = useCallback(async (response) => {
    if (!response?.access_token) {
      rejectToken(new Error('No access token in response'));
      setLoading(false);
      return;
    }

    resolveToken(response.access_token);

    // Fetch user info if not yet known
    if (!user) {
      try {
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${response.access_token}` },
        });
        if (res.ok) {
          const info = await res.json();
          const newUser = {
            id: info.sub,
            email: info.email,
            name: info.name,
            picture: info.picture,
          };
          setUser(newUser);
          sessionStorage.setItem(USER_KEY, JSON.stringify(newUser));
        }
      } catch { /* non-fatal */ }
    }

    setLoading(false);
  }, [user, resolveToken, rejectToken]);

  const handleError = useCallback((error) => {
    if (error?.type === 'popup_closed' || error?.type === 'popup_failed_to_open') {
      // User dismissed — not a real error
    } else {
      rejectToken(new Error(error?.type ?? 'oauth_error'));
    }
    setLoading(false);
  }, [rejectToken]);

  // Initialize GIS token client
  useEffect(() => {
    const init = () => {
      if (!window.google?.accounts?.oauth2) return false;

      tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: handleTokenResponse,
        error_callback: handleError,
      });

      // If the user was previously signed in, try a silent token request.
      // GIS may not fire any callback on silent failure, so guard with a timeout.
      if (sessionStorage.getItem(USER_KEY)) {
        tokenClientRef.current.requestAccessToken({ prompt: '' });
        setTimeout(() => setLoading(false), 10000);
      } else {
        setLoading(false);
      }
      return true;
    };

    if (!init()) {
      // GIS script not yet loaded — poll until available
      const interval = setInterval(() => {
        if (init()) clearInterval(interval);
      }, 100);
      return () => clearInterval(interval);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const signIn = useCallback(() => {
    setLoading(true);
    tokenClientRef.current?.requestAccessToken({ prompt: 'select_account' });
  }, []);

  const logout = useCallback(() => {
    const token = accessTokenRef.current;
    if (token && window.google?.accounts?.oauth2) {
      window.google.accounts.oauth2.revoke(token, () => {});
    }
    accessTokenRef.current = null;
    setUser(null);
    sessionStorage.removeItem(USER_KEY);
  }, []);

  // Returns a valid access token; requests a new one if none in memory
  const getAccessToken = useCallback(() => {
    if (accessTokenRef.current) return Promise.resolve(accessTokenRef.current);
    return new Promise((resolve, reject) => {
      pendingRef.current.push({ resolve, reject });
      tokenClientRef.current?.requestAccessToken({ prompt: '' });
      setTimeout(() => {
        const idx = pendingRef.current.findIndex(p => p.resolve === resolve);
        if (idx !== -1) {
          pendingRef.current.splice(idx, 1);
          reject(new Error('Token request timed out'));
        }
      }, 15_000);
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, logout, getAccessToken }}>
      {children}
    </AuthContext.Provider>
  );
};

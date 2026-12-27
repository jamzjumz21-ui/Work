import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { clampString, parseReadableError } from '../lib/formatters';
import { LIMITS, type AccessRequest, type AuthorizedUser, type TeamRole } from '../types/models';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isAuthorized: boolean;
  userRole: TeamRole | null;
  authorizedProfile: AuthorizedUser | null;
  accessRequest: AccessRequest | null;
  accessChecked: boolean;
  authError: string | null;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  submitAccessRequest: (nama: string, catatan: string) => Promise<void>;
  refreshAccessStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authorizedProfile, setAuthorizedProfile] = useState<AuthorizedUser | null>(null);
  const [accessRequest, setAccessRequest] = useState<AccessRequest | null>(null);
  const [accessChecked, setAccessChecked] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const checkUserAccess = useCallback(async (currentUser: User) => {
    setAccessChecked(false);
    setAuthError(null);
    try {
      if (!currentUser.emailVerified) {
        setIsAdmin(false);
        setIsAuthorized(false);
        setAuthorizedProfile(null);
        setAccessRequest(null);
        setAuthError('Email akun Google Anda belum terverifikasi.');
        setAccessChecked(true);
        return;
      }

      const isBootstrapAdmin =
        (currentUser.email || '').toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

      if (isBootstrapAdmin) {
        setIsAdmin(true);
        setIsAuthorized(true);
        setAuthorizedProfile({
          id: currentUser.uid,
          uid: currentUser.uid,
          memberId: '',
          role: 'kepala_tim',
          displayName: currentUser.displayName || 'Kepala Tim',
          approvedBy: currentUser.uid,
        });
        setAccessRequest(null);
        setAccessChecked(true);
        return;
      }

      // Check admins/{uid}
      let adminFlag = false;
      try {
        const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
        adminFlag = adminSnap.exists();
      } catch {
        adminFlag = false;
      }

      if (adminFlag) {
        setIsAdmin(true);
        setIsAuthorized(true);
        setAuthorizedProfile({
          id: currentUser.uid,
          uid: currentUser.uid,
          memberId: '',
          role: 'kepala_tim',
          displayName: currentUser.displayName || 'Kepala Tim',
          approvedBy: currentUser.uid,
        });
        setAccessRequest(null);
        setAccessChecked(true);
        return;
      }

      // Check authorized_users/{uid}
      const authSnap = await getDoc(doc(db, 'authorized_users', currentUser.uid));
      if (authSnap.exists()) {
        const data = { id: authSnap.id, ...(authSnap.data() as Omit<AuthorizedUser, 'id'>) };
        setIsAdmin(data.role === 'kepala_tim');
        setIsAuthorized(true);
        setAuthorizedProfile(data);
        setAccessRequest(null);
        setAccessChecked(true);
        return;
      }

      // Otherwise check access_requests/{uid}
      const reqSnap = await getDoc(doc(db, 'access_requests', currentUser.uid));
      setIsAdmin(false);
      setIsAuthorized(false);
      setAuthorizedProfile(null);
      setAccessRequest(
        reqSnap.exists()
          ? { id: reqSnap.id, ...(reqSnap.data() as Omit<AccessRequest, 'id'>) }
          : null,
      );
      setAccessChecked(true);
    } catch (error) {
      setAuthError(parseReadableError(error));
      setAccessChecked(true);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void checkUserAccess(nextUser);
      } else {
        setIsAdmin(false);
        setIsAuthorized(false);
        setAuthorizedProfile(null);
        setAccessRequest(null);
        setAccessChecked(true);
        setAuthError(null);
      }
    });
    return unsub;
  }, [checkUserAccess]);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(parseReadableError(error));
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (error) {
      setAuthError(parseReadableError(error));
    }
  }, []);

  const submitAccessRequest = useCallback(
    async (nama: string, catatan: string) => {
      if (!user || !user.email) return;
      const path = `access_requests/${user.uid}`;
      try {
        const ref = doc(db, 'access_requests', user.uid);
        if (accessRequest && accessRequest.status === 'pending') {
          await updateDoc(ref, {
            nama: clampString(nama, LIMITS.NAMA_MAX),
            catatan: clampString(catatan, 300),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            uid: user.uid,
            nama: clampString(nama, LIMITS.NAMA_MAX),
            email: clampString(user.email, LIMITS.EMAIL_MAX),
            catatan: clampString(catatan, 300),
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await checkUserAccess(user);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [accessRequest, checkUserAccess, user],
  );

  const refreshAccessStatus = useCallback(async () => {
    if (!user) return;
    await checkUserAccess(user);
  }, [checkUserAccess, user]);

  const userRole: TeamRole | null = isAdmin
    ? 'kepala_tim'
    : isAuthorized
      ? (authorizedProfile?.role ?? 'anggota_tim')
      : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        isAuthorized,
        userRole,
        authorizedProfile,
        accessRequest,
        accessChecked,
        authError,
        loginWithGoogle,
        logout,
        submitAccessRequest,
        refreshAccessStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return ctx;
}

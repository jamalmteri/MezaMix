import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyCHmyQ1O68xuxGGptDiQv5RaO_PbgXmBJ0',
  authDomain: 'master-database-94131.firebaseapp.com',
  databaseURL: 'https://master-database-94131-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'master-database-94131',
  storageBucket: 'master-database-94131.appspot.com',
  messagingSenderId: '1037325139671',
  appId: '1:1037325139671:web:04cb7c05f8466fb559fa92',
  measurementId: 'G-DCE2TCMF6B',
};

// App
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Auth (RN lazima initializeAuth; web -> getAuth)
let auth;
if (Platform.OS === 'web') {
  auth = getAuth(app);
} else {
  if (!globalThis.__AUTH_READY__) {
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
    globalThis.__AUTH_READY__ = true;
    console.log('✅ Firebase Auth initialized with AsyncStorage');
  } else {
    auth = getAuth(app);
  }
}

// DB
const db = getDatabase(app);

export const isFirebaseReady = () => !!(app && auth && db);
export const getCurrentUser = () => {
  try { return auth?.currentUser ?? null; } catch { return null; }
};

export { app, auth, db };

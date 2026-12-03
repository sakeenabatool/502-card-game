// Firebase setup: initializes the app from the EXPO_PUBLIC_FIREBASE_* variables in .env, sets up Auth
// with React Native AsyncStorage persistence, and signs in anonymously. Everything is lazy: nothing
// runs until history is used, and every caller wraps getFirebase() in try/catch with a timeout.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, getApp, getApps } from 'firebase/app';
// In React Native, Metro resolves 'firebase/auth' to the React Native build, which exports
// getReactNativePersistence (firebase 13).
import { initializeAuth, getAuth, getReactNativePersistence, signInAnonymously } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Expo only inlines EXPO_PUBLIC_ variables written out in full like this.
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

let services = null; // {auth, db} once initialized
let signIn = null; // shared sign-in promise, so parallel calls sign in once

/** True when every Firebase variable is set in .env. */
export function isFirebaseConfigured() {
  return Object.values(config).every((value) => typeof value === 'string' && value.length > 0);
}

/** Creates the app, Auth (persisted in AsyncStorage) and Firestore once. Throws on failure. */
function initServices() {
  if (services) return services;
  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  let auth;
  try {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Auth was already initialized (for example after a fast refresh), or this is not React Native.
    auth = getAuth(app);
  }
  services = { auth, db: getFirestore(app) };
  return services;
}

/** Waits for the stored user to load, then signs in anonymously if there is none. */
async function ensureUser(auth) {
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
  return auth.currentUser;
}

/**
 * Returns Firestore and the signed-in user's id. Throws if Firebase is not configured or sign-in fails.
 * @returns {Promise<{db: import('firebase/firestore').Firestore, uid: string}>}
 */
export async function getFirebase() {
  if (!isFirebaseConfigured()) throw new Error('Firebase is not configured (.env is missing values)');
  const { auth, db } = initServices();
  if (!signIn) {
    signIn = ensureUser(auth).catch((error) => {
      signIn = null; // try again next time
      throw error;
    });
  }
  const user = await signIn;
  if (!user) throw new Error('Anonymous sign-in did not return a user');
  return { db, uid: user.uid };
}

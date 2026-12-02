const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBBL2qihtwYGPU0aoqP5tQX6_BxAUkflrg",
  authDomain: "back2u-c2565.firebaseapp.com",
  projectId: "back2u-c2565",
  storageBucket: "back2u-c2565.firebasestorage.app",
  messagingSenderId: "504083635108",
  appId: "1:504083635108:web:bda08964fd46f1dff57f31",
  measurementId: "G-BGJBR2Y0QC"
};

function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG &&
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.projectId &&
    !FIREBASE_CONFIG.apiKey.includes("YOUR_")
  );
}

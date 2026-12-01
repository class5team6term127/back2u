// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBBL2qihtwYGPU0aoqP5tQX6_BxAUkflrg",
  authDomain: "back2u-c2565.firebaseapp.com",
  projectId: "back2u-c2565",
  storageBucket: "back2u-c2565.firebasestorage.app",
  messagingSenderId: "504083635108",
  appId: "1:504083635108:web:bda08964fd46f1dff57f31",
  measurementId: "G-BGJBR2Y0QC"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
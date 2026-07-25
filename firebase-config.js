// firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// 🔥 GANTI DENGAN KONFIGURASI DARI LANGKAH 1.4
const firebaseConfig = {
  apiKey: "AIzaSyCMILYS7MWmW3QI0-_buEYwOXd_9v-IFLU",
  authDomain: "kalender-akademik-nurul-fajri.firebaseapp.com",
  projectId: "kalender-akademik-nurul-fajri",
  storageBucket: "kalender-akademik-nurul-fajri.firebasestorage.app",
  messagingSenderId: "523736002594",
  appId: "1:523736002594:web:20c3fae90a38727de99a7b"
};


const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
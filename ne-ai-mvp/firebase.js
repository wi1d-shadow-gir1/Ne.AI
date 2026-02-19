import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
   apiKey: "AIzaSyB424Z0iNiuCHbZk1KMgKiVQ8jA6FgREwA",
  authDomain: "ne-ai-148df.firebaseapp.com",
  projectId: "ne-ai-148df",
  storageBucket: "ne-ai-148df.firebasestorage.app",
  messagingSenderId: "1024176576571",
  appId: "1:1024176576571:web:83277658edd8ce3849241e",
  measurementId: "G-N4H2HKW9M1"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyBpBqO2flXhoMmmQpyuRWThuCtHXdUicVU",
    authDomain: "idagskalviha.firebaseapp.com",
    projectId: "idagskalviha",
    storageBucket: "idagskalviha.firebasestorage.app",
    messagingSenderId: "88840120874",
    appId: "1:88840120874:web:24f594585439aa9f66b153"
  };

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
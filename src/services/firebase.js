import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAvRIsrB6tmuE7uGxhs2TqpQI_ekbxNghY",
  authDomain: "swastikrestrobill.firebaseapp.com",
  projectId: "swastikrestrobill",
  storageBucket: "swastikrestrobill.firebasestorage.app",
  messagingSenderId: "595463838512",
  appId: "1:595463838512:web:9299d2573eb5bcf4b586f5",
  measurementId: "G-0YP0DLKLKJ"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

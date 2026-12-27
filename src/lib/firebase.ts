import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: "AIzaSyCiBzmbUWuoSRK-EKEKnzwEoNWvzeMU2XU",
  authDomain: "gestion-pedidos-dcae0.firebaseapp.com",
  projectId: "gestion-pedidos-dcae0",
  storageBucket: "gestion-pedidos-dcae0.firebasestorage.app",
  messagingSenderId: "873273387860",
  appId: "1:873273387860:web:2a129d42397d6a32e476c1",
  measurementId: "G-RVBXJY4G7R",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

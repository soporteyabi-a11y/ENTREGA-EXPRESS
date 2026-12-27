import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';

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
export const storage = getStorage(app);

export async function uploadEvidenceFile(storagePath: string, blob: Blob): Promise<string> {
  const cleanPath = storagePath.replace(/^\/+/, '');
  const storageRef = ref(storage, cleanPath);
  await uploadBytes(storageRef, blob);
  return getDownloadURL(storageRef);
}

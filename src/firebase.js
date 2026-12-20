import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const ADMIN_EMAIL = 'paolo.scalia@gmail.com';

const firebaseConfig = {
  apiKey: 'AIzaSyDPlurEOJNlpiq3xaM5SvjtTLU1THhrCRA',
  authDomain: 'trackmyexpenses-ps.firebaseapp.com',
  projectId: 'trackmyexpenses-ps',
  storageBucket: 'trackmyexpenses-ps.firebasestorage.app',
  messagingSenderId: '365209774748',
  appId: '1:365209774748:web:67bae5db8d8202fc1ddb59',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);

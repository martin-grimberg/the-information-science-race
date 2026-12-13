// הגדרות ה-Web של Firebase. אינן סודיות: הן נשלחות לכל דפדפן ממילא.
// ההגנה על הנתונים היא בכללי firestore.rules.
// אסור לשמור כאן מפתח של Service Account.
export const firebaseConfig = {
  apiKey: "AIzaSyDD-ql7Fl7fbf_IkmCw1S0fY8WuyNSEcGI",
  authDomain: "the-information-science-race.firebaseapp.com",
  projectId: "the-information-science-race",
  storageBucket: "the-information-science-race.firebasestorage.app",
  messagingSenderId: "3535294464",
  appId: "1:3535294464:web:40b2f8428826ddadc3c8e5",
};

// גרסת ה-SDK שנטענת כמודולים מ-gstatic.com
export const FIREBASE_SDK = "https://www.gstatic.com/firebasejs/13.5.0";

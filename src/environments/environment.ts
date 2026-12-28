export const environment = {
  /** True only in `npm run start:emulators`, which uses a pretend Firebase on this computer. */
  emulators: false,
  // These values are public by design: they are sent to every visitor. firestore.rules protect the data.
  firebase: {
    apiKey: "AIzaSyCtALATVyPd3fcnsNk0H_YNqIwIxbbYfjY",
    authDomain: "chessnotes-app-6765.firebaseapp.com",
    projectId: "chessnotes-app-6765",
    storageBucket: "chessnotes-app-6765.firebasestorage.app",
    messagingSenderId: "515799031366",
    appId: "1:515799031366:web:275f8dc3ff0c03ef87b447"
  }
};

<p align="center">   <img src="https://github.com/user-attachments/assets/f0e72934-53b6-4df7-8ef1-32d57fe50f21" width="100" height="100"> </p>

# ChessNotes

[![Star](https://img.shields.io/github/stars/SanzharHDXZ/ChessNotes.svg?logo=github&style=flat-square)](https://github.com/SanzharHDXZ/ChessNotes)&nbsp;
[![Fork](https://img.shields.io/github/forks/SanzharHDXZ/ChessNotes.svg?logo=github&style=flat-square)](https://github.com/SanzharHDXZ/ChessNotes)&nbsp;
[![Watch](https://img.shields.io/github/watchers/SanzharHDXZ/ChessNotes.svg?logo=github&style=flat-square)](https://github.com/SanzharHDXZ/ChessNotes)&nbsp;

ChessNotes is a chess training application that enables users to create personalized virtual opponents replicating real players' styles from Chess.com. This tool is designed for tournament preparation, strategic training, and self-improvement by simulating specific opponents' playstyles.

[Kaggle Notebook: Setting Up Chess.com Bot Agent using Gemini AI](https://www.kaggle.com/code/sanzh08/chess-user-bot-chess-com-gemini-ai-839dff)

## Features
1. **Personalized AI Opponents** – Train against AI mimicking real Chess.com players.
2. **Data-Driven Training** – Analyze past games to improve your play.
3. **Human-like Computer** – Play Maia at the level you choose, right in the browser.
4. **Comfortable Interface** – User-friendly design for a smooth experience.
5. **Your Account** – Sign in with email, Google or Facebook and find your opponents on any device.
6. **Play a Friend** – Take turns on one device.

## Technology Stack

1. **Frontend:** Angular, TypeScript
2. **Accounts and storage:** Firebase Authentication, Cloud Firestore
3. **Bot:** Maia-3 with ONNX Runtime Web, chess.js
4. **Games:** Chess.com and Lichess public APIs

## Screenshots

<img src="https://github.com/user-attachments/assets/72fe9518-de29-4486-a2b5-04bcef019f0d" width="498" height="280">
<img src="https://github.com/user-attachments/assets/6caa0dfd-e4e3-412e-a010-cf7fa4f893bb" width="498" height="280">

---

## Installation & Setup

### Clone the Repository
```sh
 git clone https://github.com/SanzharHDXZ/ChessNotes
```

### Install Dependencies
```sh
 npm install
```

### Set Up Firebase
1. Create a [Firebase](https://console.firebase.google.com) project with a web app and put its config in `src/environments/environment.ts`. These values are public by design.
2. In **Authentication → Sign-in method**, turn on Email/Password, Google and Facebook. In **Settings → Authorized domains**, add the addresses you use, including `localhost`.
3. Create a **Firestore Database**, then publish the access rules: `firebase deploy --only firestore:rules`

To try the site without a Firebase project, run these in two terminals. The first one needs the Firebase CLI and Java.
```sh
 npm run emulators
 npm run start:emulators
```

### Run the Project
```sh
 npm start
```

---

## Usage
1. Create an account or log in.
2. Enter your opponent's Chess.com or Lichess nickname, or add their games from PGN.
3. Look at their profile, then press **Start game**.
4. Enjoy the game!

For a full guide, check out the [video tutorial](https://www.youtube.com/watch?v=-IBRAcVGVZY).

---

## Limitations
- Requires an active internet connection.
- Playing a friend works only on one device.

---

## License
ChessNotes is licensed under the [GNU Affero General Public License v3.0](LICENSE).

Games against saved opponents use [Maia-3](https://github.com/CSSLab/maia3) by CSSLab, University of Toronto, also under AGPL-3.0. See [src/assets/maia/README.md](src/assets/maia/README.md) for the exact file and its source.

The chess pieces and the icon were drawn for ChessNotes and share its license. The fonts (Sofia Sans, Sofia Sans Extra Condensed, Fira Sans Extra Condensed and Kalam) are under the SIL Open Font License 1.1; the build copies their license texts to `assets/licenses`.

---

## Contact
For questions or contributions, feel free to reach out at **serikkhansanzharkz@gmail.com**.


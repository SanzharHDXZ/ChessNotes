<p align="center"><img src="src/assets/chessnotes-icon.svg" width="96" height="96" alt=""></p>

<h1 align="center">ChessNotes: REBORN</h1>

<p align="center">
  Prepare for the person you play next.<br>
  Load their games, see what they play, then practise against a bot that repeats their opening moves.
</p>

<p align="center"><b><a href="https://chessnotes-app.pages.dev">Open ChessNotes: REBORN</a></b></p>

![The home page of ChessNotes REBORN: a board next to a score sheet, with the opponent's own moves marked in pink](.github/images/home.webp)

## What it does

- **Opponent profile.** Enter a Chess.com or Lichess nickname, or load a PGN file. You see the openings they choose, their results and their habits. Each number says how far to trust it: *Solid*, *Rough* or *Few games*.
- **Prep sheet.** One printable page on one opponent: what to expect, where they do worse, what to play, and the mistakes they repeat, checked by Stockfish.
- **Practice games.** The bot plays moves from their saved games. When a position is new, it looks for a move they played with the same setup of their pieces. Otherwise Maia-3 picks a move that a person of the rating you set would play.
- **Past games.** Click any saved game to step through it on a board.
- **Tournaments.** Keep the players and rounds of an event together and tick off who you are ready for.
- **Grandmasters.** 20 ready-made bots that open like well-known players, made from public Lichess games.

The bot is not a copy of a person. It repeats moves they have played in the opening; the rest of the game is Maia's.

## Screenshots

| Practice game | Prep sheet |
| --- | --- |
| ![A practice game: moves repeated from the opponent's saved games are pink](.github/images/game.webp) | ![A prep sheet with the opponent's usual replies and the openings where they do worse](.github/images/prep-sheet.webp) |
| **Past games** | **Grandmasters** |
| ![A saved game on the board, next to the list of games](.github/images/past-games.webp) | ![The list of grandmasters with buttons to play White or Black](.github/images/grandmasters.webp) |

Alex Example is not a real person: these are public Lichess games with the names and ratings replaced.

## How the bot chooses a move

1. It looks up the position in the opponent's saved games and counts what they played there.
2. If they have been here before, the bot repeats one of their three most popular moves. The top ones get an extra lead: a move played three times as often is chosen nine times as often. This keeps the game in their openings longer, and the bot still varies.
3. If the position is new, Maia-3 gives every legal move the chance that a person of the chosen rating would play it.
4. During the first 12 moves the bot then looks for positions where the opponent's own pieces stood the same way, and counts what they played there. A move's weight is this share times Maia's chance, so the bot prefers habits that also make sense on the whole board. One of the top three is played, and the score sheet shows habits with pink stripes.
5. Otherwise the move is Maia's: very unlikely moves are left out, and one is drawn by the chances.

Maia and Stockfish both run in the visitor's browser. No chess engine runs on a server.

## Run it on your computer

You need [Node.js](https://nodejs.org) 18 or 20.

```sh
git clone https://github.com/SanzharHDXZ/ChessNotes
cd ChessNotes
npm install
```

### Without a Firebase project

This uses a pretend Firebase, so accounts and saved games stay on your computer. It needs the [Firebase CLI](https://firebase.google.com/docs/cli) and Java. Run these in two terminals, then open http://localhost:4200:

```sh
npm run emulators
```

```sh
npm run start:emulators
```

Accounts and games are forgotten when the emulators stop.

### With your own Firebase project

1. Create a [Firebase](https://console.firebase.google.com) project with a web app and put its config in `src/environments/environment.ts`. These values are public by design; `firestore.rules` protects the data.
2. Put the project's id in `.firebaserc`.
3. In **Authentication → Sign-in method**, turn on Email/Password and Google. In **Settings → Authorized domains**, add the addresses you use, including `localhost`.
4. Create a **Firestore Database**, then publish the access rules: `firebase deploy --only firestore:rules`
5. Run `npm start` and open http://localhost:4200.

### Tests and build

```sh
npm test
npm run build
```

The tests open Chrome.

## Built with

| Part | Tools |
| --- | --- |
| Site | Angular 16, TypeScript |
| Accounts and storage | Firebase Authentication, Cloud Firestore |
| Hosting | Cloudflare Pages |
| Bot | [Maia-3](https://github.com/CSSLab/maia3), ONNX Runtime Web |
| Mistakes on the prep sheet | [Stockfish](https://github.com/nmrugg/stockfish.js) |
| Rules of chess and PGN | [chess.js](https://github.com/jhlywa/chess.js) |
| Games | Public APIs of Chess.com and Lichess |

| Folder | What is in it |
| --- | --- |
| `src/app/pages` | Home, game, prep sheet and grandmasters |
| `src/app/modules/opponents` | Loading games, the profile, the bot and the search for mistakes |
| `src/app/modules/tournaments` | Tournaments |
| `src/app/account` | Signing in, the account page and the database |
| `src/assets` | Maia, Stockfish, the grandmasters' moves, pieces and sounds |

## License

ChessNotes: REBORN is open source under the [GNU Affero General Public License v3.0](LICENSE). If you run a changed version for other people, the license asks you to offer them its source code.

- **Maia-3** by CSSLab, University of Toronto: AGPL-3.0. [Exact file and source](src/assets/maia/README.md)
- **Stockfish**: GPL-3.0. [Exact files and source](src/assets/stockfish/README.md)
- **Grandmasters' moves** come from Lichess games, released under CC0. [How they were made](src/assets/famous/README.md)
- **Fonts** (Sofia Sans, Sofia Sans Extra Condensed, Fira Sans Extra Condensed and Kalam): SIL Open Font License 1.1. Permanent Marker, used for the word REBORN: Apache License 2.0. The build copies their license texts to `assets/licenses`.
- **The chess pieces and the icon** were drawn for ChessNotes and share its license.

ChessNotes: REBORN is not affiliated with Chess.com, Lichess or the players named on the site.

## Contact

Found a bug or have an idea? [Open an issue](https://github.com/SanzharHDXZ/ChessNotes/issues) or write to **serikkhansanzharkz@gmail.com**.

There is also a [video tutorial](https://www.youtube.com/watch?v=-IBRAcVGVZY). It shows an earlier version of the site.

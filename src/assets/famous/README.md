# Moves of famous players

One file per player, listed in `src/app/modules/opponents/famous.ts`. Each line is a position (board, side to
move, castling rights), a bar, and the moves the player chose there with how often: `… w KQkq|e4 12 d4 3`.

- Source: public rated bullet, blitz and rapid games of the Lichess accounts named in `famous.ts`, downloaded
  through the Lichess API on 28 and 29 December 2026. Lichess releases its games under CC0: https://database.lichess.org
- Only the player's own moves among the first 40 half-moves are kept, and only positions met at least twice.
  Games shorter than 10 half-moves are left out. No other player is named.
- Carlsen, Firouzja and Sarin have up to 20,000 games each. The others have up to about 4,000, blitz and rapid first,
  then bullet.
- Lichess has verified the grandmaster title of every account, and the profiles name their owners. One exception:
  the account DrNykterstein is widely known as Magnus Carlsen's, but its profile does not state a name.
- Do not add games from Chess.com: its user agreement forbids using them for chess engines and game databases
  without written permission.

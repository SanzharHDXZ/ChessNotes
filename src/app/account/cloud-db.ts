import {
  Firestore, arrayUnion, collection, connectFirestoreEmulator, doc, getDocs, getFirestore, increment, serverTimestamp, writeBatch
} from 'firebase/firestore/lite';
import { environment } from 'src/environments/environment';
import { CloudDb } from '../modules/opponents/opponent-store.service';
import { TournamentDb } from '../modules/tournaments/tournament-store.service';
import { firebaseApp } from './firebase';

const DELETES_PER_COMMIT = 400;

let database: Firestore | undefined;

function firestore(): Firestore {
  if (!database) {
    database = getFirestore(firebaseApp());
    if (environment.emulators) connectFirestoreEmulator(database, '127.0.0.1', 8080);
  }
  return database;
}

const opponentsOf = (accountId: string) => collection(firestore(), 'users', accountId, 'opponents');
const tournamentsOf = (accountId: string) => collection(firestore(), 'users', accountId, 'tournaments');
const batchesOf = (accountId: string, opponentId: string) => collection(opponentsOf(accountId), opponentId, 'batches');

/** Firestore layout: users/{account}/opponents/{opponent}/batches/{batch}, each batch holding many games as JSON. */
export const cloudDb: CloudDb = {
  async opponents(accountId) {
    const { docs } = await getDocs(opponentsOf(accountId));
    return docs.map(snapshot => {
      const { name, aliases, games, updated } = snapshot.data();
      return { id: snapshot.id, name, aliases: aliases ?? [], games: games ?? 0, updated: updated?.toMillis() ?? 0 };
    });
  },

  async batches(accountId, opponentId) {
    const { docs } = await getDocs(batchesOf(accountId, opponentId));
    return docs.map(snapshot => snapshot.data()['games']);
  },

  async add(accountId, { id, name, aliases }, batch, count) {
    const commit = writeBatch(firestore());
    commit.set(doc(opponentsOf(accountId), id), {
      name,
      ...(aliases.length ? { aliases: arrayUnion(...aliases) } : {}),
      games: increment(count),
      updated: serverTimestamp()
    }, { merge: true });
    if (batch) commit.set(doc(batchesOf(accountId, id)), { games: batch });
    await commit.commit();
  },

  async remove(accountId, opponentId) {
    const { docs } = await getDocs(batchesOf(accountId, opponentId));
    for (let i = 0; i < docs.length; i += DELETES_PER_COMMIT) {
      const commit = writeBatch(firestore());
      docs.slice(i, i + DELETES_PER_COMMIT).forEach(({ ref }) => commit.delete(ref));
      await commit.commit();
    }
    // Last, so a failure half-way leaves the opponent visible and the deletion can be repeated.
    await writeBatch(firestore()).delete(doc(opponentsOf(accountId), opponentId)).commit();
  }
};

/** Firestore layout: users/{account}/tournaments/{tournament}. */
export const tournamentDb: TournamentDb = {
  async list(accountId) {
    const { docs } = await getDocs(tournamentsOf(accountId));
    return docs.map(snapshot => {
      const { name, players, rounds, updated } = snapshot.data();
      return { id: snapshot.id, name, players: players ?? [], rounds: rounds ?? [], updated: updated?.toMillis() ?? 0 };
    });
  },

  async save(accountId, { id, name, players, rounds }) {
    const commit = writeBatch(firestore());
    commit.set(doc(tournamentsOf(accountId), id), { name, players, rounds, updated: serverTimestamp() });
    await commit.commit();
  },

  async remove(accountId, id) {
    await writeBatch(firestore()).delete(doc(tournamentsOf(accountId), id)).commit();
  }
};

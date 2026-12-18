import { Db, MongoClient } from 'mongodb';

// One MongoDB client per server instance, reused across requests.
let clientPromise: Promise<MongoClient> | undefined;

export function getDb(): Promise<Db> {
  if (!clientPromise) {
    clientPromise = new MongoClient(process.env.MONGODB_URI as string, {
      serverSelectionTimeoutMS: 5000,
    }).connect();
    // If connecting fails, let the next request try again.
    clientPromise.catch(() => {
      clientPromise = undefined;
    });
  }
  return clientPromise.then((client) => client.db('maia'));
}

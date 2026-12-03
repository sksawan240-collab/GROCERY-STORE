import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let memoryServer: MongoMemoryServer | null = null;
let connectionPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    const envUri = process.env.MONGODB_URI?.trim();
    if (envUri) {
      await mongoose.connect(envUri, {
        serverSelectionTimeoutMS: 10000,
      });
      console.log('[GreenCart DB] Connected to configured MongoDB URI');
      return mongoose;
    }

    const dbDir = path.resolve(process.cwd(), '.mongo-data');
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    try {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'greencart',
          dbPath: dbDir,
          storageEngine: 'wiredTiger',
        },
      });
      const uri = memoryServer.getUri('greencart');
      await mongoose.connect(uri);
      console.log('[GreenCart DB] Connected to local persisted MongoDB instance (.mongo-data)');
      return mongoose;
    } catch (persistErr) {
      console.warn('[GreenCart DB] Falling back to in-memory MongoDB instance:', (persistErr as Error).message);
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: 'greencart',
        },
      });
      const uri = memoryServer.getUri('greencart');
      await mongoose.connect(uri);
      console.log('[GreenCart DB] Connected to local MongoDB instance');
      return mongoose;
    }
  })();

  try {
    return await connectionPromise;
  } catch (err) {
    connectionPromise = null;
    throw err;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  connectionPromise = null;
}

import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import express, { type ErrorRequestHandler, type Request } from 'express';
import { Server } from 'socket.io';
import { EngineError } from '../shared/engine';
import { openDb } from './db';
import { lanAddresses } from './lan';
import { HttpError, Store } from './state';

export const DIST = resolve(import.meta.dirname, '../dist');

export function createApp({ dbPath, pin }: { dbPath: string; pin?: string }) {
  const db = openDb(dbPath);
  const store = new Store(db);
  const app = express();
  const server = createServer(app);
  const io = new Server(server);
  io.on('connection', (socket) => socket.emit('state', store.payload()));

  app.use(express.json());
  app.get('/api/state', (_req, res) => void res.json(store.payload()));
  app.get('/api/addresses', (_req, res) => void res.json({ hosts: lanAddresses() }));

  // Writes must be JSON: a browser then preflights other sites' requests, which are never approved.
  // Not req.is(), which returns null for a write with no body.
  app.use('/api', (req, res, next) => {
    const type = (req.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (req.method === 'GET' || type === 'application/json') return next();
    res.status(415).json({ code: 'contentType', message: 'Send writes as JSON.' });
  });

  if (pin) {
    app.use('/api', (req, res, next) => {
      if (req.method === 'GET' || req.get('x-admin-pin') === pin) return next();
      res.status(401).json({ code: 'pin', message: 'Wrong or missing admin PIN.' });
    });
  }

  type Method = 'post' | 'put' | 'patch' | 'delete';
  const write = (method: Method, path: string, fn: (req: Request) => void) =>
    app[method](path, (req, res) => {
      fn(req);
      const payload = store.payload();
      io.emit('state', payload);
      res.json(payload);
    });
  const id = (req: Request) => String(req.params.id);

  write('put', '/api/setup', (req) => store.setup(req.body));
  write('post', '/api/categories', (req) => store.addCategory(req.body));
  write('patch', '/api/categories/:id', (req) => store.editCategory(id(req), req.body));
  write('delete', '/api/categories/:id', (req) => store.deleteCategory(id(req)));
  write('patch', '/api/theme', (req) => store.setTheme(req.body));
  write('post', '/api/shuffle', () => store.shuffle());
  write('post', '/api/start', () => store.start());
  write('post', '/api/actions', (req) => store.act(req.body));
  write('post', '/api/undo', () => store.undo());
  write('patch', '/api/gifts/:id', (req) => store.editGift(id(req), req.body));
  write('patch', '/api/players/:id', (req) => store.editPlayer(id(req), req.body));
  write('post', '/api/reset', (req) => store.reset(req.body));
  app.use('/api', (_req, res) => void res.status(404).json({ code: 'notFound', message: 'No such route.' }));

  if (existsSync(DIST)) {
    app.use(express.static(DIST));
    app.get(/.*/, (_req, res) => res.sendFile(join(DIST, 'index.html')));
  }

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof EngineError) return void res.status(400).json({ code: error.code, message: error.message });
    if (error instanceof HttpError) return void res.status(error.status).json({ code: error.code, message: error.message });
    if (error?.type === 'entity.parse.failed') return void res.status(400).json({ code: 'invalid', message: 'Bad JSON.' });
    console.error(error);
    res.status(500).json({ code: 'server', message: 'Something went wrong on the server.' });
  };
  app.use(onError);

  const close = () =>
    new Promise<void>((done) => {
      io.close(() => {
        db.close();
        done();
      });
      server.closeAllConnections();
    });

  return { app, server, io, store, close };
}

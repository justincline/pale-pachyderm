import { resolve } from 'node:path';

export const PORT = Number(process.env.PORT) || 3000;
export const DB_PATH = process.env.DB_PATH || resolve(import.meta.dirname, '../data/game.db');
export const PIN = process.env.ADMIN_PIN || undefined;

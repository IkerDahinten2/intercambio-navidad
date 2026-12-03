import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getMongoUri,
  getAdminKey,
  dbNameFromUri,
  ConfigError,
  DEFAULT_DB_NAME,
} from '../../src/infrastructure/config.js';

describe('config', () => {
  it('lee las variables de entorno', () => {
    const env = { MONGODB_URI: ' mongodb://localhost:27017/prueba ', ADMIN_KEY: 'clave-de-prueba' };
    assert.equal(getMongoUri(env), 'mongodb://localhost:27017/prueba');
    assert.equal(getAdminKey(env), 'clave-de-prueba');
  });

  it('falla con un error claro si falta una variable', () => {
    assert.throws(() => getMongoUri({}), ConfigError);
    assert.throws(() => getAdminKey({ ADMIN_KEY: '  ' }), /ADMIN_KEY/);
  });
});

describe('dbNameFromUri', () => {
  it('toma el nombre de la base de la ruta', () => {
    assert.equal(dbNameFromUri('mongodb+srv://usuario:clave@cluster.example.net/navidad?retryWrites=true'), 'navidad');
    assert.equal(dbNameFromUri('mongodb://localhost:27017/otra'), 'otra');
  });

  it('usa el nombre por defecto si la URI no trae base', () => {
    assert.equal(dbNameFromUri('mongodb+srv://usuario:clave@cluster.example.net/?retryWrites=true'), DEFAULT_DB_NAME);
    assert.equal(dbNameFromUri('mongodb://localhost:27017'), DEFAULT_DB_NAME);
  });
});

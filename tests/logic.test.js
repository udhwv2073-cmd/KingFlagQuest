'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../game.js');

test('country data: unique codes/emblems, capitals present', () => {
  const codes = game.allCountries.map(c => c.code);
  const emblems = game.allCountries.map(c => c.flagEmblem);
  assert.equal(new Set(codes).size, codes.length, 'duplicate code');
  assert.equal(new Set(emblems).size, emblems.length, 'duplicate emblem');
  for (const c of game.allCountries) {
    assert.match(c.code, /^[a-z]{2}$/, `bad code ${c.code}`);
    assert.ok(c.capitalAr && c.capitalEn, `missing capital for ${c.nameEn}`);
    assert.ok(c.continent, `missing continent for ${c.nameEn}`);
  }
  assert.ok(game.allCountries.length >= 50, 'expected 50+ countries');
});

test('shuffle keeps all elements', () => {
  const arr = [1, 2, 3, 4, 5, 6, 7, 8];
  const out = game.shuffle([...arr]);
  assert.deepEqual([...out].sort((a, b) => a - b), arr);
});

test('safeBtoa handles emoji', () => {
  const decoded = Buffer.from(game.safeBtoa('🇪🇬'), 'base64').toString('utf8');
  assert.equal(decoded, '🇪🇬');
});

test('generateFlags: correct count, uniqueness, includes answer', () => {
  const country = game.allCountries[0];
  for (const count of [4, 6, 8]) {
    const opts = game.generateFlags(country, { optionsCount: count });
    assert.equal(opts.length, count);
    assert.equal(new Set(opts.map(o => o.flagEmblem)).size, count, 'duplicate option');
    assert.ok(opts.some(o => o.flagEmblem === country.flagEmblem), 'correct answer missing');
  }
});

test('generateFlags: small category tops up from world pool (Oceania hard)', () => {
  const pool = game.categoryPool('Oceania');
  const country = pool[0];
  const opts = game.generateFlags(country, { optionsCount: 8, pool });
  assert.equal(opts.length, 8);
  assert.equal(new Set(opts.map(o => o.flagEmblem)).size, 8);
});

test('categoryPool: arab only arab, continent only continent', () => {
  assert.ok(game.categoryPool('arab').every(c => c.arab));
  assert.ok(game.categoryPool('Africa').every(c => c.continent === 'Africa'));
  assert.equal(game.categoryPool('all').length, game.allCountries.length);
});

test('starsFor boundaries', () => {
  assert.equal(game.starsFor(10, 10), 3);
  assert.equal(game.starsFor(5, 10), 2); // 1.5 rounds up
  assert.equal(game.starsFor(3, 10), 1);
  assert.equal(game.starsFor(0, 10), 0);
  assert.equal(game.starsFor(12, 12), 3);
});

test('seededRng is deterministic (daily challenge)', () => {
  const a = game.seededRng(game.hashSeed('2026-12-18'));
  const b = game.seededRng(game.hashSeed('2026-12-18'));
  const seqA = [a(), a(), a(), a(), a()];
  const seqB = [b(), b(), b(), b(), b()];
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every(v => v >= 0 && v < 1));
});

test('todayKey format', () => {
  assert.match(game.todayKey(new Date(2026, 0, 5)), /^2026-01-05$/);
});

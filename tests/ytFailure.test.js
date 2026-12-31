import test from 'node:test';
import assert from 'node:assert/strict';
import { ytFailureMessage } from '../src/utils/ytFailure.js';

test('distingue la solicitud de inicio de sesión', () => {
  assert.match(ytFailureMessage('yt-dlp', "ERROR: [youtube] Sign in to confirm you’re not a bot."), /YouTube solicita iniciar sesión/);
  assert.match(ytFailureMessage('yt-dlp', "Sign in to confirm you're not a bot"), /YouTube solicita iniciar sesión/);
});

test('conserva otros errores y el mensaje de respaldo', () => {
  assert.equal(ytFailureMessage('ffmpeg', 'invalid input'), 'invalid input');
  assert.equal(ytFailureMessage('yt-dlp', ''), 'yt-dlp falló');
});

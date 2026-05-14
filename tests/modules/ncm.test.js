const { describe, it } = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');

describe('NCM Module', () => {
  it('searchSong returns song info when API available', async () => {
    const ncm = require('../../modules/ncm');
    const result = await ncm.searchSong('晴天 周杰伦');

    // May fail if API not running — skip gracefully
    if (result === null) {
      console.log('SKIP: NCM API not available');
      return;
    }

    assert.ok(result.id);
    assert.ok(result.name);
    assert.ok(result.artist);
  });

  it('MD5 hash produces 32-char hex', () => {
    const hash = crypto.createHash('md5').update('12345').digest('hex');
    assert.equal(hash.length, 32);
  });

  it('searchSong returns null when API unavailable', async () => {
    const orig = process.env.NCM_API_BASE;
    process.env.NCM_API_BASE = 'http://localhost:99999';
    const ncm = require('../../modules/ncm');
    const result = await ncm.searchSong('test');
    assert.equal(result, null);
    process.env.NCM_API_BASE = orig;
  });

  it('getSongUrl returns null when API unavailable', async () => {
    const orig = process.env.NCM_API_BASE;
    process.env.NCM_API_BASE = 'http://localhost:99999';
    const ncm = require('../../modules/ncm');
    const result = await ncm.getSongUrl('123');
    assert.equal(result, null);
    process.env.NCM_API_BASE = orig;
  });
});

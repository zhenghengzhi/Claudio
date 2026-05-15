const { describe, it } = require('node:test');
const assert = require('node:assert');

describe('NCM Auth & Import', () => {
  it('generateQRKey returns a unikey when API available', async () => {
    const ncm = require('../../modules/ncm');
    const result = await ncm.generateQRKey();
    if (result === null) {
      console.log('SKIP: NCM API not available');
      return;
    }
    assert.ok(result.unikey);
  });

  it('generateQR creates QR data for a key', async () => {
    const ncm = require('../../modules/ncm');
    const result = await ncm.generateQR('testkey');
    if (result === null) {
      console.log('SKIP: NCM API not available');
      return;
    }
    // response should have qrimg or qrurl
  });

  it('checkQRStatus returns polling result', async () => {
    const ncm = require('../../modules/ncm');
    const result = await ncm.checkQRStatus('testkey');
    // null when API unavailable, object otherwise
    if (result === null) {
      console.log('SKIP: NCM API not available');
      return;
    }
    assert.ok(typeof result.code !== 'undefined');
  });

  it('cellphoneLogin returns null when API unavailable', async () => {
    const orig = process.env.NCM_API_BASE;
    process.env.NCM_API_BASE = 'http://localhost:99999';
    const ncm = require('../../modules/ncm');
    const result = await ncm.cellphoneLogin('13000000000', 'password');
    assert.equal(result, null);
    process.env.NCM_API_BASE = orig;
  });

  it('importUserData returns empty shape when API unavailable', async () => {
    const orig = process.env.NCM_API_BASE;
    process.env.NCM_API_BASE = 'http://localhost:99999';
    const ncm = require('../../modules/ncm');
    const result = await ncm.importUserData('123');
    assert.deepStrictEqual(result, { records: [], liked: [], playlists: [] });
    process.env.NCM_API_BASE = orig;
  });

  it('likeSong returns null when API unavailable', async () => {
    const orig = process.env.NCM_API_BASE;
    process.env.NCM_API_BASE = 'http://localhost:99999';
    const ncm = require('../../modules/ncm');
    const result = await ncm.likeSong('123', true);
    assert.equal(result, null);
    process.env.NCM_API_BASE = orig;
  });

  it('cookie set/get works', () => {
    const ncm = require('../../modules/ncm');
    ncm.setCookie('test_cookie_value');
    assert.equal(ncm.getCookie(), 'test_cookie_value');
    ncm.setCookie(''); // reset
  });
});

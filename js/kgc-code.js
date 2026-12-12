/* Package codes for the authenticity check, shared by verify.html and the label tool (tools/labels.html).
   A code reads KGC-XXXXX-XXXXX-XXXX: thirteen random characters and one check character, in Crockford's base-32
   alphabet (no I, L, O or U, so 1/I and 0/O cannot be confused); 13 random characters are 65 bits, far too many to guess.
   The register (verify-codes.json, format v2) keeps only a slow salted hash of each code (PBKDF2-SHA-256, 20 000 rounds),
   never the codes themselves: the public file cannot be used to print valid labels, and trying codes against it offline
   costs 20 000 hashes per guess. One check on a phone takes a few milliseconds. */
(function (g) {
  var A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', N = 13, ROUNDS = 20000;
  function digitsToLatin(s) {
    return String(s || '').replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  }
  // what the customer typed, as the fourteen code characters; null when it cannot be a package code
  function normalize(raw) {
    var s = digitsToLatin(raw).toUpperCase();
    var m = s.match(/[?&]C=([^&#\s]+)/); if (m) s = decodeURIComponent(m[1]).toUpperCase();   // a whole scanned link
    s = s.replace(/[\s\-_.]/g, '').replace(/^KGC/, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
    return new RegExp('^[0-9A-HJKMNP-TV-Z]{' + (N + 1) + '}$').test(s) ? s : null;
  }
  function check(body) {   // a weighted sum, mod 31: catches a wrong character and most swaps
    var t = 0; for (var i = 0; i < N; i++) t += (i + 1) * A.indexOf(body[i]);
    return A[t % 31];
  }
  function valid(code) { return !!code && code.length === N + 1 && check(code.slice(0, N)) === code[N]; }
  function make() {
    var r = new Uint8Array(N), b = ''; (g.crypto || g.msCrypto).getRandomValues(r);
    for (var i = 0; i < N; i++) b += A[r[i] & 31];
    return b + check(b);
  }
  function pretty(code) { return 'KGC-' + code.slice(0, 5) + '-' + code.slice(5, 10) + '-' + code.slice(10); }
  async function hash(salt, code) {
    var enc = new TextEncoder(), key = await g.crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
    var bits = await g.crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ROUNDS}, key, 64);
    return Array.from(new Uint8Array(bits)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }
  g.KGC = {normalize: normalize, valid: valid, make: make, pretty: pretty, hash: hash, digitsToLatin: digitsToLatin, version: 2, length: N + 1};
})(typeof window !== 'undefined' ? window : globalThis);

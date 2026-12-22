function createCryptoRng() {
  const buffer = new Uint32Array(256);
  let index = buffer.length;
  const nextU32 = () => {
    if (index >= buffer.length) {
      crypto.getRandomValues(buffer);
      index = 0;
    }
    return buffer[index++];
  };
  return {
    next: () => nextU32() / 4294967296,
    int: (n) => {
      const limit = Math.floor(4294967296 / n) * n;
      let x = nextU32();
      while (x >= limit) x = nextU32();
      return x % n;
    }
  };
}
function splitmix32(seed) {
  let a = seed | 0;
  return () => {
    a = a + 2654435769 | 0;
    let t = a ^ a >>> 16;
    t = Math.imul(t, 569420461);
    t ^= t >>> 15;
    t = Math.imul(t, 1935289751);
    t ^= t >>> 15;
    return t >>> 0;
  };
}
function createSeededRng(seed) {
  const sm = splitmix32(seed);
  let s0 = sm();
  let s1 = sm();
  let s2 = sm();
  let s3 = sm();
  if ((s0 | s1 | s2 | s3) === 0) s0 = 1;
  const nextU32 = () => {
    const result = Math.imul(rotl(Math.imul(s1, 5), 7), 9) >>> 0;
    const t = s1 << 9;
    s2 ^= s0;
    s3 ^= s1;
    s1 ^= s2;
    s0 ^= s3;
    s2 ^= t;
    s3 = rotl(s3, 11);
    return result;
  };
  return {
    next: () => nextU32() / 4294967296,
    int: (n) => Math.floor(nextU32() / 4294967296 * n)
  };
}
function rotl(x, k) {
  return x << k | x >>> 32 - k;
}
export {
  createCryptoRng,
  createSeededRng
};

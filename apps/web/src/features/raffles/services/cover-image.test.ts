import { describe, expect, it } from 'vitest';

import { fitWithin, validateCoverFile } from './cover-image';

describe('validateCoverFile', () => {
  it('accepts JPG, PNG and WebP photos', () => {
    expect(validateCoverFile({ type: 'image/jpeg', size: 4_000_000 })).toBeNull();
    expect(validateCoverFile({ type: 'image/png', size: 10 })).toBeNull();
    expect(validateCoverFile({ type: 'image/webp', size: 10 })).toBeNull();
  });

  it('rejects other formats and oversized files', () => {
    expect(validateCoverFile({ type: 'image/gif', size: 10 })).toMatch(/JPG, PNG o WebP/);
    expect(validateCoverFile({ type: 'image/heic', size: 10 })).not.toBeNull();
    expect(validateCoverFile({ type: 'image/jpeg', size: 16 * 1024 * 1024 })).toMatch(/15 MB/);
  });
});

describe('fitWithin', () => {
  it('shrinks the longest side to the limit keeping the ratio', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  it('never enlarges small photos', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

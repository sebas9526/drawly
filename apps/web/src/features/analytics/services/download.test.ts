import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { triggerBlobDownload } from './download';

describe('triggerBlobDownload', () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const createObjectURL = vi.fn((): string => 'blob:report');
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    // jsdom does not implement object URLs.
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
  });

  afterEach(() => {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    vi.restoreAllMocks();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
  });

  it('clicks a temporary anchor carrying the blob URL and filename', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.href).toBe('blob:report');
      expect(this.download).toBe('reporte.csv');
      expect(this.isConnected).toBe(true);
    });
    const blob = new Blob(['a,b'], { type: 'text/csv' });

    triggerBlobDownload(blob, 'reporte.csv');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledOnce();
  });

  it('cleans up the anchor and releases the object URL', () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    triggerBlobDownload(new Blob(['x']), 'reporte.xlsx');

    expect(document.querySelector('a[download]')).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:report');
  });
});

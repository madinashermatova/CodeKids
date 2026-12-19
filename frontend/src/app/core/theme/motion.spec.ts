import { TestBed } from '@angular/core/testing';
import { MOTION_STORAGE_KEY, MotionService } from './motion.service';

describe('MotionService', () => {
  beforeEach(() => {
    localStorage.removeItem(MOTION_STORAGE_KEY);
    delete document.documentElement.dataset['motion'];
  });

  it('is on by default and leaves <html> untouched', () => {
    const motion = TestBed.inject(MotionService);
    motion.init();
    expect(motion.enabled()).toBe(true);
    expect(document.documentElement.dataset['motion']).toBeUndefined();
  });

  it('turning it off sets data-motion="off", remembers it and turning it on clears it', () => {
    const motion = TestBed.inject(MotionService);
    motion.init();
    motion.set(false);
    expect(document.documentElement.dataset['motion']).toBe('off');
    expect(localStorage.getItem(MOTION_STORAGE_KEY)).toBe('off');
    TestBed.resetTestingModule();
    const again = TestBed.inject(MotionService);
    again.init();
    expect(again.enabled()).toBe(false);
    again.set(true);
    expect(document.documentElement.dataset['motion']).toBeUndefined();
  });
});

import { test, expect } from 'vitest';
import * as THREE from 'three';

test('three.js is the pinned revision', () => {
  expect(THREE.REVISION).toBe('170');
});

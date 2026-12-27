import { describe, expect, it } from 'vitest';

import { dollarsForInput, parseCount, parseDollars } from './parse-amount';

describe('parseDollars', () => {
  it.each([
    ['7', 700],
    ['7.5', 750],
    ['7.50', 750],
    ['7.', 700],
    ['.5', 50],
    ['1,000', 100000],
    ['$1,234.56', 123456],
    [' $ 225 ', 22500],
    ['', 0],
    ['0', 0],
    // These drift when multiplied by 100 as floats.
    ['1.15', 115],
    ['8.29', 829],
    ['1.005', null],
    ['100,000', 10000000],
    ['100,000.01', null],
    ['1,00', null],
    ['1,0000', null],
    ['-5', null],
    ['7 50', null],
    ['7,50', null],
    ['.', null],
    ['abc', null],
    ['1e3', null]
  ])('reads %j as %s', (input, cents) => {
    expect(parseDollars(input)).toBe(cents);
  });

  it('round-trips every cent through the input format', () => {
    for (let cents = 0; cents <= 30000; cents++) {
      if (parseDollars(dollarsForInput(cents)) !== cents) throw new Error(`Lost ${cents}`);
    }
    expect([700, 750, 705, 100000].map(dollarsForInput)).toEqual(['7', '7.50', '7.05', '1000']);
  });
});

describe('parseCount', () => {
  it('accepts whole numbers up to the limit', () => {
    expect(parseCount('10', 5000)).toBe(10);
    expect(parseCount('1,200', 5000)).toBe(1200);
    for (const bad of ['', '-1', '1.5', '5001', 'ten']) expect(parseCount(bad, 5000)).toBeNull();
  });
});

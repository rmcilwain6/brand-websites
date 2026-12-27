import { describe, expect, it } from 'vitest';

import { centsToDollars, parseDollars } from './money-input';

describe('parseDollars', () => {
  it.each([
    ['7', 700],
    ['7.5', 750],
    ['7.50', 750],
    ['.50', 50],
    ['1,000', 100000],
    ['$1,234.56', 123456],
    [' -50 ', -5000],
    ['-$15.00', -1500],
    ['\u221250', -5000],
    ['0', 0],
    ['100,000', 10000000],
    // These drift when multiplied as floats.
    ['1.15', 115],
    ['4.35', 435],
    ['1.005', null],
    ['19.99', 1999],
    ['', null],
    ['-', null],
    ['.', null],
    ['1,00', null],
    ['1e3', null],
    ['abc', null],
    ['100000.01', null]
  ])('reads %j as %j', (input, cents) => {
    expect(parseDollars(input)).toBe(cents);
  });

  it('round-trips every cent value', () => {
    for (let cents = -2000; cents <= 2000; cents++) {
      expect(parseDollars(centsToDollars(cents))).toBe(cents);
    }
  });
});

describe('centsToDollars', () => {
  it('always shows two decimals', () => {
    expect([0, 5, 700, -5, 123456].map(centsToDollars)).toEqual([
      '0.00',
      '0.05',
      '7.00',
      '-0.05',
      '1234.56'
    ]);
  });
});

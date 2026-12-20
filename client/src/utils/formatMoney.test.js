import { describe, it, expect } from 'vitest';
import { formatMoney } from './formatMoney.js';

describe('formatMoney', () => {
  it('formats whole-rupee paise', () => {
    expect(formatMoney(10000)).toBe('₹100.00');
  });

  it('formats zero', () => {
    expect(formatMoney(0)).toBe('₹0.00');
  });

  it('formats an odd number of paise', () => {
    expect(formatMoney(4999)).toBe('₹49.99');
  });

  it('formats a single-digit paise amount', () => {
    expect(formatMoney(5)).toBe('₹0.05');
  });
});

/**
 * Utility functions for Bengali digits and formatting
 */

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const toBanglaNumber = (num: number | string): string => {
  if (num === null || num === undefined) return '';
  return num
    .toString()
    .replace(/[0-9]/g, (digit) => BANGLA_DIGITS[parseInt(digit, 10)] || digit);
};

export const toBanglaOptionLabel = (option: string): string => {
  switch (option.toUpperCase()) {
    case 'A':
      return 'ক';
    case 'B':
      return 'খ';
    case 'C':
      return 'গ';
    case 'D':
      return 'ঘ';
    default:
      return option;
  }
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        'ubuntu': ['Ubuntu', 'sans-serif'],
        'heading': ['Ubuntu', 'sans-serif'],
        'title': ['Ubuntu', 'sans-serif'],
        'text': ['Ubuntu', 'sans-serif'],
        'employee': ['Ubuntu', 'sans-serif'],
        'notes': ['Ubuntu', 'sans-serif'],
      },
      fontWeight: {
        'heading': '700',
        'title': '500',
        'text': '400',
        'text-medium': '500',
        'employee': '500',
        'notes': '300',
      },
      colors: {
        // Custom color palette
        primary: {
          50: '#e6f7f9',
          100: '#b3e9f0',
          200: '#80dbe7',
          300: '#4dcdde',
          400: '#1abfd5',
          500: '#00AABE', // Main primary
          600: '#009aab',
          700: '#008a98',
          800: '#007a85',
          900: '#006a72',
        },
        secondary: {
          50: '#e8f4f6',
          100: '#c2e0e6',
          200: '#9cccd6',
          300: '#76b8c6',
          400: '#50a4b6',
          500: '#116984', // Main secondary
          600: '#0f5f77',
          700: '#0d556a',
          800: '#0b4b5d',
          900: '#094150',
        },
        accent: {
          50: '#e6f9fa',
          100: '#b3eef2',
          200: '#80e3ea',
          300: '#4dd8e2',
          400: '#1acdda',
          500: '#14BEC8', // Main accent
          600: '#12abb4',
          700: '#1098a0',
          800: '#0e858c',
          900: '#0c7278',
        },
        neutral: {
          50: '#f8f8f8',
          100: '#e8e8e8',
          200: '#d8d8d8',
          300: '#c8c8c8',
          400: '#b8b8b8',
          500: '#656868', // Main neutral
          600: '#5a5d5d',
          700: '#4f5252',
          800: '#444747',
          900: '#393c3c',
        },
        dark: '#000000',
        light: '#FFFFFF',
      },
    },
  },
  plugins: [],
  safelist: [
    'ml-16',
    'ml-56', 
    'ml-64'
  ]
};
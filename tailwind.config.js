/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Verde institucional Jardín Azuayo
        brand: {
          50:  '#E8F5ED',
          100: '#C3E6D2',
          200: '#97D3AE',
          300: '#64BB89',
          400: '#3A9F6C',
          500: '#227D52',
          600: '#145632',
          700: '#0F4527',
          800: '#0A331D',
          900: '#051F12',
        },
        // Azul institucional (Info) — paleta oficial Jardín Azuayo
        blue: {
          50:  '#EEF8FF',
          100: '#D2ECFF',
          200: '#C2E5FF',
          300: '#AFDDFF',
          400: '#69BFFE',
          500: '#44B0FF',
          600: '#20A1FF',
          700: '#1A7EC8',
          800: '#0D446C',
          900: '#0A3655',
        },
        // Superficies claras (slate)
        surface: {
          50:  '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
        },
        // Texto sobre fondos claros
        ink: {
          primary:   '#1e293b',
          secondary: '#64748b',
          muted:     '#94a3b8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in':    'fadeIn 0.3s ease-in-out',
        'slide-in':   'slideIn 0.3s ease-out',
        'slide-up':   'slideUp 0.25s ease-out',
        'ping-slow':  'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite',
      },
      keyframes: {
        fadeIn:  { from: { opacity: 0 },                     to: { opacity: 1 } },
        slideIn: { from: { transform: 'translateX(-16px)', opacity: 0 }, to: { transform: 'translateX(0)', opacity: 1 } },
        slideUp: { from: { transform: 'translateY(8px)',  opacity: 0 }, to: { transform: 'translateY(0)',  opacity: 1 } },
      },
      boxShadow: {
        card:       '0 1px 3px 0 rgb(0 0 0 / 0.08), 0 1px 2px -1px rgb(0 0 0 / 0.06)',
        'card-md':  '0 4px 6px -1px rgb(0 0 0 / 0.08), 0 2px 4px -2px rgb(0 0 0 / 0.06)',
        'card-lg':  '0 10px 15px -3px rgb(0 0 0 / 0.08), 0 4px 6px -4px rgb(0 0 0 / 0.06)',
      },
    },
  },
  plugins: [],
}

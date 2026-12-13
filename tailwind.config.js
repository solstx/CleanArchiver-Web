/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // 颜色全部指向 CSS 变量，三套阅读主题只需要换变量值
      colors: {
        canvas: 'var(--ca-bg)',
        surface: 'var(--ca-surface)',
        ink: 'var(--ca-text)',
        muted: 'var(--ca-muted)',
        line: 'var(--ca-line)',
        accent: 'var(--ca-accent)',
        chrome: 'var(--ca-chrome)',
        well: 'var(--ca-code)',
        track: 'var(--ca-track)',
        thumb: 'var(--ca-thumb)',
        brand: '#007AFF',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei UI"',
          '"Microsoft YaHei"',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(0,0,0,0.04), 0 8px 24px -8px rgba(0,0,0,0.08)',
        float: '0 1px 2px rgba(0,0,0,0.06), 0 12px 32px -10px rgba(0,0,0,0.18)',
      },
    },
  },
  plugins: [],
}

import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rolldownOptions: {
      // The reader and the gesture lab (a development tool for training the posture classifier).
      input: ['index.html', 'gesture-lab.html'],
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});

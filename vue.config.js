module.exports = {
  publicPath: '/',
  devServer: {
    // Run `vercel dev` (port 3000) for the API; the Vue dev server proxies /api to it.
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
}

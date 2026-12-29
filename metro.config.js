const { getDefaultConfig } = require('expo/metro-config');
const { handler } = require('./server/fortune.cjs');
const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  const fortune = handler();
  const weather = require('./server/weather.cjs').weatherHandler();
  return (req, res, done) =>
    req.url === '/api/weather'
      ? weather(req, res)
      : req.url === '/api/fortune'
        ? fortune(req, res)
        : next(req, res, done);
};
module.exports = config;

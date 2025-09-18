import { createServer } from 'http';
import { createHttpApp } from './http.js';
import { createSocketServer } from './sockets.js';
import { env } from './lib/env.js';

const app = createHttpApp();
const server = createServer(app);

createSocketServer(server);

server.listen(env.PORT, () => {
  console.log('UNO backend listening on port ' + env.PORT);
});

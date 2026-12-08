import { createTongueServer } from './server.mjs';

const port = Number(process.env.PORT || 8127);
createTongueServer().listen(port, '127.0.0.1', () => {
  console.log(`舌象接口监听 127.0.0.1:${port}`);
});

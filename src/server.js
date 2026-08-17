require('dotenv').config();

const dataStore = require('./data-store');
const createApp = require('./app');

const port = Number(process.env.PORT || 3000);

dataStore.reload();
console.log(`Data loaded at ${dataStore.getLoadedAt().toISOString()}`);

const app = createApp();

app.listen(port, () => {
  console.log(`vn-address-api-server listening on port ${port}`);
});

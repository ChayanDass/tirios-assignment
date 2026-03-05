const { getCookie } = require('./middleware/errorHandler');
require('dotenv').config();

const app = require('./app');
const port = process.env.PORT || 5000;

getCookie();

app.listen(port, () => console.log('Backend running on http://localhost:' + port));
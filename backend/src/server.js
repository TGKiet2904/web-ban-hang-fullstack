import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';

const port = Number(process.env.PORT || 5000);
await connectDB(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/web_ban_hang');
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));

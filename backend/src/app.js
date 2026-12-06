const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const itemsRouter = require('./routes/items');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
res.status(200).json({ message: 'API opérationnelle' });
});

app.use('/api/items', itemsRouter);

app.use((err, req, res, next) => {
console.error(err);
res.status(500).json({ message: 'Erreur interne du serveur' });
});

const PORT = process.env.PORT || 3000;

mongoose
.connect(process.env.MONGO_URI)
.then(() => {
console.log('MongoDB connecté');
app.listen(PORT, () => console.log(`Serveur sur le port ${PORT}`));
})
.catch((err) => {
console.error('Erreur de connexion MongoDB :', err.message);
process.exit(1);
});

const express = require('express');
const axios = require('axios');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors()); // Tarayıcıdan gelen isteklere izin ver

const PORT = 3000;

// Senin "Güvenli Kapın" burası:
// server.js içindeki app.get kısmını bu şekilde güncelle:
app.get('/api/doviz/:base', async (req, res) => {
    try {
        // app.js'den gelen para birimini yakala (USD, TRY, EUR vb.)
        const { base } = req.params; 
        const apiKey = process.env.MY_SECRET_API_KEY; 
        
        // URL'nin sonuna /USD yerine /${base} koyuyoruz
        const response = await axios.get(`https://v6.exchangerate-api.com/v6/${apiKey}/latest/${base}`);
        
        res.json(response.data);
    } catch (error) {
        console.error("Hata oluştu:", error.message);
        res.status(500).json({ error: "Veri çekilemedi" });
    }
});

app.listen(PORT, () => {
    console.log(`Backend sunucun http://localhost:${PORT} adresinde hazır!`);
});
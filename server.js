const express = require('express');
const axios = require('axios');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors()); 

const PORT = 3000;


app.get('/api/doviz/:base', async (req, res) => {
    try {
        
        const { base } = req.params; 
        const apiKey = process.env.MY_SECRET_API_KEY; 
        
        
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
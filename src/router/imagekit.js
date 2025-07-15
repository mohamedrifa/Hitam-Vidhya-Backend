const express = require('express');
const router = express.Router();
const ImageKit = require('imagekit');
require('dotenv').config();

const imagekit = new ImageKit({
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
});

router.get('/signature', (req, res) => {
    try {
        const result = imagekit.getAuthenticationParameters();
        res.json(result);
    } catch (error) {
        console.error('Error generating ImageKit signature:', error);
        res.status(500).json({ error: 'Failed to generate ImageKit signature' });
    }
});

module.exports = router;
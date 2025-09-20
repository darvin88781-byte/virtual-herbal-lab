// Load environment variables early
require('dotenv').config();

// Import 'fetch' dynamically for Node.js compatibility
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const express = require('express');
const multer = require('multer');
const { ImageAnnotatorClient } = require('@google-cloud/vision');

const app = express();
app.use(express.static('public'));
const port = process.env.PORT || 3000;

// Setup multer to parse uploaded files into memory
const upload = multer({ storage: multer.memoryStorage() });

// Initialize Google Vision client
const visionClient = new ImageAnnotatorClient();

app.use(express.json());

app.get('/', (req, res) => {
  res.send('Plant info backend is running');
});

app.post('/upload', upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image file uploaded.' });
  }

  try {
    // Step 1a: Perform Web Detection on the image
    const [webDetectionResult] = await visionClient.webDetection(req.file.buffer);
    const webEntities = webDetectionResult.webDetection.webEntities || [];
    const webEntityDescriptions = webEntities.map(entity => entity.description.toLowerCase());

    // Known plants list
    const knownPlants = ['basil', 'lavender', 'rosemary', 'mint', 'thyme'];

    // Look for known plants in web entity descriptions
    const webMatch = webEntityDescriptions.find(desc =>
      knownPlants.some(plant => desc.includes(plant))
    );

    // Step 1b: Label Detection fallback
    const [visionResult] = await visionClient.labelDetection(req.file.buffer);
    const labels = visionResult.labelAnnotations.map(label => label.description.toLowerCase());

    const labelMatch = labels.find(label =>
      knownPlants.some(plant => label.includes(plant))
    );

    // Decide the plant name based on webDetection first, then labelDetection, then fallback to first label
    const plantName = webMatch || labelMatch || labels[0];

    // Step 2: Fetch Wikipedia summary and extra info for the plant name
    const wikiResponse = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(plantName)}`);
    if (!wikiResponse.ok) {
      throw new Error('Wikipedia API error');
    }
    const wikiData = await wikiResponse.json();

    // Step 3: Send detailed Wikipedia info in response
    res.json({
      plantName,
      wikipediaTitle: wikiData.title,
      wikipediaDescription: wikiData.description,
      wikipediaSummary: wikiData.extract,
      wikipediaURL: wikiData.content_urls.desktop.page,
      wikipediaImage: wikiData.thumbnail ? wikiData.thumbnail.source : null,
      fullWikiData: wikiData, // optional for frontend use or debugging
    });
  } catch (err) {
    console.error('Error in /upload:', err);
    res.status(500).json({ error: 'Failed to process image' });
  }
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');

const reputation = require('./reputation.json');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 8060;

// Helper: extract metadata from HTML
async function fetchAndParse(url) {
  const res = await axios.get(url, {
    timeout: 10000,
    headers: { 'User-Agent': 'news-verifier-bot/1.0' }
  });

  const $ = cheerio.load(res.data);

  const title =
        $('meta[property="og:title"]').attr("content") ||
    $('meta[name="twitter:title"]').attr("content") ||
    $("title").text() ||
    "";



  const description =
      
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="description"]').attr("content") ||
    $('meta[name="twitter:description"]').attr("content") ||
    $("p").first().text().slice(0, 300) ||             // fallback: first paragraph
    "";


  const published =
    $('meta[property="article:published_time"]').attr("content") ||
    $('meta[name="publish-date"]').attr("content") ||
    $('meta[name="pubdate"]').attr("content") ||
    $('meta[itemprop="datePublished"]').attr("content") ||
    $("time").attr("datetime") ||
    "";



  return {
title: title.trim(),
    description: description.trim(),
    published: published.trim()
  };
}

// Optional: Google Fact Check Tools API
async function queryFactCheckTools(query) {
  const key = process.env.GOOGLE_API_KEY 
  if (!key) return [];

  try {
    const endpoint = `https://factchecktools.googleapis.com/v1alpha1/claims:search?key=${encodeURIComponent(
      key
    )}&query=${encodeURIComponent(query)}`;

    const r = await axios.get(endpoint, { timeout: 10000 });

    return r.data.claims || r.data.claims|| [];
  } catch (err) {
    console.warn('Fact Check API failed:', err.message);
    return [];
  }
}

app.post('/verify', async (req, res) => {
  try {
    const { url, text } = req.body;

    let meta = { title: '', description: '', published: '' };
    let domain = '';

    if (url) {
      let normalized = url;
      if (!/^https?:\/\//i.test(normalized))
        normalized = 'https://' + normalized;

      const u = new URL(normalized);
      domain = u.hostname.replace(/^www\./i, '');

      meta = await fetchAndParse(normalized);
    } else if (text) {
      meta.title = text.split('\n')[0].slice(0, 200);
      meta.description = text.slice(0, 600);
      domain = 'user-submitted';
    } else {
      return res
        .status(400)
        .json({ error: 'Provide url or text in JSON body.' });
    }

    // Reputation fallback list
    const fallbackReputation = {
      'msn.com': 'trusted',
      'cnn.com': 'trusted',
      'bbc.com': 'trusted',
      'foxnews.com': 'mixed',
      'xyz.fake': 'fake'
    };

    const reputationStatus =
      reputation[domain] || fallbackReputation[domain] || ' unknown';

    const factChecks = await queryFactCheckTools(
      meta.title || meta.description
    );

    res.json({
      domain,
      reputation: reputationStatus,
      title: meta.title,
      description: meta.description,
      published: meta.published,
      factChecks
    });
  } catch (err) {
    console.error(err);

    res
      .status(8060)
      .json({ error: 'Server error', details: err.message });
  }
});

app.listen(PORT, () =>
  console.log(`News verifier running on http://localhost:${PORT}`)
);

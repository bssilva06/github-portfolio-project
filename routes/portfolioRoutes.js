const express = require('express');
const router = express.Router();
const githubService = require('../services/githubService');
const portfolioGenerator = require('../services/portfolioGenerator');
const { githubLimiter, generateLimiter } = require('../middleware/rateLimiter');

// POST /api/analyze-github
// Analyze a GitHub user's profile and repositories
router.post('/analyze-github', githubLimiter, async (req, res) => {
  try {
    const { username } = req.body;

    if (!username || typeof username !== 'string') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Username is required and must be a string'
      });
    }

    // Sanitize username
    const sanitizedUsername = username.trim();
    if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(sanitizedUsername)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid GitHub username format'
      });
    }

    const result = await githubService.analyzeUser(sanitizedUsername);

    res.json({
      success: true,
      data: {
        user: result.user,
        topRepos: result.topRepos,
        skills: result.skills
      }
    });
  } catch (error) {
    console.error('Error analyzing GitHub user:', error);

    if (error.message === 'GitHub user not found') {
      return res.status(404).json({
        error: 'Not Found',
        message: 'GitHub user not found'
      });
    }

    if (error.message.includes('rate limit')) {
      return res.status(429).json({
        error: 'Rate Limit Exceeded',
        message: error.message
      });
    }

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to analyze GitHub profile'
    });
  }
});

// POST /api/generate-site
// Generate a portfolio site from selected repositories
router.post('/generate-site', generateLimiter, async (req, res) => {
  try {
    const { username, selectedRepos, templateId = 'basic-template' } = req.body;

    // Validate username
    if (!username || typeof username !== 'string') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Username is required and must be a string'
      });
    }

    // Validate selectedRepos
    if (!selectedRepos || !Array.isArray(selectedRepos) || selectedRepos.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'selectedRepos must be a non-empty array of repository objects'
      });
    }

    // Validate templateId
    const validTemplates = ['basic-template'];
    if (!validTemplates.includes(templateId)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `Invalid templateId. Valid options: ${validTemplates.join(', ')}`
      });
    }

    // Sanitize username
    const sanitizedUsername = username.trim();
    if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(sanitizedUsername)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid GitHub username format'
      });
    }

    // Fetch fresh user data
    const userData = await githubService.analyzeUser(sanitizedUsername);

    // Filter selected repos from user's repos
    const selectedRepoNames = new Set(selectedRepos.map(r => r.name || r));
    const filteredRepos = userData.allRepos.filter(repo => selectedRepoNames.has(repo.name));

    if (filteredRepos.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'None of the selected repositories were found for this user'
      });
    }

    // Generate the portfolio
    const zipInfo = await portfolioGenerator.generate(
      userData.user,
      filteredRepos,
      userData.skills,
      templateId
    );

    // Return download URL
    res.json({
      success: true,
      data: {
        downloadUrl: `/api/download/${zipInfo.fileName}`,
        fileName: zipInfo.fileName,
        size: zipInfo.size
      }
    });
  } catch (error) {
    console.error('Error generating site:', error);

    if (error.message === 'GitHub user not found') {
      return res.status(404).json({
        error: 'Not Found',
        message: 'GitHub user not found'
      });
    }

    if (error.message.includes('Template') && error.message.includes('not found')) {
      return res.status(400).json({
        error: 'Bad Request',
        message: error.message
      });
    }

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to generate portfolio site'
    });
  }
});

// GET /api/download/:filename
// Download a generated portfolio zip file
router.get('/download/:filename', async (req, res) => {
  try {
    const { filename } = req.params;

    // Validate filename format (prevent path traversal)
    if (!/^[a-zA-Z0-9-]+-portfolio-[a-f0-9-]+\.zip$/.test(filename)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid filename format'
      });
    }

    const path = require('path');
    const fs = require('fs');
    const outputDir = process.env.OUTPUT_DIR || path.join(__dirname, '..', 'generated');
    const filePath = path.join(outputDir, filename);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'File not found or has expired'
      });
    }

    res.download(filePath, filename, (err) => {
      if (err) {
        console.error('Download error:', err);
        if (!res.headersSent) {
          res.status(500).json({
            error: 'Internal Server Error',
            message: 'Failed to download file'
          });
        }
      }
    });
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to process download request'
    });
  }
});

module.exports = router;

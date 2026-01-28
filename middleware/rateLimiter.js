const rateLimit = require('express-rate-limit');

const createRateLimiter = (options = {}) => {
  const windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000; // 15 minutes
  const max = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100;

  return rateLimit({
    windowMs: options.windowMs || windowMs,
    max: options.max || max,
    message: {
      error: 'Too many requests',
      message: 'You have exceeded the rate limit. Please try again later.',
      retryAfter: Math.ceil((options.windowMs || windowMs) / 1000)
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next, options) => {
      res.status(429).json(options.message);
    }
  });
};

// General API rate limiter
const apiLimiter = createRateLimiter();

// Stricter limiter for resource-intensive endpoints (like generating sites)
const generateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 requests per hour
  message: {
    error: 'Too many requests',
    message: 'Site generation is limited to 10 requests per hour. Please try again later.',
    retryAfter: 3600
  }
});

// GitHub API specific limiter (to stay within GitHub's limits)
const githubLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 50, // 50 requests per hour (GitHub allows 60 for unauthenticated)
  message: {
    error: 'Too many requests',
    message: 'GitHub API rate limit reached. Please try again later.',
    retryAfter: 3600
  }
});

module.exports = {
  apiLimiter,
  generateLimiter,
  githubLimiter,
  createRateLimiter
};

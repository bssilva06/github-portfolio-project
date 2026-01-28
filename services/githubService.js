const GITHUB_API_BASE = 'https://api.github.com';

class GitHubService {
  constructor() {
    this.headers = {
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'GitHub-Portfolio-Generator'
    };

    // Add token if available (increases rate limit)
    if (process.env.GITHUB_TOKEN) {
      this.headers['Authorization'] = `token ${process.env.GITHUB_TOKEN}`;
    }
  }

  async fetchJSON(url) {
    const response = await fetch(url, { headers: this.headers });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('GitHub user not found');
      }
      if (response.status === 403) {
        throw new Error('GitHub API rate limit exceeded. Please try again later.');
      }
      throw new Error(`GitHub API error: ${response.status}`);
    }

    return response.json();
  }

  async getUserProfile(username) {
    const url = `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}`;
    const data = await this.fetchJSON(url);

    return {
      login: data.login,
      name: data.name,
      avatar_url: data.avatar_url,
      bio: data.bio,
      location: data.location,
      blog: data.blog,
      email: data.email,
      twitter_username: data.twitter_username,
      public_repos: data.public_repos,
      followers: data.followers,
      following: data.following,
      created_at: data.created_at,
      html_url: data.html_url
    };
  }

  async getUserRepos(username, perPage = 100) {
    const url = `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}/repos?per_page=${perPage}&sort=updated`;
    return this.fetchJSON(url);
  }

  async getRepoLanguages(owner, repo) {
    const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`;
    return this.fetchJSON(url);
  }

  calculateRepoScore(repo) {
    const now = new Date();
    const updatedAt = new Date(repo.updated_at);
    const daysSinceUpdate = (now - updatedAt) / (1000 * 60 * 60 * 24);

    // Scoring factors
    const starScore = repo.stargazers_count * 10;
    const forkScore = repo.forks_count * 5;
    const watcherScore = repo.watchers_count * 2;

    // Recency bonus (exponential decay)
    const recencyScore = Math.max(0, 100 - daysSinceUpdate) * 0.5;

    // Penalize forks slightly (original work is more valuable)
    const forkPenalty = repo.fork ? 0.5 : 1;

    // Bonus for having a description
    const descriptionBonus = repo.description ? 10 : 0;

    // Bonus for having topics/tags
    const topicsBonus = (repo.topics?.length || 0) * 2;

    return (starScore + forkScore + watcherScore + recencyScore + descriptionBonus + topicsBonus) * forkPenalty;
  }

  processRepos(repos) {
    return repos
      .filter(repo => !repo.private)
      .map(repo => ({
        id: repo.id,
        name: repo.name,
        full_name: repo.full_name,
        description: repo.description,
        html_url: repo.html_url,
        homepage: repo.homepage,
        language: repo.language,
        stargazers_count: repo.stargazers_count,
        forks_count: repo.forks_count,
        watchers_count: repo.watchers_count,
        topics: repo.topics || [],
        created_at: repo.created_at,
        updated_at: repo.updated_at,
        pushed_at: repo.pushed_at,
        fork: repo.fork,
        score: this.calculateRepoScore(repo)
      }))
      .sort((a, b) => b.score - a.score);
  }

  extractSkills(repos) {
    const languageCounts = {};
    const topicCounts = {};

    repos.forEach(repo => {
      // Count languages
      if (repo.language) {
        languageCounts[repo.language] = (languageCounts[repo.language] || 0) + 1;
      }

      // Count topics
      (repo.topics || []).forEach(topic => {
        topicCounts[topic] = (topicCounts[topic] || 0) + 1;
      });
    });

    // Convert to sorted arrays
    const languages = Object.entries(languageCounts)
      .map(([name, count]) => ({ name, count, type: 'language' }))
      .sort((a, b) => b.count - a.count);

    const topics = Object.entries(topicCounts)
      .map(([name, count]) => ({ name, count, type: 'topic' }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Top 10 topics

    return {
      languages,
      topics,
      all: [...languages, ...topics].sort((a, b) => b.count - a.count)
    };
  }

  async analyzeUser(username) {
    // Fetch user profile and repos in parallel
    const [user, repos] = await Promise.all([
      this.getUserProfile(username),
      this.getUserRepos(username)
    ]);

    const processedRepos = this.processRepos(repos);
    const skills = this.extractSkills(processedRepos);

    return {
      user,
      topRepos: processedRepos.slice(0, 10), // Top 10 repos
      allRepos: processedRepos,
      skills
    };
  }
}

module.exports = new GitHubService();

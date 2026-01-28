const fs = require('fs').promises;
const path = require('path');
const archiver = require('archiver');
const { v4: uuidv4 } = require('uuid');

class PortfolioGenerator {
  constructor() {
    this.templatesDir = path.join(__dirname, '..', 'templates');
    this.outputDir = process.env.OUTPUT_DIR || path.join(__dirname, '..', 'generated');
  }

  async ensureOutputDir() {
    try {
      await fs.mkdir(this.outputDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }

  async loadTemplate(templateId) {
    const templatePath = path.join(this.templatesDir, `${templateId}.html`);
    try {
      return await fs.readFile(templatePath, 'utf-8');
    } catch (error) {
      throw new Error(`Template '${templateId}' not found`);
    }
  }

  escapeHtml(text) {
    if (!text) return '';
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return String(text).replace(/[&<>"']/g, m => map[m]);
  }

  generateRepoCards(repos) {
    return repos.map(repo => `
      <div class="repo-card">
        <h3 class="repo-title">
          <a href="${this.escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer">
            ${this.escapeHtml(repo.name)}
          </a>
        </h3>
        <p class="repo-description">${this.escapeHtml(repo.description) || 'No description available'}</p>
        <div class="repo-meta">
          ${repo.language ? `<span class="repo-language"><span class="language-dot" style="background-color: ${this.getLanguageColor(repo.language)}"></span>${this.escapeHtml(repo.language)}</span>` : ''}
          <span class="repo-stars">&#9733; ${repo.stargazers_count}</span>
          <span class="repo-forks">&#9906; ${repo.forks_count}</span>
        </div>
        ${repo.topics && repo.topics.length > 0 ? `
        <div class="repo-topics">
          ${repo.topics.slice(0, 5).map(topic => `<span class="topic-tag">${this.escapeHtml(topic)}</span>`).join('')}
        </div>` : ''}
      </div>
    `).join('\n');
  }

  generateSkillBadges(skills) {
    return skills.languages.slice(0, 8).map(skill => `
      <span class="skill-badge">${this.escapeHtml(skill.name)}</span>
    `).join('\n');
  }

  getLanguageColor(language) {
    const colors = {
      'JavaScript': '#f1e05a',
      'TypeScript': '#3178c6',
      'Python': '#3572A5',
      'Java': '#b07219',
      'C++': '#f34b7d',
      'C': '#555555',
      'C#': '#178600',
      'Ruby': '#701516',
      'Go': '#00ADD8',
      'Rust': '#dea584',
      'PHP': '#4F5D95',
      'Swift': '#F05138',
      'Kotlin': '#A97BFF',
      'Dart': '#00B4AB',
      'HTML': '#e34c26',
      'CSS': '#563d7c',
      'Shell': '#89e051',
      'Vue': '#41b883',
      'React': '#61dafb'
    };
    return colors[language] || '#8b8b8b';
  }

  async generateHTML(user, selectedRepos, skills, templateId) {
    let template = await this.loadTemplate(templateId);

    const replacements = {
      '{{USER_NAME}}': this.escapeHtml(user.name || user.login),
      '{{USER_LOGIN}}': this.escapeHtml(user.login),
      '{{USER_AVATAR}}': this.escapeHtml(user.avatar_url),
      '{{USER_BIO}}': this.escapeHtml(user.bio) || 'Software Developer',
      '{{USER_LOCATION}}': this.escapeHtml(user.location) || '',
      '{{USER_BLOG}}': this.escapeHtml(user.blog) || '',
      '{{GITHUB_URL}}': this.escapeHtml(user.html_url),
      '{{TWITTER_USERNAME}}': this.escapeHtml(user.twitter_username) || '',
      '{{FOLLOWERS}}': user.followers || 0,
      '{{FOLLOWING}}': user.following || 0,
      '{{PUBLIC_REPOS}}': user.public_repos || 0,
      '{{REPO_CARDS}}': this.generateRepoCards(selectedRepos),
      '{{SKILL_BADGES}}': this.generateSkillBadges(skills),
      '{{YEAR}}': new Date().getFullYear()
    };

    for (const [placeholder, value] of Object.entries(replacements)) {
      template = template.split(placeholder).join(value);
    }

    return template;
  }

  async createZipFile(html, username) {
    await this.ensureOutputDir();

    const zipId = uuidv4();
    const zipFileName = `${username}-portfolio-${zipId}.zip`;
    const zipFilePath = path.join(this.outputDir, zipFileName);

    return new Promise((resolve, reject) => {
      const output = require('fs').createWriteStream(zipFilePath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        resolve({
          fileName: zipFileName,
          filePath: zipFilePath,
          size: archive.pointer()
        });
      });

      archive.on('error', reject);
      archive.pipe(output);

      // Add HTML file
      archive.append(html, { name: 'index.html' });

      // Add a simple README
      const readme = `# ${username}'s Portfolio

This portfolio was generated using GitHub Portfolio Generator.

## Files
- index.html - Your portfolio website

## Deployment
You can deploy this portfolio to:
- GitHub Pages
- Netlify
- Vercel
- Any static hosting service

Just upload the index.html file and you're ready to go!
`;
      archive.append(readme, { name: 'README.md' });

      archive.finalize();
    });
  }

  async generate(user, selectedRepos, skills, templateId = 'basic-template') {
    const html = await this.generateHTML(user, selectedRepos, skills, templateId);
    const zipInfo = await this.createZipFile(html, user.login);
    return zipInfo;
  }

  async cleanupOldFiles(maxAgeMs = 24 * 60 * 60 * 1000) {
    try {
      await this.ensureOutputDir();
      const files = await fs.readdir(this.outputDir);
      const now = Date.now();

      for (const file of files) {
        const filePath = path.join(this.outputDir, file);
        const stats = await fs.stat(filePath);

        if (now - stats.mtimeMs > maxAgeMs) {
          await fs.unlink(filePath);
        }
      }
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  }
}

module.exports = new PortfolioGenerator();

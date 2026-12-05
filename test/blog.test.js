/* Article page tests.

   The /blog/:slug route picks the meta description from a post's optional
   `description`, falling back to its `excerpt`; both paths are covered.
   Also checks that the `quote` body block renders as a labelled callout.

   Same harness as the other suites: VERCEL=1 suppresses app.listen and
   blank SMTP creds force the mailer-null path. */
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { posts } from '../data/posts.js';

process.env.VERCEL = '1';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';

const metaDescription = (html) =>
  (html.match(/<meta name="description" content="([^"]*)"/) || [])[1];

describe('article page', () => {
  it('uses the post description as the meta description when one is set', async () => {
    const { default: app } = await import('../server.js');
    const res = await request(app).get('/blog/spreading-joy-holiday-season-donation-drive');
    expect(res.status).toBe(200);
    expect(metaDescription(res.text)).toContain('ran a holiday donation drive');
  });

  it('falls back to the excerpt when a post has no description', async () => {
    const { default: app } = await import('../server.js');
    const post = posts.find((p) => !p.description);
    const res = await request(app).get(`/blog/${post.slug}`);
    expect(res.status).toBe(200);
    const escaped = post.excerpt
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&#34;').replace(/'/g, '&#39;');
    expect(metaDescription(res.text)).toBe(escaped);
  });

  it('renders quote blocks as callouts, with the label when one is given', async () => {
    const { default: app } = await import('../server.js');
    const res = await request(app).get('/blog/spreading-joy-holiday-season-donation-drive');
    expect(res.text.match(/class="post-callout"/g)).toHaveLength(2);
    expect(res.text).toContain('<span class="post-callout-label">Key Insight</span>');
  });

  it('renders an images block as a carousel and loads its script', async () => {
    const { default: app } = await import('../server.js');
    const res = await request(app).get('/blog/spreading-joy-holiday-season-donation-drive');
    const track = res.text.match(/<div class="post-carousel-track"[^>]*>([\s\S]*?)<\/div>/)[1];
    expect(track.match(/<img /g)).toHaveLength(3);
    expect(track).toContain('alt="SRP team members handing donations to the Foundation of Goodness"');
    expect(res.text.match(/data-go="/g)).toHaveLength(3);
    expect(res.text).toContain('/js/blog-post.js?v=');
  });

  it('does not load the carousel script on articles without photos', async () => {
    const { default: app } = await import('../server.js');
    const post = posts.find((p) => !p.body.some((b) => b.images));
    const res = await request(app).get(`/blog/${post.slug}`);
    expect(res.text).not.toContain('/js/blog-post.js');
  });
});

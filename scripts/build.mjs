import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://mcgregor.codes';
export const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const read = file => JSON.parse(readFileSync(resolve(root, file), 'utf8'));

function external(url, label) {
  if (!/^https:\/\//.test(url)) throw new Error(`Expected HTTPS URL: ${url}`);
  return `<a href="${escape(url)}">${escape(label)}</a>`;
}

const label = (text, tag = 'span') => `<${tag} class="label"><span>${escape(text)}</span></${tag}>`;
const paragraph = html => `<div class="text-block"><p>${html}</p></div>`;
const externalLinkIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 3h6v6M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>';

export function build() {
  const profile = read('content/profile.json');
  const projects = read('content/projects.json');
  const output = resolve(root, 'dist');
  const pages = new Map();
  const projectPath = project => `/${project.slug}/`;
  const email = `<a href="mailto:${escape(profile.email)}">${escape(profile.email)}</a>`;

  function navigation(active, path) {
    return `<header class="site-header"><nav class="site-menu" aria-label="Main navigation"><ul>${[['work','/','Work'],['lab','/lab/','Lab'],['about','/about/','About']].map(([section, url, title]) => `<li><a href="${url}"${active === section ? ` class="active" aria-current="${path === url || (section === 'work' && path === '/work/') ? 'page' : 'location'}"` : ''}>${label(title)}</a></li>`).join('')}</ul></nav></header>`;
  }

  function page(path, {title, description = profile.description, active = 'work', body, image}) {
    if (pages.has(path)) throw new Error(`Duplicate page path: ${path}`);
    const fullTitle = title ? `MCGREGOR CODES / ${title.toUpperCase()}` : 'MCGREGOR CODES';
    pages.set(path, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><title>${escape(fullTitle)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${origin}${path}"><meta property="og:type" content="website"><meta property="og:site_name" content="MCGREGOR CODES"><meta property="og:title" content="${escape(fullTitle)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${origin}${path}">${image ? `<meta property="og:image" content="${origin}${escape(image)}"><meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}<link rel="icon" type="image/png" href="/assets/favicon.png"><link rel="stylesheet" href="/assets/site.css"><script defer src="/assets/site.js"></script></head>
<body><a class="skip-link" href="#main-content">Skip to content</a>${navigation(active, path)}<main id="main-content" tabindex="-1">${body}</main></body></html>\n`);
  }

  function image(project, detail = false) {
    const sources = project.width > 640 ? `${escape(project.thumbnail)} 640w, ${escape(project.image)} ${project.width}w` : `${escape(project.image)} ${project.width}w`;
    const sizes = detail ? '(min-width: 960px) 52vw, (min-width: 480px) 84vw, 90vw' : '(min-width: 960px) 20vw, (min-width: 480px) 38vw, 90vw';
    return `<img src="${escape(project.image)}" srcset="${sources}" sizes="${sizes}" width="${project.width}" height="${project.height}" alt="${detail ? `${escape(project.title)} project screenshot` : ''}" loading="${detail ? 'eager' : 'lazy'}" decoding="async">`;
  }

  function title(project, tag = 'h2') {
    const websiteLabel = project.websiteLabel || `Visit ${project.title} website`;
    return `<div class="project-title">${label(project.title, tag)}${project.website ? `<a class="external-arrow" href="${escape(project.website)}" title="${escape(websiteLabel)}" aria-label="${escape(websiteLabel)}"><span class="label"><span>${externalLinkIcon}</span></span></a>` : ''}</div>`;
  }

  function gallery(group) {
    const items = projects.filter(project => project.group === group);
    return `<h1 class="visually-hidden">${group === 'work' ? 'Ian McGregor — Work' : 'Lab'}</h1><ul class="project-grid">${items.map(project => `<li class="column"><article><div class="project-image"><a href="${projectPath(project)}" aria-label="View ${escape(project.title)}">${image(project)}${project.video ? `<video class="loop-preview" id="preview-${project.slug}" data-loop data-src="${escape(project.video)}" muted loop playsinline preload="none" aria-hidden="true"></video>` : ''}</a>${project.video ? `<button class="preview-toggle" data-video-toggle="preview-${project.slug}" aria-label="Pause ${escape(project.title)} preview" hidden>${label('Pause')}</button>` : ''}</div>${title(project)}</article></li>`).join('')}</ul>`;
  }

  page('/', {body:gallery('work')});
  page('/work/', {body:gallery('work')});
  page('/lab/', {title:'Lab', active:'lab', description:'Audio, graphics, games, and open-source experiments by Ian McGregor.', body:gallery('lab')});

  page('/about/', {title:'About', active:'about', body:`<div class="content-grid"><section class="column about-bio"><div class="content-title">${label(profile.aboutHeading, 'h1')}</div>${profile.about.map(text => paragraph(escape(text))).join('')}</section><section class="column"><div class="content-title">${label('Contact and links', 'h2')}</div>${paragraph(`Email me at ${email}, see my contributions on ${profile.links.filter(link => link.label !== 'LinkedIn').map(link => external(link.url, link.label)).join(' and ')}, or find me on ${external(profile.links.find(link => link.label === 'LinkedIn').url, 'LinkedIn')}.`)}</section></div>`});

  for (const project of projects) {
    if (!/^[a-z0-9_]+$/.test(project.slug)) throw new Error(`Invalid project slug: ${project.slug}`);
    if (!['work','lab'].includes(project.group)) throw new Error(`Invalid project group: ${project.group}`);
    const siblings = projects.filter(p => p.group === project.group);
    const index = siblings.findIndex(p => p.slug === project.slug);
    const previous = siblings[(index - 1 + siblings.length) % siblings.length];
    const next = siblings[(index + 1) % siblings.length];
    const media = project.video ? `<video id="project-video" data-loop controls muted loop playsinline preload="none" poster="${escape(project.image)}" width="${project.width}" height="${project.height}" aria-label="${escape(project.title)} project video"><source src="${escape(project.video)}" type="video/mp4">Your browser does not support this video. <a href="${escape(project.video)}">Download the project video</a>.</video><button class="play-toggle" data-video-toggle="project-video" aria-label="Play ${escape(project.title)} video" hidden>${label('Play')}</button>` : image(project, true);
    page(projectPath(project), {title:project.title, active:project.group, image:project.image,
      description:`${project.title}. ${project.description.replace(/\s+/g, ' ')}`,
      body:`<article class="detail-column"><nav class="project-navigation" aria-label="More ${project.group} projects"><a class="previous" href="${projectPath(previous)}" aria-label="Previous: ${escape(previous.title)}">${label(`← ${previous.title}`)}</a><a href="${projectPath(next)}" aria-label="Next: ${escape(next.title)}">${label(`${next.title} ➜`)}</a></nav><div class="project-media">${media}</div>${title(project, 'h1')}${project.description.split('\n\n').map(text => paragraph(escape(text))).join('')}${(project.details || []).map(text => paragraph(escape(text))).join('')}${project.furtherReading ? paragraph(external(project.furtherReading.url, project.furtherReading.label)) : ''}</article>`});
  }

  page('/404.html', {title:'Page not found', active:'', body:`<section class="detail-column"><div class="content-title">${label('404 page not found','h1')}</div>${paragraph('You can return to the <a href="/">work page</a>, browse the <a href="/lab/">lab</a>, or read <a href="/about/">about me</a>.')}</section>`});

  rmSync(output, {recursive:true, force:true});
  mkdirSync(output, {recursive:true});
  cpSync(resolve(root,'assets'), resolve(output,'assets'), {recursive:true});
  for (const [path, document] of pages) {
    const file = resolve(output, `.${path === '/404.html' ? path : `${path}index.html`}`);
    mkdirSync(dirname(file), {recursive:true});
    writeFileSync(file, document);
  }
  writeFileSync(resolve(output,'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...pages.keys()].filter(path => path !== '/404.html').map(path => `<url><loc>${origin}${path}</loc></url>`).join('')}</urlset>\n`);
  writeFileSync(resolve(output,'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  console.log(`Built ${pages.size} static pages to dist/. No network or CMS access required.`);
  return {pages, projects, output};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) build();

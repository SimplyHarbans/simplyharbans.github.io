"""Generate a static journal. The optional examples enhance fully readable HTML."""
from html import escape
from math import ceil
import re

# Reading order is editorial, independent of filenames and dates.
SECTIONS = {
    'delivery': ('Software Delivery Intelligence', [
        'first-note', 'missing-wheel', 'printed-ticket', 'partial-pickup']),
    'onsite': ('Working with people and AI', [
        'invisible-booking', 'review-time', 'counts-match', 'one-good-run']),
    'experiments': ('Engineering experiments', [
        'receipt-gap', 'cargo-priority', 'availability', 'ready-but-unavailable', 'model-change', 'retrieval', 'delivery']),
}


def build_blog(root, shell, write, markdown):
    posts = {}
    for source in sorted((root / 'content/blog').glob('*.md')):
        title, topic, summary, body = source.read_text().split('\n', 3)
        slug = source.stem.split('-', 1)[1]
        if (not re.fullmatch('[a-z0-9]+(?:-[a-z0-9]+)*', slug) or slug in posts
                or not title.startswith('# ') or not all((topic, summary, body.strip()))):
            raise ValueError(f'Check article metadata or duplicate slug in {source}')
        posts[slug] = (title[2:], topic, summary, body, ceil(len(body.split()) / 200))

    groups = {key: (heading, slugs.copy()) for key, (heading, slugs) in SECTIONS.items()}
    listed = [s for _, slugs in groups.values() for s in slugs]
    if len(set(listed)) != len(listed):
        raise ValueError('Each article belongs to one section')
    groups['experiments'][1].extend(s for s in posts if s not in listed)
    order = [s for _, slugs in groups.values() for s in slugs]
    listening = (root/'templates/listening.html').read_text()
    identity = (root/'templates/identity.html').read_text()
    review = (root/'templates/review-time.html').read_text()

    def listing(slugs, prefix):
        rows = []
        for slug in slugs:
            title, topic, summary, _, mins = posts[slug]
            rows.append(f'<a href="{prefix}{slug}/"><span>{escape(topic)}<small> · {mins} min</small></span>'
                        f'<div><h3>{escape(title)}</h3><p>{escape(summary)}</p></div><b aria-hidden="true">↗</b></a>')
        return '<div class="posts">' + ''.join(rows) + '</div>'

    desc = 'I write about building AI systems, testing the decisions they make and the people who live with the results.'
    nav = ''.join(f'<a href="#{key}">{name}</a>' for key, (name, _) in groups.items())
    page = f"""<div class="wrap journal"><header><p class="eyebrow">Engineering blog · {len(posts)} articles</p>
<h1>Field notes</h1><p>{desc}</p><nav aria-label="Browse articles">{nav}</nav></header>"""
    for key, (heading, slugs) in groups.items():
        page += f'<section id="{key}"><h2>{heading}</h2>'
        if key == 'delivery':
            title, _, summary, _, mins = posts['first-note']
            page += f"""<div class="opening"><div class="posts"><a href="./first-note/">
<span>Agent memory · {mins} min</span><h3>{escape(title)}</h3>
<p>{escape(summary)}</p><strong>Read the article →</strong></a></div>{listening}</div>"""
            slugs = slugs[1:]
        page += listing(slugs, './') + '</section>'
    page += '</div>'
    css = '<link rel="stylesheet" href="{}notes.css?v=1">'
    module = '<script type="module" src="{}.mjs?v=1"></script>'
    write('blog/index.html', shell('Engineering blog', desc, page, depth=1, path='blog/',
          script=css.format('')+module.format('listening'), cls='journal-index'))

    for i, slug in enumerate(order):
        title, topic, summary, body, mins = posts[slug]
        following = order[(i+1) % len(order)]
        key = next(k for k, (_, slugs) in groups.items() if slug in slugs)
        text = markdown(body)
        script = css.format('../')
        if slug in ('first-note', 'review-time', 'counts-match'):
            example, name = {'first-note': (listening, '../listening'),
                             'review-time': (review, '../review-time'),
                             'counts-match': (identity, '../../identity')}[slug]
            script += module.format(name)
            if slug == 'first-note':
                text = text.replace('<h2>', example+'<h2>', 1)
            elif slug == 'review-time':
                text = text.replace('<h2>Change what', example+'<h2>Change what', 1)
            else:
                text += example
        article = f"""<article class="wrap essay"><a href="../#{key}">← {escape(groups[key][0])}</a>
<h1>{escape(title)}</h1><p class="byline">Harbans Singh Grewal · {escape(topic)} · {mins} min read</p>
{text}
<a class="next" href="../{following}/">Read next · {escape(posts[following][0])} →</a>
<a href="../">All {len(posts)} field notes</a></article>"""
        path = f'blog/{slug}/'
        write(path + 'index.html', shell(title, summary, article, depth=2, path=path,
              cls='field-article', script=script))
    featured = ['receipt-gap', 'cargo-priority', 'first-note']
    return (listing(featured, 'blog/') +
            f'<a class="text-link" href="blog/">All {len(posts)} engineering articles →</a>')

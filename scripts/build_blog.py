"""Generate linked, readable articles without requiring a client-side router."""
from html import escape


def build_blog(root, shell, write, markdown, inline):
    posts = []
    for source in sorted((root / 'content/blog').glob('*.md')):
        title, topic, summary, body = source.read_text().split('\n', 3)
        slug = source.stem.split('-', 1)[1]
        posts.append((slug, title.removeprefix('# '), topic, summary, body))

    def listing(prefix):
        return '<div class="posts">' + ''.join(
            f'<a href="{prefix}{slug}/"><span>{escape(topic)}</span><div>'
            f'<h3>{escape(title)}</h3><p>{escape(summary)}</p></div><b aria-hidden="true">↗</b></a>'
            for slug, title, topic, summary, _ in posts) + '</div>'

    desc = 'Notes on AI systems, the decisions behind them and how I test them.'
    page = f'<section class="wrap case-top"><p class="eyebrow">Engineering blog</p><h1>Field notes.</h1><p>{desc}</p>{listing("./")}</section>'
    write('blog/index.html', shell('Engineering blog', desc, page, depth=1, path='blog/'))
    for i, (slug, title, topic, summary, body) in enumerate(posts):
        following, next_title, *_ = posts[(i+1) % len(posts)]
        article = f"""<article class="wrap essay"><a href="../">← All field notes</a>
<h1>{escape(title)}</h1><p class="byline">Harbans Singh Grewal · {escape(topic)} · {max(1,round(len(body.split())/180))} min read</p>
{markdown(body)}
<a class="next" href="../{following}/">Read next · {escape(next_title)} →</a></article>"""
        path = f'blog/{slug}/'
        write(path + 'index.html', shell(title, summary, article, depth=2, path=path))
    return listing('blog/')

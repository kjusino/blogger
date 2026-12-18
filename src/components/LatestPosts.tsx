import { Link } from 'react-router-dom';
import allData from '../articles/allData';
import { NON_BLOG_ROUTES } from '../resources/routes';
import { formatDate } from '../resources/formatDate';
import ThemeBadge from './ThemeBadge';

// Newest blog posts as small thumbnail cards, for the landing page.
// Reuses the "Keep reading" card styles from blog.css, and picks up new
// posts on its own (newest createdDate first).
function LatestPosts({ count = 4 }: { count?: number }) {
    const posts = allData
        .filter(
            (a) => !a.hidden && !NON_BLOG_ROUTES.has(a.route) && a.createdDate,
        )
        .sort((x, y) => (y.createdDate ?? '').localeCompare(x.createdDate ?? ''))
        .slice(0, count);

    if (posts.length === 0) return null;

    return (
        <aside className="RelatedReading">
            <h2 className="RelatedReading-heading">Latest writing</h2>
            <div className="RelatedReading-cards">
                {posts.map((a) => {
                    const thumb = require(`../articles/pics/${a.ogImage ?? a.pics[0]}`);
                    return (
                        <Link
                            key={a.route}
                            to={a.route}
                            className="RelatedReading-card"
                        >
                            <img
                                src={thumb}
                                alt=""
                                className="RelatedReading-thumb"
                                loading="lazy"
                            />
                            <div className="RelatedReading-body">
                                <span className="RelatedReading-title">
                                    {a.title}
                                </span>
                                {a.createdDate && (
                                    <span className="RelatedReading-date">
                                        {formatDate(a.createdDate)}
                                    </span>
                                )}
                                {a.tags && a.tags.length > 0 && (
                                    <span className="RelatedReading-tags">
                                        <ThemeBadge tags={a.tags} size={12} />
                                        <span>{a.tags.join(' · ')}</span>
                                    </span>
                                )}
                            </div>
                        </Link>
                    );
                })}
            </div>
        </aside>
    );
}

export default LatestPosts;

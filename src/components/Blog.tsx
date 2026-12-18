import { useEffect } from 'react';
import '../blog.css';
import { Tags } from '../resources/enums/Tags';
import ThemeBadge from './ThemeBadge';
import AudioPlayer from './AudioPlayer';
import VideoPlayer from './VideoPlayer';
import RelatedReading from './RelatedReading';
import usePageTracking from '../analytics/usePageTracking';
import { formatDate } from '../resources/formatDate';

function Blog({
    route,
    title,
    abstract,
    pics,
    caption,
    content,
    tags,
    isBlogPost,
    createdDate,
    audioSrc,
    videoSrc,
    layout,
}: {
    route: string;
    title: string;
    abstract: string;
    pics: string[];
    caption: string;
    content: JSX.Element[];
    tags?: Tags[];
    isBlogPost?: boolean;
    createdDate?: string;
    audioSrc?: string;
    videoSrc?: string;
    layout?: 'cv';
}) {
    usePageTracking(route);

    // Keep the tab title in step when navigating between posts in the app.
    useEffect(() => {
        const previous = document.title;
        if (route !== '/') document.title = `${title} | Kenneth Jusino`;
        return () => {
            document.title = previous;
        };
    }, [route, title]);

    const img = require(`../articles/pics/${pics[0]}`);

    const img2 =
        pics.length > 1 ? require(`../articles/pics/${pics[1]}`) : undefined;

    const articleClass = isBlogPost
        ? 'Article blog-page'
        : layout === 'cv'
          ? 'Article Article--cv'
          : 'Article';

    return (
        <div className={articleClass}>
            {layout !== 'cv' && (
                <header className="Article-header">
                    <h1>{title}</h1>
                    <em className="Abstract">{abstract}</em>
                    <figure>
                        <a
                            href={img}
                            target="_blank"
                            rel="noreferrer"
                            className="hero-zoom"
                            title="Click to open full size"
                        >
                            <img src={img} className="App-logo" alt={caption} />
                        </a>
                        <figcaption className="Caption">{caption}</figcaption>
                    </figure>
                    {isBlogPost && createdDate && (
                        <div className="publish-meta">
                            <time className="publish-date" dateTime={createdDate}>
                                {formatDate(createdDate)}
                            </time>
                            {tags && tags.length > 0 && (
                                <div className="ThemeTags">
                                    <ThemeBadge tags={tags} size={14} />
                                    <span>{tags.join(' · ')}</span>
                                </div>
                            )}
                        </div>
                    )}
                </header>
            )}
            {audioSrc && <AudioPlayer src={audioSrc} title={title} route={route} />}
            {videoSrc && <VideoPlayer src={videoSrc} title={title} route={route} />}
            <article className="Content">{content}</article>
            {img2 && (
                <figure>
                    <img src={img2} className="App-logo" />
                </figure>
            )}
            {isBlogPost && <RelatedReading route={route} />}
            {isBlogPost && (
                <p className="FollowFeed">
                    <svg className="FollowFeed-icon" viewBox="0 0 16 16" aria-hidden="true">
                        <circle cx="3" cy="13" r="2" />
                        <path d="M1 6.5a8.5 8.5 0 0 1 8.5 8.5h-2A6.5 6.5 0 0 0 1 8.5z" />
                        <path d="M1 1.5A13.5 13.5 0 0 1 14.5 15h-2A11.5 11.5 0 0 0 1 3.5z" />
                    </svg>
                    Get new posts in your feed reader:{' '}
                    <a href="/rss.xml">subscribe via RSS</a>
                </p>
            )}
        </div>
    );
}

export default Blog;

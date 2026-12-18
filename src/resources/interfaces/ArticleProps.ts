import { Tags } from '../enums/Tags';

export interface ArticleProps {
    route: string;
    title: string;
    abstract?: string;
    pics: string[];
    caption: string;
    backgroundColor?: string;
    textColor?: string;
    tags?: Tags[];
    content: JSX.Element[];
    createdDate?: string;
    audioSrc?: string;
    videoSrc?: string;
    hidden?: boolean;
    // 'cv': the page draws its own header (no title/hero image), wider column.
    layout?: 'cv';
    // Static image for link previews (in pics/). Defaults to pics[0].
    ogImage?: string;
    // A term the post coins or defines, for search engines (JSON-LD DefinedTerm).
    termName?: string;
    termDescription?: string;
}

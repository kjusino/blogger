import './index.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Blog from '../src/components/Blog';
import allData from './articles/allData';
import NavBar from './components/NavBar';
import Articles from './components/Articles';
import Blogs from './components/Blogs';
import PersonalLayout from './personal/PersonalLayout';
import PersonalIndex from './personal/Index';
import Projects from './components/Projects';
import Analytics from './personal/analytics/Analytics';
import Reader from './personal/reader/Reader';
import ScrollToTop from './components/ScrollToTop';
import { NON_BLOG_ROUTES } from './resources/routes';

function App() {
    let routes = [];
    for (let blog of allData) {
        const isBlogPost = !NON_BLOG_ROUTES.has(blog.route);
        const component = (
            <Blog
                route={blog.route}
                title={blog.title}
                abstract={blog.abstract ?? ''}
                pics={blog.pics}
                caption={blog.caption}
                content={blog.content}
                tags={blog.tags}
                isBlogPost={isBlogPost}
                createdDate={blog.createdDate}
                audioSrc={blog.audioSrc}
                videoSrc={blog.videoSrc}
                layout={blog.layout}
            />
        );
        routes.push(<Route key={blog.route} path={blog.route} element={component} />);
    }
    routes.push(<Route key="articles" path="articles" element={<Articles />} />);
    routes.push(<Route key="blogs" path="blogs" element={<Blogs />} />);
    routes.push(<Route key="projects" path="projects" element={<Projects />} />);
    return (
        <header className="App-header">
            <BrowserRouter>
                <ScrollToTop />
                <NavBar />
                <Routes>
                    {routes}
                    <Route path="/personal" element={<PersonalLayout />}>
                        <Route index element={<PersonalIndex />} />
                        <Route path="analytics" element={<Analytics />} />
                        <Route path="reader" element={<Reader />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </header>
    );
}

export default App;

import { ArticleProps } from '../resources/interfaces/ArticleProps';
import LatestPosts from '../components/LatestPosts';

const introData: ArticleProps = {
    route: '/',
    title: 'Math ∩ Programming ∩ Science ∩ Culture',
    pics: ['profilepic.jpg'],
    caption: 'Khoury College, Northeastern University, 2026',
    content: [
        <h2>
            👋🏽 <a href="/cv">I'm Kenneth</a>
        </h2>,
        <p>
            I'm a Computer Science PhD student at{' '}
            <a
                href="https://www.khoury.northeastern.edu/"
                target="_blank"
                rel="noreferrer"
            >
                Northeastern University's Khoury College
            </a>
            , in the Formal Methods group, advised by Stavros Tripakis. I'm also
            an NSF CSGrad4US Fellow.
        </p>,
        <p>
            My research is proof-based software engineering: using AI, formal
            verification, programming language theory, and mathematics to build
            software we can prove is correct. Most of my proofs these days are
            written in Lean. I see formal methods as the science of software, so
            to me this is still software engineering.
        </p>,
        <p>
            Before grad school, I spent seven years building software at{' '}
            <a href="https://www.ibm.com/" target="_blank" rel="noreferrer">
                IBM
            </a>{' '}
            and{' '}
            <a
                href="https://www.foundationmedicine.com/"
                target="_blank"
                rel="noreferrer"
            >
                Foundation Medicine
            </a>
            , a subsidiary of{' '}
            <a href="https://www.roche.com/" target="_blank" rel="noreferrer">
                Roche
            </a>
            , most recently as Senior Manager of Software Engineering R&amp;D. I
            studied pure and applied mathematics at{' '}
            <a href="https://www.bu.edu/math/" target="_blank" rel="noreferrer">
                Boston University
            </a>{' '}
            and physics with{' '}
            <a
                href="https://perimeterinstitute.ca"
                target="_blank"
                rel="noreferrer"
            >
                the Perimeter Institute
            </a>
            .
        </p>,
        <p>
            Outside of research, I'm a first-generation American from
            Providence, RI, with Dominican and Puerto Rican roots, and I speak
            English and Spanish. This blog is where I write about math, code,
            and culture.
        </p>,
        <LatestPosts />,
    ],
};

export default introData;

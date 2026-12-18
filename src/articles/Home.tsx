import { ArticleProps } from '../resources/interfaces/ArticleProps';
import LatestPosts from '../components/LatestPosts';

const introData: ArticleProps = {
    route: '/',
    title: 'Math ∩ Programming ∩ Science ∩ Culture',
    pics: ['profilepic.jpg'],
    caption: 'Northeastern Khoury, 2026',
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
            My research is in proof-based software engineering: using Lean, AI,
            theoretical computer science, and pure mathematics to build software
            we can prove is correct. Formal methods is the science of software,
            and I believe it's what will carry software engineering into its
            next era, where AI writes more and more of our code and proofs are
            how we know we can trust it.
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
            I'm 100% Caribbean 🇩🇴🇵🇷, I speak English and Spanish, and this blog
            is where I write about math, science, code, and culture.
        </p>,
        <LatestPosts />,
    ],
};

export default introData;

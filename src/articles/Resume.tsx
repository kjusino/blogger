import { ArticleProps } from '../resources/interfaces/ArticleProps';
import '../cv.css';

// CV page — Academic Pages-style layout (sidebar + plain CV) in the site's theme.
// Blog.tsx skips its usual title/hero header for `layout: 'cv'`; the sidebar
// holds the photo, name (the page's h1) and links instead.

const experience = [
    {
        title: 'Senior Manager of Software Engineering, R&D',
        org: 'Roche / Foundation Medicine',
        years: '2024–2026',
    },
    {
        title: 'Manager of Software Engineering, R&D',
        org: 'Roche / Foundation Medicine',
        years: '2023–2024',
    },
    {
        title: 'Senior Software Engineer & Technical Lead, R&D',
        org: 'Roche / Foundation Medicine',
        years: '2022–2023',
    },
    {
        title: 'Software Engineer & Technical Lead, R&D',
        org: 'Roche / Foundation Medicine',
        years: '2020–2022',
    },
    {
        title: 'Software Developer, NextGen Cloud',
        org: 'IBM',
        years: '2019–2020',
    },
];

const skills = [
    {
        label: 'Programming Languages',
        value: 'Java, TypeScript, Python, Golang, Rust (learning)',
    },
    {
        label: 'Tools & Infrastructure',
        value: 'Kafka, PostgreSQL, Docker, Git, AWS, Github Actions, Jenkins',
    },
    {
        label: 'Formal Methods',
        value: 'LTL, ASMs, Model Checking, Temporal Logic Specification & Verification',
    },
    { label: 'Proof Assistants', value: 'Lean 4 (learning)' },
    {
        label: 'AI',
        value: 'LangChain, LangGraph, RAG Systems, Agentic AI Systems',
    },
    { label: 'ML', value: 'Pytorch (learning)' },
    { label: 'Spoken Languages', value: 'English (native), Spanish (native)' },
];

const githubIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#181717" />
        <path
            d="M12 2C6.48 2 2 6.58 2 12.26c0 4.48 2.87 8.28 6.84 9.63.5.09.68-.22.68-.48 0-.24-.01-.87-.01-1.7-2.78.62-3.37-1.36-3.37-1.36-.45-1.18-1.1-1.5-1.1-1.5-.9-.63.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.7 0 0 .84-.28 2.75 1.05A9.38 9.38 0 0 1 12 6.84c.85.004 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.4.2 2.44.1 2.7.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.58.69.48C19.13 20.54 22 16.74 22 12.26 22 6.58 17.52 2 12 2Z"
            fill="#fff"
        />
    </svg>
);

const emailIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="2" fill="#EA4335" />
        <polyline
            points="22,6 12,13 2,6"
            fill="none"
            stroke="#fff"
            strokeWidth="2"
        />
    </svg>
);

const orcidIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#A6CE39" />
        <text
            x="12"
            y="16.5"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="#fff"
            fontFamily="Helvetica, Arial, sans-serif"
        >
            iD
        </text>
    </svg>
);

const pinIcon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
        <circle cx="12" cy="9.5" r="2.5" />
    </svg>
);

const resume: ArticleProps = {
    route: '/cv',
    title: 'CV',
    pics: ['profilepic.jpg'],
    caption: 'CS PhD Student · NSF CSGrad4US Fellow · AI × Formal Methods',
    layout: 'cv',
    content: [
        <div className="cv">
            {/* ── Sidebar ───────────────────────────────────────────── */}
            <aside className="cv-sidebar">
                <img
                    className="cv-photo"
                    src={require('./pics/profilepic.jpg')}
                    alt="Kenneth Jusino"
                />
                <h1 className="cv-name">Kenneth Jusino</h1>
                <p className="cv-role">
                    CS PhD Student, Northeastern University
                    <br />
                    NSF CSGrad4US Fellow
                </p>
                <ul className="cv-links">
                    <li>
                        {pinIcon}
                        <span>Boston, MA</span>
                    </li>
                    <li>
                        <img src={require('./pics/pdf.png')} alt="" />
                        <a
                            href={require('./Kenneth_Jusino_CV.pdf')}
                            download="Kenneth_Jusino_CV.pdf"
                            target="_blank"
                            rel="noreferrer"
                        >
                            CV (PDF)
                        </a>
                    </li>
                    <li>
                        {emailIcon}
                        <a href="mailto:kennethjusino@hotmail.com">Email</a>
                    </li>
                    <li>
                        {githubIcon}
                        <a
                            href="https://github.com/kjusino"
                            target="_blank"
                            rel="noreferrer"
                        >
                            GitHub
                        </a>
                    </li>
                    <li>
                        <img src={require('./pics/LI-In-Bug.png')} alt="" />
                        <a
                            href="https://www.linkedin.com/in/kenneth-jusino/"
                            target="_blank"
                            rel="noreferrer"
                        >
                            LinkedIn
                        </a>
                    </li>
                    <li>
                        {orcidIcon}
                        <a
                            href="https://orcid.org/0009-0004-2785-2497"
                            target="_blank"
                            rel="noreferrer"
                        >
                            ORCID
                        </a>
                    </li>
                </ul>
            </aside>

            {/* ── Main column ───────────────────────────────────────── */}
            <div className="cv-main">
                <section>
                    <h2>Education</h2>
                    <ul>
                        <li>
                            <strong>Ph.D. in Computer Science</strong>,
                            Northeastern University,{' '}
                            <span className="cv-dates">2026–Present</span>
                            <span className="cv-sub">
                                Advisor: Stavros Tripakis · Focus: AI-Assisted
                                Formal Methods, Formalized Mathematics, Verified
                                Software Engineering
                            </span>
                            <span className="cv-sub">
                                Funded by NSF CSGrad4US Fellowship
                            </span>
                        </li>
                        <li>
                            <strong>
                                B.A. in Pure &amp; Applied Mathematics
                            </strong>
                            , Boston University,{' '}
                            <span className="cv-dates">2015–2019</span>
                            <span className="cv-sub">
                                Minors: Physics, Computer Science
                            </span>
                            <span className="cv-sub">
                                Graduate-Level Coursework: Partial Differential
                                Equations I–II, Real Analysis I–II, Logic,
                                Differential Geometry
                            </span>
                        </li>
                    </ul>
                </section>

                <section>
                    <h2>Research Interests</h2>
                    <p style={{ margin: 0 }}>
                        My research interests sit at the intersection of{' '}
                        <strong>
                            trustworthy AI, scalable formal methods, formalized
                            mathematics, and provably correct software
                            engineering
                        </strong>
                        . I am drawn to the challenge of making mechanically
                        verified reasoning practical at scale through
                        AI-assisted theorem proving, neurosymbolic methods, and
                        constrained LLM decoding that produces outputs checkable
                        by proof assistants.
                    </p>
                </section>

                <section>
                    <h2>Fellowships &amp; Awards</h2>
                    <ul>
                        <li>
                            <strong>
                                <a
                                    href="https://www.nsf.gov/funding/opportunities/dcl-computer-information-science-engineering-graduate"
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    National Science Foundation CSGrad4US
                                    Fellowship
                                </a>
                            </strong>
                            , <span className="cv-dates">May 2024</span>
                            <span className="cv-sub">
                                Selective fellowship — $159,000 stipend covering
                                the first three years of a CISE doctorate,
                                awarded to prospective graduate students with
                                significant industry experience.
                            </span>
                            <span className="cv-sub">
                                Awarded for proposed research in AI-assisted
                                formal methods, trustworthy AI, formalized
                                mathematics, and neurosymbolic software
                                verification.
                            </span>
                        </li>
                        <li>
                            PSI Start &amp; PSI Bridge Scholar, Perimeter
                            Institute for Theoretical Physics,{' '}
                            <span className="cv-dates">2023</span>
                        </li>
                        <li>
                            Boston Hacks, First Place, Home Automation Track
                            ($500), <span className="cv-dates">2018</span>
                        </li>
                        <li>
                            Rhode Island Math League, Top in School, Most Points
                            ($1,000 scholarship),{' '}
                            <span className="cv-dates">2015</span>
                        </li>
                    </ul>
                </section>

                <section>
                    <h2>Industry Experience</h2>
                    <ul>
                        {experience.map(({ title, org, years }) => (
                            <li key={years}>
                                <span className="cv-dates">{years}</span>:{' '}
                                <strong>{title}</strong>
                                <span className="cv-sub">{org}</span>
                            </li>
                        ))}
                    </ul>
                </section>

                <section>
                    <h2>Technical Skills</h2>
                    <ul>
                        {skills.map(({ label, value }) => (
                            <li key={label}>
                                <strong>{label}:</strong> {value}
                            </li>
                        ))}
                    </ul>
                </section>

                <section>
                    <h2>Mentorship &amp; Outreach</h2>
                    <ul>
                        <li>
                            <strong>Industry Panelist — CS Careers</strong>,{' '}
                            <span className="cv-dates">Feb 2024</span>
                            <span className="cv-sub">
                                Spoke to 20+ CS majors at Rhode Island College
                                on formal methods in industry
                            </span>
                        </li>
                        <li>
                            <strong>Industry Panelist — STEM Careers</strong>,{' '}
                            <span className="cv-dates">June 2023</span>
                            <span className="cv-sub">
                                Spoke to 100+ high school students via Skills for
                                Rhode Island's Future
                            </span>
                        </li>
                    </ul>
                </section>
            </div>
        </div>,
    ],
};

export default resume;

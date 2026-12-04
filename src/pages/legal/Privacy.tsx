import { Link } from "react-router";

const list = "list-disc list-inside pl-4 marker:text-pink";
const h3 = "text-lg font-semibold text-pink";

// Política de privacidad: describe solo lo que la app hace hoy (spec legal-info).
// Si cambia lo que se guarda o con quién se comparte, actualizar este texto y la fecha.
export default function Privacy() {
    return (
        <main className="flex flex-col min-h-screen text-white p-8 gap-8 max-w-[80ch] mx-auto">
            <title>Privacy Policy | Utools</title>
            <Link to="/" className="text-sm text-white/70 hover:text-white">← Back to Utools</Link>

            <h1 className="font-primary text-8xl" id="header">Privacy Policy</h1>
            <p className="text-sm text-white/60">Last updated: December 4, 2026</p>

            <p>Utools (<a className="text-pink" href="https://utools.tonigt.dev/">utools.tonigt.dev</a>) is a personal project: a curated directory of tools for developers and designers. This policy explains what data the app handles, why, and how you can remove it. You can browse Utools without an account; we only store personal data if you sign in.</p>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">1. Data We Store</h2>

                <div>
                    <h3 className={h3}>Your account</h3>
                    <p>When you sign in with Google, GitHub or Twitch, we receive from that provider and store:</p>
                    <ul className={list}>
                        <li>Your email address, name and profile picture</li>
                        <li>Which provider you used and its user identifier</li>
                        <li>When you created your account and when you last signed in</li>
                    </ul>
                    <p className="text-sm text-white/60">We never see or store your password for those services.</p>
                </div>

                <div>
                    <h3 className={h3}>What you add</h3>
                    <ul className={list}>
                        <li><strong>Posts you submit:</strong> title, description, link, categories and images (the cover, a smaller thumbnail and the site icon)</li>
                        <li><strong>Review status:</strong> whether each post is pending, published or rejected, when it was reviewed and, if rejected, the reason, so you can fix it and resubmit</li>
                        <li><strong>Saved tools:</strong> the posts you bookmark</li>
                    </ul>
                </div>

                <div>
                    <h3 className={h3}>Usage</h3>
                    <ul className={list}>
                        <li><strong>Clicks:</strong> each post has a counter of how many times it was opened, used to rank "Most relevant". It is an aggregate number: we don't record who clicked</li>
                        <li><strong>Analytics:</strong> Vercel Web Analytics counts page views, the referring site, and the country, browser and device type of visits. It uses no cookies and does not identify you</li>
                    </ul>
                </div>

                <div>
                    <h3 className={h3}>Stored in your browser</h3>
                    <p>Utools uses no cookies. It keeps some data in your browser's local storage, which never leaves your device unless stated:</p>
                    <ul className={list}>
                        <li>Your session, if you sign in (sent to Supabase to prove who you are)</li>
                        <li>A copy of the public catalog, so the site loads instantly on your next visit</li>
                        <li>Whether you prefer the grid or the list view</li>
                        <li>Which posts you opened today, so a post's counter only goes up once per day from your browser</li>
                        <li>Temporarily, the page to return to after signing in, or a tool you tried to save before signing in</li>
                    </ul>
                    <p className="text-sm text-white/60">You can clear all of it at any time from your browser settings.</p>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">2. How We Use It</h2>
                <ul className={list}>
                    <li>To sign you in and show your account, posts and saved tools</li>
                    <li>To review submissions before they are published, and to show the author's name to the admin while reviewing</li>
                    <li>To rank tools by how useful they are to visitors (click counter)</li>
                    <li>To understand, in aggregate, how the site is used and keep it fast</li>
                    <li>To prevent abuse, such as spam submissions</li>
                </ul>
                <p>We don't sell your data, show ads, or send marketing emails.</p>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">3. Who Processes It</h2>
                <ul className={list}>
                    <li><strong>Supabase:</strong> database, sign-in and image storage</li>
                    <li><strong>Vercel:</strong> website hosting and Web Analytics</li>
                    <li><strong>Google, GitHub and Twitch:</strong> only to sign you in, when you choose them</li>
                </ul>
                <p>These providers may process data in servers outside your country. Only the admin of Utools can see account emails and review data, and access is enforced by the database's own security rules.</p>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">4. Your Rights and Controls</h2>
                <ul className={list}>
                    <li><strong>See your data:</strong> your account, posts (with their status) and saved tools are on <Link className="text-pink" to="/account">/account</Link></li>
                    <li><strong>Edit or delete posts:</strong> from <Link className="text-pink" to="/account">/account</Link> at any time. Deleting a post also deletes its images</li>
                    <li><strong>Delete your account:</strong> from <Link className="text-pink" to="/account">/account</Link>. It is immediate and can't be undone: your account, posts (including published ones), images and saved tools are removed</li>
                    <li><strong>Anything else</strong> (a copy of your data, a correction, a question): write to <a className="text-pink" href="mailto:tonnigt22@gmail.com">tonnigt22@gmail.com</a> and we will answer within 30 days</li>
                </ul>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">5. How Long We Keep It</h2>
                <ul className={list}>
                    <li>Your account and posts: until you delete them</li>
                    <li>Rejected posts: until you fix and resubmit them, or delete them</li>
                    <li>Analytics: aggregated, according to Vercel's retention</li>
                </ul>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">6. Children</h2>
                <p>Utools is not intended for children under 13 and we don't knowingly store their data. If you believe a child has created an account, contact us and we will delete it.</p>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">7. Changes</h2>
                <p>If what we store or how we use it changes, we will update this page and the date at the top.</p>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">8. Contact</h2>
                <ul className={list}>
                    <li>Email: <a className="text-pink" href="mailto:tonnigt22@gmail.com">tonnigt22@gmail.com</a></li>
                    <li>Website: <a className="text-pink" href="https://utools.tonigt.dev/">https://utools.tonigt.dev/</a></li>
                </ul>
            </section>
        </main>
    );
}

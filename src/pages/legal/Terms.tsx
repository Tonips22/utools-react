import { Link } from "react-router";

// Términos: lo que describe el funcionamiento de la app debe coincidir con ella (spec legal-info).
export default function Terms() {
    return (
        <main className="flex flex-col min-h-screen text-white p-8 gap-8 max-w-[80ch] mx-auto">
            <title>Terms of Service | Utools</title>
            <Link to="/" className="text-sm text-white/70 hover:text-white">← Back to Utools</Link>
            <h1 className="font-primary text-7xl" id="header">Terms of Service</h1>
            <p className="text-sm text-white/60">Last updated: December 4, 2026</p>

            <p>Welcome to Utools! By accessing and using our platform at <a className="text-pink" href="https://utools.tonygt.dev/">https://utools.tonygt.dev</a>, you agree to be bound by these Terms of Service. Please read them carefully.</p>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">1. Service Description</h2>
                <p>Utools is a free, curated directory of tools for developers and designers. Anyone can browse it without an account. Signing in with Google, GitHub or Twitch lets you:</p>
                <ul className="list-disc list-inside pl-4 marker:text-pink">
                    <li>Save tools to your account</li>
                    <li>Submit new tools (link, title, description, up to 3 categories and an image)</li>
                    <li>Follow the review status of your submissions and fix rejected ones</li>
                    <li>Manage your posts and delete your account from <Link className="text-pink" to="/account">/account</Link></li>
                </ul>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">2. Account Registration and Eligibility</h2>
                
                <div>
                    <h3 className="text-lg font-semibold text-pink">Eligibility</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>You must be at least 13 years old to use our service</li>
                        <li>You must provide accurate information during account creation</li>
                        <li>You are responsible for maintaining the security of your account</li>
                        <li>One person may not maintain more than one account</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Account Security</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>You are responsible for all activities under your account</li>
                        <li>You must immediately notify us of any unauthorized access</li>
                        <li>We are not liable for losses due to compromised accounts</li>
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">3. Content Submission and Guidelines</h2>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Content Standards</h3>
                    <p>All content submitted to our platform must:</p>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>Be original or properly attributed</li>
                        <li>Not violate any copyrights or intellectual property rights</li>
                        <li>Be appropriate and not contain offensive, harmful, or illegal material</li>
                        <li>Not contain spam, malware, or malicious links</li>
                        <li>Be relevant to the intended purpose of the platform</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Prohibited Content</h3>
                    <p>You may not submit content that:</p>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>Contains hate speech, harassment, or discriminatory language</li>
                        <li>Promotes violence or illegal activities</li>
                        <li>Contains adult content or material inappropriate for minors</li>
                        <li>Infringes on privacy rights of others</li>
                        <li>Contains false or misleading information</li>
                        <li>Attempts to exploit or harm minors</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Images</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>You can upload or paste any common image format up to 25 MB; it is resized and compressed in your browser before it is stored</li>
                        <li>If you don't add one, the app can use the image the website itself provides</li>
                        <li>Images must comply with all content guidelines above</li>
                        <li>You retain ownership of your images but grant us license to display them</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Limits</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>You can have up to 5 posts waiting for review at the same time</li>
                        <li>Each post can have up to 3 categories</li>
                        <li>Each link can only be on Utools once</li>
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">4. Content Moderation and Enforcement</h2>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Review Before Publishing</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>Every submission is reviewed by the admin before it appears on Utools</li>
                        <li>A submission can be approved or rejected; a rejection always comes with a reason, which you can see on <Link className="text-pink" to="/account">/account</Link></li>
                        <li>You can fix a rejected post and resubmit it: it goes back to review</li>
                        <li>Editing a published post also sends it back to review</li>
                        <li>The admin may correct, feature, unpublish or delete any post, at their discretion</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Enforcement Actions</h3>
                    <p>Violations may result in:</p>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>Content removal or modification</li>
                        <li>Warning notifications</li>
                        <li>Temporary suspension of posting privileges</li>
                        <li>Permanent account termination</li>
                        <li>Legal action for severe violations</li>
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">5. Intellectual Property Rights</h2>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Your Content</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>You retain ownership of content you submit</li>
                        <li>You grant us a non-exclusive license to display, store, and distribute your content</li>
                        <li>You represent that you have the right to grant this license</li>
                        <li>You are responsible for any copyright violations in your content</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Our Platform</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>The Utools platform, design, and code are our intellectual property</li>
                        <li>You may not copy, modify, or reverse engineer our platform</li>
                        <li>Our trademarks and logos are protected intellectual property</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">DMCA Policy</h3>
                    <p>If you believe content violates your copyright:</p>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>Contact us immediately with details of the alleged infringement</li>
                        <li>Provide proof of your ownership or authorization</li>
                        <li>We will investigate and take appropriate action</li>
                        <li>False claims may result in legal consequences</li>
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">6. Privacy and Data Protection</h2>
                <p>Your privacy is important to us. Our data collection and usage practices are detailed in our <Link className="text-pink" to="/privacy">Privacy Policy</Link>. By using our service, you also agree to our privacy practices.</p>
                
                <div>
                    <h3 className="text-lg font-semibold text-pink">Key Privacy Points</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>We only store what the service needs: your account, your posts and your saved tools</li>
                        <li>We use Vercel Web Analytics, without cookies, to understand usage in aggregate</li>
                        <li>We do not sell your personal data to third parties</li>
                        <li>You can delete your account and all your data yourself, at any time</li>
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">7. Service Availability and Limitations</h2>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Service Availability</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>We strive to maintain high availability but cannot guarantee 100% uptime</li>
                        <li>Scheduled maintenance will be announced when possible</li>
                        <li>We may temporarily restrict access during high traffic or technical issues</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Usage Limitations</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>Reasonable use limits may apply to prevent abuse</li>
                        <li>Automated or bot access is prohibited without permission</li>
                        <li>Rate limiting may be applied to API or form submissions</li>
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">8. Disclaimers and Limitation of Liability</h2>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Service Disclaimer</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>Our service is provided "as is" without warranties of any kind</li>
                        <li>We do not guarantee the accuracy or completeness of user content</li>
                        <li>We are not responsible for user-generated content or external links</li>
                        <li>Technical issues may occasionally affect service quality</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Limitation of Liability</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>We are not liable for any indirect, incidental, or consequential damages</li>
                        <li>Our total liability is limited to the amount you paid for our service (currently $0)</li>
                        <li>We are not responsible for data loss, though we make reasonable backup efforts</li>
                        <li>Users are responsible for maintaining their own content backups</li>
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">9. Account Termination</h2>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Termination by You</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>You may delete your account at any time from <Link className="text-pink" to="/account">/account</Link></li>
                        <li>Deletion is immediate and permanent: your account, all your posts (including published ones), their images and your saved tools are removed</li>
                        <li>Copy anything you want to keep before deleting your account</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Termination by Us</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>We may terminate accounts for terms violations</li>
                        <li>We may terminate accounts for prolonged inactivity</li>
                        <li>We will provide notice when possible, except for severe violations</li>
                        <li>Terminated users may not create new accounts without permission</li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-lg font-semibold text-pink">Effect of Termination</h3>
                    <ul className="list-disc list-inside pl-4 marker:text-pink">
                        <li>Access to the service will be immediately revoked</li>
                        <li>Your content may be removed from the platform</li>
                        <li>These terms will continue to apply to past use of the service</li>
                    </ul>
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">10. Changes to Terms</h2>
                <p>We may modify these Terms of Service from time to time. Changes are effective when posted on this page, and the date at the top is updated.</p>
                <p>Continued use of our service after changes constitutes acceptance of the new terms.</p>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">11. Governing Law and Disputes</h2>
                <p>These terms are governed by the laws of the jurisdiction where our service is operated. Any disputes will be resolved through:</p>
                <ul className="list-disc list-inside pl-4 marker:text-pink">
                    <li>Good faith negotiation first</li>
                    <li>Mediation if negotiation fails</li>
                    <li>Binding arbitration as a last resort</li>
                </ul>
            </section>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl">12. Contact Information</h2>
                <p>Questions about these Terms of Service? Contact us:</p>
                <ul className="list-disc list-inside pl-4 marker:text-pink">
                    <li>Email: <a className="text-pink" href="mailto:tonnigt22@gmail.com">tonnigt22@gmail.com</a></li>
                    <li>Website: <a className="text-pink" href="https://utools.tonygt.dev/">https://utools.tonygt.dev/</a></li>
                </ul>
            </section>

        </main>
    );
}